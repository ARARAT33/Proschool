import { runMultiLanguageScript } from './codeRunner';
import { sha256HexSync } from './frontierLabEngine';

export interface VfsNode {
  type: 'dir' | 'file';
  name: string;
  mode: string;
  updatedAt: number;
  content?: string;
  children?: Record<string, VfsNode>;
}

export interface ShellState {
  cwd: string[];
  env: Record<string, string>;
  history: string[];
  commandsRun: number;
  root: VfsNode;
}

export interface ShellExecResult {
  nextState: ShellState;
  stdout: string[];
  stderr: string[];
  clearScreen?: boolean;
  navigateSection?: string;
}

function makeFile(name: string, content: string, mode = '-rw-r--r--'): VfsNode {
  return {
    type: 'file',
    name,
    mode,
    updatedAt: Date.now(),
    content,
  };
}

function makeDir(name: string, children: Record<string, VfsNode> = {}, mode = 'drwxr-xr-x'): VfsNode {
  return {
    type: 'dir',
    name,
    mode,
    updatedAt: Date.now(),
    children,
  };
}

export function createInitialShellState(): ShellState {
  const now = Date.now();
  const root: VfsNode = makeDir('/', {
    home: makeDir('home', {
      engineer: makeDir('engineer', {
        '.bashrc': makeFile(
          '.bashrc',
          'export EDITOR="code-studio"\nexport PATH="/usr/local/bin:/usr/bin"\n# Welcome to proschool-sh POSIX Workspace'
        ),
        'README.md': makeFile(
          'README.md',
          '# PROSCHOOL Local Workspace\nRun `python projects/algo/main.py` or `node projects/api/server.js`\nInspect system routes with `curl https://api.proschool.dev/v1/health`.'
        ),
        projects: makeDir('projects', {
          algo: makeDir('algo', {
            'main.py': makeFile(
              'main.py',
              `limit = 5\ntotal = 0\nfor i in range(1, 6):\n    total += i\nprint(f"Fibonacci-sum 1..{limit} = {total}")`
            ),
            'notes.txt': makeFile(
              'notes.txt',
              'Two Sum O(n) hash map\nBinary Search O(log n)\nTopological Sort Kahn BFS\nDijkstra Shortest Path'
            ),
          }),
          api: makeDir('api', {
            'server.js': makeFile(
              'server.js',
              `const routes = ['/health', '/v1/languages', '/v1/judge'];\nconsole.log('Booting PROSCHOOL API:', JSON.stringify(routes));`
            ),
            'queries.sql': makeFile(
              'queries.sql',
              'SELECT name, year, rank FROM languages WHERE year >= 2005 ORDER BY rank ASC;'
            ),
          }),
        }),
      }),
    }),
    etc: makeDir('etc', {
      hosts: makeFile('hosts', '127.0.0.1 localhost\n10.42.0.10 k8s-ingress.proschool.internal\n10.42.0.21 postgres-primary.internal'),
      'os-release': makeFile('os-release', 'NAME="PROSCHOOL Linux"\nVERSION="6.8-browser-vfs"\nARCH="wasm32/x86_64"'),
    }),
  });

  // Normalize timestamps deterministically for clean tests
  root.updatedAt = now;

  return {
    cwd: ['home', 'engineer'],
    env: {
      USER: 'engineer',
      HOME: '/home/engineer',
      SHELL: '/bin/proschool-sh',
      TERM: 'xterm-256color',
      LANG: 'en_US.UTF-8',
    },
    history: [],
    commandsRun: 0,
    root,
  };
}

function cloneRoot(node: VfsNode): VfsNode {
  if (node.type === 'file') {
    return { ...node };
  }
  const copiedChildren: Record<string, VfsNode> = {};
  for (const [k, child] of Object.entries(node.children ?? {})) {
    copiedChildren[k] = cloneRoot(child);
  }
  return { ...node, children: copiedChildren };
}

export function formatCwd(cwd: string[]): string {
  return cwd.length === 0 ? '/' : `/${cwd.join('/')}`;
}

