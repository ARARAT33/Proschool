import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

export const LOCAL_WORKSPACE_TOOL = {
  name: 'proschool_local_workspace',
  description: 'Local-only professional workspace helper available only through the stdio MCP process. It can list/read/search files, inspect file metadata and directory trees, read package.json scripts, run an allowlisted npm script only after explicit confirmation, and run a fixed set of read-only diagnostic commands. It cannot delete files or run arbitrary shell text.',
  inputSchema: {
    type: 'object',
    properties: {
      action: { type: 'string', enum: ['list_files','read_file','search_text','write_file','file_stat','directory_tree','package_scripts','run_npm_script','env_info','git_status','git_diff_stat','git_log','node_version','python_version','bun_version'], description: 'Local workspace operation' },
      path: { type: 'string', description: 'Workspace-relative path' },
      query: { type: 'string', description: 'Literal text to search for' },
      content: { type: 'string', description: 'File content for write_file (max 1 MB)' },
      script: { type: 'string', description: 'npm script name from package.json for run_npm_script' },
      depth: { type: 'number', description: 'Maximum directory depth for directory_tree (1-4)' },
      confirmWrite: { type: 'boolean', description: 'Must be true to write a new file' },
      confirmOverwrite: { type: 'boolean', description: 'Must be true to overwrite an existing file' },
      confirmRun: { type: 'boolean', description: 'Must be true to run an allowlisted npm script' },
      limit: { type: 'number', description: 'Maximum returned entries or matches (max 200)' },
    },
    required: ['action'],
  },
};

const IGNORED = new Set(['.git','node_modules','dist','.next','.turbo','coverage']);
const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_WRITE_BYTES = 1024 * 1024;
const isSensitivePath = (value: string) => {
  const name = path.basename(value).toLocaleLowerCase();
  return name === '.env' || name.startsWith('.env.') || /^(credentials|secrets)(\.|$)/.test(name) || /(^id_rsa|^id_ed25519|\.(pem|key|p12|pfx|keystore|token|secret)$)/.test(name);
};

function workspaceRoot() {
  return path.resolve(process.env.PROSCHOOL_WORKSPACE || process.cwd());
}

async function safePath(relativePath = '.') {
  const root = workspaceRoot();
  const resolved = path.resolve(root, relativePath);
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error('Path is outside the configured PROSCHOOL_WORKSPACE.');
  }
  const rel = path.relative(root, resolved);
  let cursor = root;
  for (const segment of rel.split(path.sep).filter(Boolean)) {
    if (IGNORED.has(segment)) throw new Error('Access to dependency, build, and Git metadata folders is blocked.');
    cursor = path.join(cursor, segment);
    try {
      const stat = await fs.lstat(cursor);
      if (stat.isSymbolicLink()) throw new Error('Symbolic links are not allowed in workspace operations.');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') break;
      throw error;
    }
  }
  return resolved;
}

function runReadOnlyCommand(action: string) {
  const commands: Record<string, [string, string[]]> = {
    git_status: ['git', ['status', '--short']],
    git_diff_stat: ['git', ['diff', '--stat']],
    git_log: ['git', ['log', '-5', '--oneline']],
    node_version: ['node', ['--version']],
    python_version: [process.platform === 'win32' ? 'python.exe' : 'python3', ['--version']],
    bun_version: ['bun', ['--version']],
  };
  const command = commands[action];
  if (!command) throw new Error('Command is not in the read-only allowlist.');
  try {
    return execFileSync(command[0], command[1], {
      cwd: workspaceRoot(),
      encoding: 'utf8',
      timeout: 10_000,
      maxBuffer: 256 * 1024,
      windowsHide: true,
    }).trim();
  } catch (error) {
    const e = error as NodeJS.ErrnoException & { stderr?: Buffer | string };
    if (e.code === 'ENOENT') throw new Error(`${command[0]} is not installed or is not on PATH.`);
    throw new Error(String(e.stderr ?? e.message ?? 'Command failed').slice(0, 2000));
  }
}