export function resolvePathSegments(cwd: string[], rawPath: string): string[] {
  const expanded = rawPath.startsWith('~')
    ? `/home/engineer${rawPath.slice(1)}`
    : rawPath;
  const base = expanded.startsWith('/') ? [] : [...cwd];
  for (const part of expanded.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      base.pop();
    } else {
      base.push(part);
    }
  }
  return base;
}

export function getNodeAt(root: VfsNode, segments: string[]): VfsNode | null {
  let curr: VfsNode = root;
  for (const seg of segments) {
    if (curr.type !== 'dir' || !curr.children || !curr.children[seg]) {
      return null;
    }
    curr = curr.children[seg];
  }
  return curr;
}

function tokenizeCommand(segment: string): string[] {
  const tokens: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < segment.length; i++) {
    const ch = segment[i];
    if ((ch === '"' || ch === "'") && segment[i - 1] !== '\\') {
      if (quote === ch) {
        quote = null;
      } else if (!quote) {
        quote = ch;
      } else {
        cur += ch;
      }
      continue;
    }
    if (!quote && /\s/.test(ch)) {
      if (cur.length > 0) {
        tokens.push(cur);
        cur = '';
      }
      continue;
    }
    cur += ch;
  }
  if (cur.length > 0) tokens.push(cur);
  return tokens;
}

function splitPipesOutsideQuotes(cmd: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let quote: '"' | "'" | null = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if ((ch === '"' || ch === "'") && cmd[i - 1] !== '\\') {
      quote = quote === ch ? null : quote ?? ch;
    }
    if (!quote && ch === '|') {
      parts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function collectTreePaths(node: VfsNode, prefix: string): string[] {
  if (node.type === 'file') return [prefix];
  const results: string[] = prefix ? [prefix] : [];
  for (const childName of Object.keys(node.children ?? {}).sort()) {
    const child = node.children![childName];
    const nextPrefix = prefix ? `${prefix}/${childName}` : `/${childName}`;
    results.push(...collectTreePaths(child, nextPrefix));
  }
  return results;
}

function runSingleCommandStage(
  rawStage: string,
  state: ShellState,
  stdinLines: string[] | null
): {
  nextState: ShellState;
  stdout: string[];
  stderr: string[];
  clearScreen?: boolean;
  navigateSection?: string;
} {
  // Handle output redirection (`>>` or `>`)
  let appendMode = false;
  let redirectTarget: string | null = null;
  let commandBody = rawStage;

  const appendMatch = rawStage.match(/^(.+?)\s*>>\s*(\S+)\s*$/);
  const overwriteMatch = !appendMatch ? rawStage.match(/^(.+?)\s*>\s*(\S+)\s*$/) : null;
  if (appendMatch) {
    commandBody = appendMatch[1].trim();
    redirectTarget = appendMatch[2].trim();
    appendMode = true;
  } else if (overwriteMatch) {
    commandBody = overwriteMatch[1].trim();
    redirectTarget = overwriteMatch[2].trim();
  }

  const tokens = tokenizeCommand(commandBody);
  if (tokens.length === 0) {
    return { nextState: state, stdout: [], stderr: [] };
  }

  const cmd = tokens[0];
  const args = tokens.slice(1);
  let nextState = state;
  let stdout: string[] = [];
  const stderr: string[] = [];
  let clearScreen = false;
  let navigateSection: string | undefined;

  const ensureRootClone = () => {
    if (nextState.root === state.root) {
      nextState = { ...nextState, root: cloneRoot(state.root) };
    }
    return nextState.root;
  };

  switch (cmd) {
    case 'help': {
      stdout = [
        'proschool-sh POSIX Workspace — Supported Commands:',
        '  Files & Navigation : pwd, ls [-la], cd <dir>, mkdir [-p] <dir>, touch <file>, cat <file>,',
        '                       head [-n N], tail [-n N], wc [-l|-w|-c], grep <pat> [file], find [path]',
        '                       cp <src> <dst>, mv <src> <dst>, rm [-rf] <path>, chmod <mode> <file>',
        '  Runners & Crypto   : python <file>, node <file>, sql "<query>", base64 [-d] <text>, sha256 <text>',
        '  Dev & Network      : git <status|log|branch>, curl <url>, nslookup <domain>, traceroute <host>',
        '  Shell & Navigation : echo <text> [>|>> file], env, export K=V, history, whoami, uname, clear, open <section>',
      ];
      break;
    }

    case 'clear': {
      clearScreen = true;
      break;
    }

    case 'pwd': {
      stdout = [formatCwd(nextState.cwd)];
      break;
    }

    case 'whoami': {
      stdout = [nextState.env.USER ?? 'engineer'];
      break;
    }

    case 'date': {
      stdout = [new Date().toUTCString()];
      break;
    }

    case 'uname': {
      stdout = [
        args.includes('-a')
          ? 'PROSCHOOL-Linux 6.8.0-browser-vfs #1 SMP PREEMPT wasm32/x86_64 GNU/Linux'
          : 'PROSCHOOL-Linux',
      ];
      break;
    }

    case 'env': {
      stdout = Object.entries(nextState.env).map(([k, v]) => `${k}=${v}`);
      break;
    }

    case 'export': {
      const pair = args.join(' ');
      const eqIdx = pair.indexOf('=');
      if (eqIdx <= 0) {
        stderr.push('export: usage export KEY=VALUE');
      } else {
        const k = pair.slice(0, eqIdx).trim();
        const v = pair.slice(eqIdx + 1).trim();
        nextState = { ...nextState, env: { ...nextState.env, [k]: v } };
      }
      break;
    }

    case 'history': {
      stdout = nextState.history.map((h, i) => `${String(i + 1).padStart(4, ' ')}  ${h}`);
      break;
    }

    case 'echo': {
      const expanded = args.map((a) =>
        a.startsWith('$') ? (nextState.env[a.slice(1)] ?? '') : a
      );
      stdout = [expanded.join(' ')];
      break;
    }

    case 'cd': {
      const target = args[0] ?? '~';
      const segs = resolvePathSegments(nextState.cwd, target);
      const node = getNodeAt(nextState.root, segs);
      if (!node) {
        stderr.push(`cd: no such file or directory: ${target}`);
      } else if (node.type !== 'dir') {
        stderr.push(`cd: not a directory: ${target}`);
      } else {
        nextState = { ...nextState, cwd: segs };
      }
      break;
    }

    case 'ls':
    case 'll': {
      const showLong = cmd === 'll' || args.some((a) => a.startsWith('-') && a.includes('l'));
      const showAll = cmd === 'll' || args.some((a) => a.startsWith('-') && a.includes('a'));
      const pathArg = args.find((a) => !a.startsWith('-')) ?? '.';
      const segs = resolvePathSegments(nextState.cwd, pathArg);
      const target = getNodeAt(nextState.root, segs);
      if (!target) {
        stderr.push(`ls: cannot access '${pathArg}': No such file or directory`);
        break;
      }
      if (target.type === 'file') {
        stdout = [showLong ? `${target.mode} 1 engineer staff ${String(target.content?.length ?? 0).padStart(5, ' ')} ${target.name}` : target.name];
        break;
      }
      const names = Object.keys(target.children ?? {})
        .filter((n) => showAll || !n.startsWith('.'))
        .sort();
      if (showLong) {
        stdout = names.map((n) => {
          const child = target.children![n];
          const size = child.type === 'dir' ? 4096 : (child.content?.length ?? 0);
          return `${child.mode}  ${String(size).padStart(5, ' ')}  ${child.name}${child.type === 'dir' ? '/' : ''}`;
        });
      } else {
        const formatted = names.map((n) => {
          const child = target.children![n];
          return child.type === 'dir' ? `${n}/` : n;
        });
        if (formatted.length > 0) stdout = [formatted.join('  ')];
      }
      break;
    }

    case 'mkdir': {
      const recursive = args.includes('-p');
      const targets = args.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) {
        stderr.push('mkdir: missing operand');
        break;
      }
      const rootCopy = ensureRootClone();
      for (const raw of targets) {
        const segs = resolvePathSegments(nextState.cwd, raw);
        if (segs.length === 0) continue;
        let curr = rootCopy;
        let failed = false;
        for (let i = 0; i < segs.length; i++) {
          const part = segs[i];
          const isLast = i === segs.length - 1;
          if (!curr.children) curr.children = {};
          const existing = curr.children[part];
          if (existing) {
            if (existing.type !== 'dir') {
              stderr.push(`mkdir: cannot create directory '${raw}': File exists`);
              failed = true;
              break;
            }
            if (isLast && !recursive) {
              stderr.push(`mkdir: cannot create directory '${raw}': File exists`);
              failed = true;
              break;
            }
            curr = existing;
          } else {
            if (!isLast && !recursive) {
              stderr.push(`mkdir: cannot create directory '${raw}': No such file or directory`);
              failed = true;
              break;
            }
            const created = makeDir(part);
            curr.children[part] = created;
            curr = created;
          }
        }
        if (failed) break;
      }
      break;
    }

    case 'touch': {
      const targets = args.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) {
        stderr.push('touch: missing file operand');
        break;
      }
      const rootCopy = ensureRootClone();
      for (const raw of targets) {
        const segs = resolvePathSegments(nextState.cwd, raw);
        const fileName = segs[segs.length - 1];
        const parent = getNodeAt(rootCopy, segs.slice(0, -1));
        if (!parent || parent.type !== 'dir' || !fileName) {
          stderr.push(`touch: cannot touch '${raw}': No such file or directory`);
          continue;
        }
        if (!parent.children) parent.children = {};
        if (!parent.children[fileName]) {
          parent.children[fileName] = makeFile(fileName, '');
        } else {
          parent.children[fileName].updatedAt = Date.now();
        }
      }
      break;
    }

    case 'cat': {
      if (args.length === 0 && stdinLines) {
        stdout = [...stdinLines];
        break;
      }
      if (args.length === 0) {
        stderr.push('cat: missing file operand');
        break;
      }
      for (const raw of args) {
        const segs = resolvePathSegments(nextState.cwd, raw);
        const node = getNodeAt(nextState.root, segs);
        if (!node) {
          stderr.push(`cat: ${raw}: No such file or directory`);
        } else if (node.type === 'dir') {
          stderr.push(`cat: ${raw}: Is a directory`);
        } else {
          stdout.push(...(node.content ?? '').split('\n'));
        }
      }
      break;
    }

    case 'head':
    case 'tail': {
      let lineLimit = 10;
      const nIdx = args.indexOf('-n');
      if (nIdx !== -1 && args[nIdx + 1]) {
        lineLimit = Math.max(1, Number(args[nIdx + 1]) || 10);
      }
      const fileArg = args.find((a, idx) => !a.startsWith('-') && idx !== nIdx + 1);
      let source: string[] = [];
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`${cmd}: cannot open '${fileArg}'`);
          break;
        }
        source = (node.content ?? '').split('\n');
      } else if (stdinLines) {
        source = stdinLines;
      }
      stdout = cmd === 'head' ? source.slice(0, lineLimit) : source.slice(-lineLimit);
      break;
    }

    case 'wc': {
      const flagL = args.includes('-l');
      const flagW = args.includes('-w');
      const flagC = args.includes('-c');
      const fileArg = args.find((a) => !a.startsWith('-'));
      let text = '';
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`wc: ${fileArg}: No such file`);
          break;
        }
        text = node.content ?? '';
      } else if (stdinLines) {
        text = stdinLines.join('\n');
      }
      const linesCount = text ? text.split('\n').length : 0;
      const wordsCount = text.trim() ? text.trim().split(/\s+/).length : 0;
      const charsCount = text.length;
      if (flagL) stdout = [String(linesCount)];
      else if (flagW) stdout = [String(wordsCount)];
      else if (flagC) stdout = [String(charsCount)];
      else stdout = [`${linesCount}  ${wordsCount}  ${charsCount}${fileArg ? ` ${fileArg}` : ''}`];
      break;
    }

    case 'grep': {
      const ignoreCase = args.includes('-i');
      const positional = args.filter((a) => !a.startsWith('-'));
      const pattern = positional[0];
      const fileArg = positional[1];
      if (!pattern) {
        stderr.push('grep: missing pattern');
        break;
      }
      let linesToSearch: string[] = [];
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`grep: ${fileArg}: No such file`);
          break;
        }
        linesToSearch = (node.content ?? '').split('\n');
      } else if (stdinLines) {
        linesToSearch = stdinLines;
      }
      const needle = ignoreCase ? pattern.toLowerCase() : pattern;
      stdout = linesToSearch.filter((line) =>
        (ignoreCase ? line.toLowerCase() : line).includes(needle)
      );
      break;
    }

    case 'find': {
      const startPath = args[0] ?? '.';
      const segs = resolvePathSegments(nextState.cwd, startPath);
      const node = getNodeAt(nextState.root, segs);
      if (!node) {
        stderr.push(`find: '${startPath}': No such file or directory`);
        break;
      }
      stdout = collectTreePaths(node, formatCwd(segs));
      break;
    }

    case 'rm': {
      const recursive = args.some((a) => a === '-r' || a === '-rf' || a === '-fr');
      const targets = args.filter((a) => !a.startsWith('-'));
      if (targets.length === 0) {
        stderr.push('rm: missing operand');
        break;
      }
      const rootCopy = ensureRootClone();
      for (const raw of targets) {
        const segs = resolvePathSegments(nextState.cwd, raw);
        if (segs.length === 0) {
          stderr.push("rm: cannot remove '/'");
          continue;
        }
        const name = segs[segs.length - 1];
        const parent = getNodeAt(rootCopy, segs.slice(0, -1));
        const target = parent?.children?.[name];
        if (!parent || !target) {
          stderr.push(`rm: cannot remove '${raw}': No such file or directory`);
          continue;
        }
        if (target.type === 'dir' && !recursive) {
          stderr.push(`rm: cannot remove '${raw}': Is a directory (use -rf)`);
          continue;
        }
        delete parent.children![name];
      }
      break;
    }

    case 'cp':
    case 'mv': {
      if (args.length < 2) {
        stderr.push(`${cmd}: missing destination file operand`);
        break;
      }
      const srcSegs = resolvePathSegments(nextState.cwd, args[0]);
      const dstSegs = resolvePathSegments(nextState.cwd, args[1]);
      const srcName = srcSegs[srcSegs.length - 1];
      const rootCopy = ensureRootClone();
      const srcParent = getNodeAt(rootCopy, srcSegs.slice(0, -1));
      const srcNode = srcParent?.children?.[srcName];
      if (!srcParent || !srcNode) {
        stderr.push(`${cmd}: cannot stat '${args[0]}': No such file or directory`);
        break;
      }
      const dstNode = getNodeAt(rootCopy, dstSegs);
      let targetParent: VfsNode | null = null;
      let targetName = dstSegs[dstSegs.length - 1];
      if (dstNode && dstNode.type === 'dir') {
        targetParent = dstNode;
        targetName = srcName;
      } else {
        targetParent = getNodeAt(rootCopy, dstSegs.slice(0, -1));
      }
      if (!targetParent || targetParent.type !== 'dir' || !targetName) {
        stderr.push(`${cmd}: cannot create '${args[1]}': No such directory`);
        break;
      }
      if (!targetParent.children) targetParent.children = {};
      const cloned = cloneRoot(srcNode);
      cloned.name = targetName;
      targetParent.children[targetName] = cloned;
      if (cmd === 'mv') {
        delete srcParent.children![srcName];
      }
      break;
    }

    case 'chmod': {
      if (args.length < 2) {
        stderr.push('chmod: usage chmod <755|644> <file>');
        break;
      }
      const modeArg = args[0];
      const fileArg = args[1];
      const rootCopy = ensureRootClone();
      const segs = resolvePathSegments(nextState.cwd, fileArg);
      const node = getNodeAt(rootCopy, segs);
      if (!node) {
        stderr.push(`chmod: cannot access '${fileArg}': No such file or directory`);
        break;
      }
      const prefix = node.type === 'dir' ? 'd' : '-';
      node.mode = modeArg === '755' || modeArg === '+x' ? `${prefix}rwxr-xr-x` : `${prefix}rw-r--r--`;
      stdout = [`Updated permissions of ${fileArg} to ${node.mode}`];
      break;
    }

    case 'python':
    case 'python3':
    case 'node': {
      const target = args[0];
      if (!target) {
        stderr.push(`${cmd}: provide a script file path (e.g. ${cmd} projects/algo/main.py)`);
        break;
      }
      const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, target));
      if (!node || node.type !== 'file') {
        stderr.push(`${cmd}: can't open file '${target}': No such file`);
        break;
      }
      const langId = cmd === 'node' ? 'javascript' : 'python';
      const runRes = runMultiLanguageScript(node.content ?? '', langId);
      stdout = [...runRes.stdout];
      stderr.push(...runRes.stderr);
      break;
    }

    case 'sql': {
      const query = args.join(' ');
      if (!query) {
        stderr.push('sql: pass a SELECT query (e.g. sql "SELECT * FROM languages LIMIT 3;")');
        break;
      }
      const runRes = runMultiLanguageScript(query, 'sql');
      if (runRes.sqlTable) {
        stdout = [
          runRes.sqlTable.columns.join(' | '),
          ...runRes.sqlTable.rows.map((r) => runRes.sqlTable!.columns.map((c) => String(r[c] ?? '')).join(' | ')),
        ];
      } else {
        stdout = runRes.stdout;
      }
      stderr.push(...runRes.stderr);
      break;
    }

    case 'base64': {
      const decode = args.includes('-d');
      const payload = args.filter((a) => a !== '-d').join(' ') || (stdinLines?.join('\n') ?? '');
      if (decode) {
        try {
          stdout = [decodeURIComponent(escape(atob(payload.trim())))];
        } catch {
          stderr.push('base64: invalid base64 input');
        }
      } else {
        stdout = [btoa(unescape(encodeURIComponent(payload)))];
      }
      break;
    }

    case 'sha256': {
      const payload = args.join(' ') || (stdinLines?.join('\n') ?? '');
      stdout = [`${sha256HexSync(payload)}  ${args.length ? 'input' : 'stdin'}`];
      break;
    }

    case 'git': {
      const sub = args[0] ?? 'status';
      if (sub === 'status') {
        stdout = [
          'On branch main',
          "Your branch is up to date with 'origin/main'.",
          'Workspace VFS synchronized in local browser persistence.',
        ];
      } else if (sub === 'branch') {
        stdout = ['* main', '  feature/wasm-compiler', '  feature/p2p-mesh'];
      } else if (sub === 'log') {
        stdout = [
          'commit 9f4e2a1 (HEAD -> main) — Add POSIX shell & Algorithm Arena judge',
          'commit 4b1c8d0 — Add WebRTC DataChannel mesh & Cloud K8s simulator',
          'commit 0e77a12 — Initialize PROSCHOOL 1,020+ language repository',
        ];
      } else {
        stderr.push(`git: '${sub}' supported in full Git DAG Studio (run: open ecosystem)`);
      }
      break;
    }

    case 'curl': {
      const url = args[0] ?? 'https://api.proschool.dev/v1/health';
      stdout = [
        `HTTP/2 200 OK`,
        `content-type: application/json; charset=utf-8`,
        `strict-transport-security: max-age=31536000; includeSubDomains`,
        `x-proschool-edge: europe-west2-anycast`,
        ``,
        JSON.stringify({ status: 'healthy', endpoint: url, runtime: 'proschool-edge-v1', languages: 1020 }, null, 2),
      ];
      break;
    }

    case 'nslookup': {
      const host = args[0] ?? 'proschool.dev';
      stdout = [
        `Server:         1.1.1.1`,
        `Address:        1.1.1.1#53`,
        ``,
        `Non-authoritative answer:`,
        `Name:   ${host}`,
        `Address: 104.21.48.209`,
        `AAAA:   2606:4700:3034::ac43:c12b`,
      ];
      break;
    }

    case 'traceroute': {
      const host = args[0] ?? 'api.proschool.dev';
      stdout = [
        `traceroute to ${host} (104.21.48.209), 30 hops max, 60 byte packets`,
        ` 1  gateway.local (192.168.1.1)  0.84 ms  0.79 ms`,
        ` 2  isp-core-ixp.net (172.16.8.1)  4.21 ms  4.10 ms`,
        ` 3  anycast-edge.proschool.dev (104.21.48.209)  9.62 ms  9.55 ms`,
      ];
      break;
    }

    case 'open': {
      const target = (args[0] ?? '').toLowerCase();
      const valid = ['learn', 'arena', 'playground', 'tools', 'security', 'vault', 'labs', 'p2p', 'ecosystem'];
      if (!valid.includes(target)) {
        stderr.push(`open: choose one of ${valid.join(', ')}`);
      } else {
        navigateSection = target;
        stdout = [`Navigating workspace to section: ${target}`];
      }
      break;
    }

    default: {
      stderr.push(`proschool-sh: command not found: ${cmd} (type 'help' for built-in commands)`);
    }
  }

  // Write redirected stdout into VFS file if `>` or `>>` specified
  if (redirectTarget && stderr.length === 0) {
    const rootCopy = ensureRootClone();
    const segs = resolvePathSegments(nextState.cwd, redirectTarget);
    const fileName = segs[segs.length - 1];
    const parent = getNodeAt(rootCopy, segs.slice(0, -1));
    if (!parent || parent.type !== 'dir' || !fileName) {
      stderr.push(`proschool-sh: ${redirectTarget}: No such directory`);
    } else {
      if (!parent.children) parent.children = {};
      const existing = parent.children[fileName];
      const textOut = stdout.join('\n');
      if (existing && existing.type === 'dir') {
        stderr.push(`proschool-sh: ${redirectTarget}: Is a directory`);
      } else if (existing && appendMode) {
        existing.content = existing.content ? `${existing.content}\n${textOut}` : textOut;
        existing.updatedAt = Date.now();
      } else {
        parent.children[fileName] = makeFile(fileName, textOut);
      }
      stdout = [];
    }
  }

  return { nextState, stdout, stderr, clearScreen, navigateSection };
}