async function readPackageScripts() {
  const pkgPath = path.join(workspaceRoot(), 'package.json');
  const pkg = JSON.parse(await fs.readFile(pkgPath, 'utf8')) as { scripts?: Record<string, string>; name?: string; version?: string };
  return { name: pkg.name ?? null, version: pkg.version ?? null, scripts: pkg.scripts ?? {} };
}

function runNpmScript(scriptName: string) {
  if (!/^[a-z0-9:@_-]+$/i.test(scriptName)) throw new Error('npm script name contains unsupported characters.');
  return execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run', scriptName, '--silent'], {
    cwd: workspaceRoot(),
    encoding: 'utf8',
    timeout: 600_000,
    maxBuffer: 1024 * 1024,
    windowsHide: true,
    env: { ...process.env, npm_config_yes: 'false', CI: '1' },
  }).trim();
}

export async function executeLocalWorkspaceTool(args: Record<string, unknown>): Promise<Record<string, any>> {
  const action = String(args.action ?? '');
  const limit = Math.max(1, Math.min(200, Number(args.limit) || 50));

  if (action === 'file_stat') {
    const targetPath = await safePath(String(args.path ?? ''));
    if (isSensitivePath(targetPath)) throw new Error('Reading credential and secret files is blocked.');
    const stat = await fs.stat(targetPath).catch(() => null);
    if (!stat) throw new Error(`Path not found: ${path.relative(workspaceRoot(), targetPath) || '.'}`);
    return {
      path: path.relative(workspaceRoot(), targetPath) || '.',
      type: stat.isDirectory() ? 'directory' : stat.isFile() ? 'file' : 'other',
      sizeBytes: stat.size,
      createdAt: stat.birthtime.toISOString(),
      modifiedAt: stat.mtime.toISOString(),
      permissions: (stat.mode & 0o777).toString(8),
    };
  }

  if (action === 'directory_tree') {
    const maxDepth = Math.min(4, Math.max(1, Number(args.depth) || 2));
    const maxEntries = Math.min(400, Math.max(1, Number(args.limit) || 150));
    const startDir = await safePath(String(args.path ?? '.'));
    let visited = 0;
    const walk = async (directory: string, depth: number): Promise<Record<string, unknown>[]> => {
      const nodes: Record<string, unknown>[] = [];
      if (depth > maxDepth || visited >= maxEntries) return nodes;
      const entries = await fs.readdir(directory, { withFileTypes: true });
      for (const entry of entries) {
        if (visited >= maxEntries) break;
        if (IGNORED.has(entry.name) || entry.isSymbolicLink() || isSensitivePath(entry.name)) continue;
        visited += 1;
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) {
          nodes.push({ name: entry.name, type: 'directory', children: await walk(full, depth + 1) });
        } else if (entry.isFile()) {
          nodes.push({ name: entry.name, type: 'file' });
        }
      }
      return nodes;
    };
    return { path: path.relative(workspaceRoot(), startDir) || '.', truncated: visited >= maxEntries, entriesVisited: visited, tree: await walk(startDir, 1) };
  }

  if (action === 'package_scripts') {
    return await readPackageScripts();
  }

  if (action === 'run_npm_script') {
    if (args.confirmRun !== true) throw new Error('Set confirmRun=true to run an npm script. Only scripts already defined in package.json can be executed.');
    const scriptName = String(args.script ?? '').trim();
    if (!scriptName) throw new Error('Provide the npm script name to run (see the package_scripts action).');
    const pkg = await readPackageScripts();
    if (!pkg.scripts[scriptName]) {
      throw new Error(`npm script '${scriptName}' is not defined in package.json. Available scripts: ${Object.keys(pkg.scripts).join(', ')}.`);
    }
    const output = runNpmScript(scriptName);
    return { action, script: scriptName, truncated: output.length > 16_000, output: output.slice(0, 16_000) };
  }

  if (action === 'env_info') {
    let gitBranch = null;
    try {
      gitBranch = execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { cwd: workspaceRoot(), encoding: 'utf8', timeout: 5000, windowsHide: true }).trim();
    } catch {
      gitBranch = null;
    }
    return {
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      cpus: os.cpus().length,
      totalMemoryMb: Math.round(os.totalmem() / (1024 * 1024)),
      freeMemoryMb: Math.round(os.freemem() / (1024 * 1024)),
      workspace: workspaceRoot(),
      gitBranch,
    };
  }
  if (['git_status','git_diff_stat','git_log','node_version','python_version','bun_version'].includes(action)) {
    return { action, output: runReadOnlyCommand(action) };
  }
  if (action === 'list_files') {
    const directory = await safePath(String(args.path ?? '.'));
    const entries = await fs.readdir(directory, { withFileTypes: true });
    return {
      path: path.relative(workspaceRoot(), directory) || '.',
      entries: entries.filter((entry) => !IGNORED.has(entry.name) && !entry.isSymbolicLink() && !isSensitivePath(entry.name)).slice(0, limit).map((entry) => ({ name: entry.name, type: entry.isDirectory() ? 'directory' : 'file' })),
    };
  }
  if (action === 'read_file') {
    const filePath = await safePath(String(args.path ?? ''));
    if (isSensitivePath(filePath)) throw new Error('Reading credential and secret files is blocked.');
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) throw new Error('Requested path is not a file.');
    if (stat.size > MAX_FILE_BYTES) throw new Error('File exceeds the 2 MB read limit.');
    return { path: path.relative(workspaceRoot(), filePath), content: await fs.readFile(filePath, 'utf8') };
  }
  if (action === 'write_file') {
    if (args.confirmWrite !== true) throw new Error('Set confirmWrite=true to create a file.');
    const filePath = await safePath(String(args.path ?? ''));
    if (isSensitivePath(filePath)) throw new Error('Writing credential and secret files is blocked.');
    const exists = await fs.stat(filePath).then(() => true).catch(() => false);
    if (exists && args.confirmOverwrite !== true) throw new Error('File exists. Set confirmOverwrite=true to replace it.');
    const content = String(args.content ?? '');
    if (Buffer.byteLength(content, 'utf8') > MAX_WRITE_BYTES) throw new Error('File exceeds the 1 MB write limit.');
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, content, { encoding: 'utf8', flag: exists ? 'w' : 'wx' });
    return { path: path.relative(workspaceRoot(), filePath), bytesWritten: Buffer.byteLength(content, 'utf8') };
  }
  if (action === 'search_text') {
    const query = String(args.query ?? '');
    if (!query) throw new Error('A non-empty literal search query is required.');
    const start = await safePath(String(args.path ?? '.'));
    const matches: { path: string; line: number; excerpt: string }[] = [];
    let visited = 0;
    const walk = async (directory: string): Promise<void> => {
      if (visited >= 2000 || matches.length >= limit) return;
      const entries = await fs.readdir(directory, { withFileTypes: true });
      for (const entry of entries) {
        if (visited >= 2000 || matches.length >= limit) break;
        if (IGNORED.has(entry.name) || entry.isSymbolicLink()) continue;
        const full = path.join(directory, entry.name);
        if (entry.isDirectory()) await walk(full);
        else if (entry.isFile() && !isSensitivePath(entry.name)) {
          visited += 1;
          const stat = await fs.stat(full);
          if (stat.size > 512 * 1024) continue;
          const content = await fs.readFile(full, 'utf8').catch(() => '');
          content.split(/\r?\n/).forEach((line, index) => {
            if (matches.length < limit && line.toLocaleLowerCase().includes(query.toLocaleLowerCase())) {
              matches.push({ path: path.relative(workspaceRoot(), full), line: index + 1, excerpt: line.slice(0, 240) });
            }
          });
        }
      }
    };
    await walk(start);
    return { query, filesVisited: visited, truncated: visited >= 2000, matches };
  }
  throw new Error('Unsupported local workspace action.');
}