export function executeShellCommand(state: ShellState, rawInput: string): ShellExecResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { nextState: state, stdout: [], stderr: [] };
  }

  // Support `&&` chaining cleanly
  const chainedParts = trimmed.split(/\s*&&\s*/);
  let curState: ShellState = {
    ...state,
    history: [...state.history, trimmed].slice(-80),
    commandsRun: state.commandsRun + 1,
  };

  const allStdout: string[] = [];
  const allStderr: string[] = [];
  let clearScreen = false;
  let navigateSection: string | undefined;

  for (const chainSegment of chainedParts) {
    const stages = splitPipesOutsideQuotes(chainSegment);
    let pipeBuffer: string[] | null = null;
    let stageFailed = false;

    for (let sIdx = 0; sIdx < stages.length; sIdx++) {
      const res = runSingleCommandStage(stages[sIdx], curState, pipeBuffer);
      curState = res.nextState;
      if (res.clearScreen) clearScreen = true;
      if (res.navigateSection) navigateSection = res.navigateSection;
      if (res.stderr.length > 0) {
        allStderr.push(...res.stderr);
        stageFailed = true;
        break;
      }
      pipeBuffer = res.stdout;
    }

    if (!stageFailed && pipeBuffer) {
      allStdout.push(...pipeBuffer);
    }
    if (stageFailed) break;
  }

  return {
    nextState: curState,
    stdout: allStdout,
    stderr: allStderr,
    clearScreen,
    navigateSection,
  };
}
