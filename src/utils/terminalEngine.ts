import { LANGUAGES_CATALOG } from '../data/languagesCatalog';
import { TOOLS_CATALOG } from '../data/toolsCatalog';
import type {
  PlatformLocale,
  PlatformSection,
  UiAccentPreset,
  UiDensityMode,
} from '../types/proschool';
import {
  AI_CURRICULUM_MODULES,
  computeSelfAttentionMatrix,
  createMlpNetwork,
  generateAiDataset,
  trainMlpBatch,
} from './aiStudioEngine';
import { runMultiLanguageScript } from './codeRunner';
import {
  COMBO_LANGUAGES,
  synthesizeCombinatorialProject,
  TOTAL_COMBINATORIAL_TEMPLATES,
} from './combinatorialEngine';
import { sha256HexSync } from './frontierLabEngine';
import { searchPlatform } from './searchEngine';
import {
  analyzeShannonEntropy,
  base64ToUtf8,
  calculateSubnet,
  computeLineDiff,
  crc32Hash,
  decodeJwtToken,
  explainCronExpression,
  hexToText,
  parseChmodOctal,
  textToHex,
  utf8ToBase64,
} from './toolEngine';

export interface VfsNode {
  type: 'dir' | 'file';
  name: string;
  mode: string;
  updatedAt: number;
  content?: string;
  children?: Record<string, VfsNode>;
}

export type ShellSiteAction =
  | { type: 'navigate'; section: PlatformSection; subTab?: string; languageId?: string }
  | { type: 'open-playground'; code: string; languageId: string }
  | { type: 'set-theme'; isDark: boolean }
  | { type: 'set-contrast'; enabled: boolean }
  | { type: 'set-locale'; locale: PlatformLocale }
  | { type: 'set-accent'; accent: UiAccentPreset }
  | { type: 'set-density'; density: UiDensityMode }
  | { type: 'open-search'; query?: string }
  | { type: 'open-mega-menu' }
  | { type: 'open-customizer' };

import {
  buildStaticMcpEndpoints,
  generateChatbotClientConfig,
  generateOpenApiActionSchema,
  PROSCHOOL_MCP_TOOLS,
} from './mcpEngine';

export interface VfsGitCommit {
  hash: string;
  branch: string;
  message: string;
  timestamp: string;
  snapshot: Record<string, string>;
}

export interface VfsGitState {
  initialized: boolean;
  branch: string;
  branches: string[];
  staged: Record<string, string>;
  commits: VfsGitCommit[];
}

export interface ShellState {
  cwd: string[];
  env: Record<string, string>;
  aliases?: Record<string, string>;
  history: string[];
  commandsRun: number;
  root: VfsNode;
  git?: VfsGitState;
}

export interface ShellExecResult {
  nextState: ShellState;
  stdout: string[];
  stderr: string[];
  clearScreen?: boolean;
  navigateSection?: string;
  siteActions?: ShellSiteAction[];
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
      'os-release': makeFile('os-release', 'NAME="PROSCHOOL Linux / AweShell v4.0"\nVERSION="6.8-browser-vfs"\nARCH="wasm32/x86_64"'),
    }),
  });

  // Normalize timestamps deterministically for clean tests
  root.updatedAt = now;

  const initialSnapshot: Record<string, string> = {};
  const collectInitial = (node: VfsNode, prefix: string) => {
    if (node.type === 'file') {
      initialSnapshot[prefix] = node.content ?? '';
    } else {
      for (const [k, ch] of Object.entries(node.children ?? {})) {
        collectInitial(ch, prefix ? `${prefix}/${k}` : `/${k}`);
      }
    }
  };
  collectInitial(root, '');

  return {
    cwd: ['home', 'engineer'],
    env: {
      USER: 'engineer',
      HOME: '/home/engineer',
      PWD: '/home/engineer',
      SHELL: '/bin/aweshell',
      TERM: 'xterm-256color',
      LANG: 'en_US.UTF-8',
      EDITOR: 'vs-web-ide',
    },
    aliases: {
      ll: 'ls -la',
      cls: 'clear',
      ai: 'open ai',
      ide: 'open playground',
      p2p: 'open p2p',
      ui: 'open ui',
    },
    history: [],
    commandsRun: 0,
    root,
    git: {
      initialized: true,
      branch: 'main',
      branches: ['main', 'feature/mcp-bridge'],
      staged: {},
      commits: [
        {
          hash: '9f4e2a1',
          branch: 'main',
          message: 'Initialize PROSCHOOL VFS workspace & toolchain',
          timestamp: new Date(now).toISOString(),
          snapshot: initialSnapshot,
        },
      ],
    },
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

function buildAsciiTree(node: VfsNode, indent = '', depth = 0): string[] {
  if (depth > 4 || node.type !== 'dir') return [];
  const names = Object.keys(node.children ?? {}).sort();
  const lines: string[] = [];
  names.forEach((name, idx) => {
    const isLast = idx === names.length - 1;
    const child = node.children![name];
    const branch = isLast ? '└── ' : '├── ';
    lines.push(`${indent}${branch}${name}${child.type === 'dir' ? '/' : ''}`);
    if (child.type === 'dir') {
      lines.push(...buildAsciiTree(child, `${indent}${isLast ? '    ' : '│   '}`, depth + 1));
    }
  });
  return lines;
}

function countVfsStats(node: VfsNode): { files: number; dirs: number; bytes: number } {
  if (node.type === 'file') {
    return { files: 1, dirs: 0, bytes: node.content?.length ?? 0 };
  }
  let files = 0;
  let dirs = 1;
  let bytes = 0;
  for (const child of Object.values(node.children ?? {})) {
    const sub = countVfsStats(child);
    files += sub.files;
    dirs += sub.dirs;
    bytes += sub.bytes;
  }
  return { files, dirs, bytes };
}

function evaluateSafeArithmetic(expr: string): number {
  const cleaned = expr.replace(/\bpi\b/gi, String(Math.PI)).replace(/\be\b/gi, String(Math.E));
  const tokens: string[] = [];
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ('+-*/%^()'.includes(ch)) {
      tokens.push(ch);
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < cleaned.length && /[0-9.]/.test(cleaned[i])) {
        num += cleaned[i++];
      }
      tokens.push(num);
      continue;
    }
    throw new Error(`Unexpected token "${ch}"`);
  }

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') {
        if (right === 0) throw new Error('Division by zero');
        left /= right;
      } else {
        left %= right;
      }
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseFactor();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseFactor = (): number => {
    const tok = peek();
    if (tok === '-') {
      consume();
      return -parseFactor();
    }
    if (tok === '+') {
      consume();
      return parseFactor();
    }
    if (tok === '(') {
      consume();
      const val = parseExpression();
      if (consume() !== ')') throw new Error('Missing closing parenthesis');
      return val;
    }
    if (tok !== undefined) {
      consume();
      const num = Number(tok);
      if (Number.isNaN(num)) throw new Error(`Invalid number "${tok}"`);
      return num;
    }
    throw new Error('Unexpected end of expression');
  };

  const result = parseExpression();
  if (pos < tokens.length) throw new Error(`Unexpected token "${tokens[pos]}"`);
  return result;
}

function generateUuidV4(): string {
  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const SECTION_ALIASES: Record<string, PlatformSection> = {
  workspace: 'workspace',
  dashboard: 'workspace',
  health: 'workspace',
  diagnostics: 'workspace',
  academy: 'learn',
  learn: 'learn',
  ai: 'ai',
  neural: 'ai',
  arena: 'arena',
  ide: 'playground',
  studio: 'playground',
  playground: 'playground',
  vscode: 'playground',
  tools: 'tools',
  sec: 'security',
  security: 'security',
  vault: 'vault',
  embed: 'vault',
  aweui: 'vault',
  labs: 'labs',
  cloud: 'labs',
  k8s: 'labs',
  cellkernel: 'labs',
  books: 'books',
  library: 'books',
  book: 'books',
  p2p: 'p2p',
  teams: 'p2p',
  collab: 'p2p',
  ecosystem: 'ecosystem',
  blueprints: 'ecosystem',
  mcp: 'ecosystem',
};

function flattenVfsFiles(node: VfsNode, prefix = ''): Record<string, string> {
  if (node.type === 'file') {
    return { [prefix]: node.content ?? '' };
  }
  let out: Record<string, string> = {};
  for (const [k, child] of Object.entries(node.children ?? {})) {
    const nextPath = prefix ? `${prefix}/${k}` : `/${k}`;
    out = { ...out, ...flattenVfsFiles(child, nextPath) };
  }
  return out;
}

function resolveJqPath(data: unknown, pathExpr: string): unknown {
  if (!pathExpr || pathExpr === '.') return data;
  const parts = pathExpr
    .replace(/^\./, '')
    .split(/\.|\[(\d+)\]/)
    .filter((p) => p !== undefined && p !== '');
  let curr: unknown = data;
  for (const part of parts) {
    if (curr === null || curr === undefined) return undefined;
    if (Array.isArray(curr) && /^\d+$/.test(part)) {
      curr = curr[Number(part)];
    } else if (typeof curr === 'object') {
      curr = (curr as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return curr;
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
  siteActions: ShellSiteAction[];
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

  const tokens = tokenizeCommand(commandBody).map((tok) =>
    tok.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_, name) =>
      name === 'PWD' ? formatCwd(state.cwd) : (state.env[name] ?? '')
    )
  );
  if (tokens.length === 0) {
    return { nextState: state, stdout: [], stderr: [], siteActions: [] };
  }

  const cmd = tokens[0];
  const args = tokens.slice(1);
  let nextState = state;
  let stdout: string[] = [];
  const stderr: string[] = [];
  let clearScreen = false;
  let navigateSection: string | undefined;
  const siteActions: ShellSiteAction[] = [];

  const ensureRootClone = () => {
    if (nextState.root === state.root) {
      nextState = { ...nextState, root: cloneRoot(state.root) };
    }
    return nextState.root;
  };

  switch (cmd) {
    case 'help': {
      stdout = [
        'AweShell v4.3 (POSIX VFS Simulator + Stateful Git + MCP CLI) — Supported Commands:',
        '  POSIX & Streams  : pwd, ls [-la], ll, tree [dir], cd <dir>, mkdir [-p], touch, write <f> <txt>, cat, less,',
        '                     head, tail, wc, grep [-i], find, sort [-r], uniq, nl, diff <a> <b>, sed, awk, jq, man <cmd>',
        '  Runners & Crypto : python <file>, node <file>, npm <build|test>, sql "<q>", base64 [-d], hex [-d],',
        '                     sha256, crc32, entropy <str>, jwt <tok>, subnet <cidr>, cron "<expr>", calc, uuid',
        '  Stateful Git     : git <init|status|add|commit -m "..."|log|branch [name]|checkout <ref>|diff>',
        '  AI MCP & Network : mcp <tools|url [origin]|config|openapi|call>, curl <url>, nslookup, traceroute',
        '  PROSCHOOL Site   : open <workspace|health|academy|ai|books|arena|ide|tools|security|vault|labs|p2p|mcp|menu|ui>,',
        '                     theme <dark|light>, contrast <on|off>, accent <preset>, lang <en|hy>, train, blueprint',
      ];
      break;
    }

    case 'man': {
      const topic = (args[0] ?? 'aweshell').toLowerCase();
      const entries: Record<string, string[]> = {
        aweshell: ['AWESHELL(1) — Browser POSIX Virtual Filesystem Simulator. Connect Localhost WebSocket bridge in the terminal header for a real OS shell.'],
        git: ['GIT(1) — Stateful VFS version control. Supports: git init, status, add, commit -m "...", log, branch, checkout, diff.'],
        mcp: ['MCP(1) — Model Context Protocol CLI. Try: mcp tools | mcp url | mcp config claude | mcp openapi.'],
        less: ['LESS(1) — Displays paginated line-numbered file contents from the VFS. Usage: less <filepath>.'],
        open: ['OPEN(1) — Switches active PROSCHOOL module. Example: open workspace | open health | open ide | open mcp.'],
      };
      stdout = entries[topic] ?? [
        `MAN(1) — Built-in manual entry for "${topic}". Execute '${topic}' inside AweShell or type 'help' for flags.`,
      ];
      break;
    }

    case 'less': {
      const target = args[0];
      if (!target) {
        stderr.push('less: missing file operand (usage: less README.md)');
        break;
      }
      const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, target));
      if (!node || node.type !== 'file') {
        stderr.push(`less: ${target}: No such file`);
      } else {
        const fileLines = (node.content ?? '').split('\n');
        stdout = [
          `--- ${target} (${fileLines.length} lines) ---`,
          ...fileLines.map((l, idx) => `${String(idx + 1).padStart(3, ' ')} | ${l}`),
          '--- (END) ---',
        ];
      }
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

    case 'write': {
      const target = args[0];
      const text = args.slice(1).join(' ');
      if (!target) {
        stderr.push('write: usage write <filepath> <content>');
        break;
      }
      const rootCopy = ensureRootClone();
      const segs = resolvePathSegments(nextState.cwd, target);
      const fileName = segs[segs.length - 1];
      const parent = getNodeAt(rootCopy, segs.slice(0, -1));
      if (!parent || parent.type !== 'dir' || !fileName) {
        stderr.push(`write: cannot create '${target}': No such directory`);
        break;
      }
      if (!parent.children) parent.children = {};
      parent.children[fileName] = makeFile(fileName, text.replace(/\\n/g, '\n'));
      stdout = [`Wrote ${text.length} bytes to ${formatCwd(segs)}`];
      break;
    }

    case 'jq': {
      const rawFlag = args[0] === '-r';
      const expr = (rawFlag ? args[1] : args[0]) ?? '.';
      const fileArg = rawFlag ? args[2] : args[1];
      let rawJson = '';
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`jq: ${fileArg}: No such file`);
          break;
        }
        rawJson = node.content ?? '';
      } else if (stdinLines) {
        rawJson = stdinLines.join('\n');
      } else {
        stderr.push('jq: provide JSON via pipe or file path (e.g. curl ... | jq .status)');
        break;
      }
      try {
        const parsed = JSON.parse(rawJson);
        const extracted = resolveJqPath(parsed, expr);
        if (rawFlag && typeof extracted === 'string') {
          stdout = [extracted];
        } else {
          stdout = [JSON.stringify(extracted, null, 2)];
        }
      } catch (err) {
        stderr.push(`jq: parse error: ${err instanceof Error ? err.message : 'invalid JSON'}`);
      }
      break;
    }

    case 'sed': {
      const scriptArg = args[0] ?? '';
      const fileArg = args[1];
      const match = scriptArg.match(/^s\/(.+?)\/(.*?)\/([gi]*)$/);
      if (!match) {
        stderr.push('sed: usage sed s/pattern/replacement/[g] [file]');
        break;
      }
      let linesToEdit: string[] = [];
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`sed: ${fileArg}: No such file`);
          break;
        }
        linesToEdit = (node.content ?? '').split('\n');
      } else if (stdinLines) {
        linesToEdit = stdinLines;
      }
      const rx = new RegExp(match[1], match[3] || '');
      stdout = linesToEdit.map((l) => l.replace(rx, match[2]));
      break;
    }

    case 'awk': {
      const prog = args[0] ?? '{print $1}';
      const fileArg = args[1];
      let sourceLines: string[] = [];
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`awk: ${fileArg}: No such file`);
          break;
        }
        sourceLines = (node.content ?? '').split('\n');
      } else if (stdinLines) {
        sourceLines = stdinLines;
      }
      const colMatch = prog.match(/\$(\d+)/);
      const colIdx = colMatch ? Number(colMatch[1]) : 1;
      stdout = sourceLines.map((line) => {
        if (colIdx === 0) return line;
        const fields = line.trim().split(/\s+/);
        return fields[colIdx - 1] ?? '';
      });
      break;
    }

    case 'npm': {
      const sub = (args[0] ?? '') === 'run' ? args[1] : args[0];
      if (sub === 'build') {
        const stats = countVfsStats(nextState.root);
        stdout = [
          '> proschool-vfs-workspace@1.0.0 build',
          `> vite-static-bundler --files ${stats.files}`,
          `dist/index.html   4.2 kB | zero-server static bundle ready (${stats.bytes}B source)`,
        ];
      } else if (sub === 'test') {
        stdout = [
          '> proschool-vfs-workspace@1.0.0 test',
          '✔ VFS files syntax verified cleanly',
          '✔ Multi-language deterministic sandbox healthy',
        ];
      } else {
        stderr.push('npm: supported commands: npm build | npm run build | npm test');
      }
      break;
    }

    case 'git': {
      const sub = args[0] ?? 'status';
      const defaultGit: VfsGitState = nextState.git ?? {
        initialized: true,
        branch: 'main',
        branches: ['main'],
        staged: {},
        commits: [],
      };
      const workingFiles = flattenVfsFiles(nextState.root);
      const headCommit = defaultGit.commits.find((c) => c.branch === defaultGit.branch) ?? defaultGit.commits[0];
      const headSnapshot = headCommit?.snapshot ?? {};

      if (sub === 'init') {
        nextState = {
          ...nextState,
          git: {
            initialized: true,
            branch: 'main',
            branches: ['main'],
            staged: {},
            commits: defaultGit.commits,
          },
        };
        stdout = [`Initialized VFS Git repository on branch '${nextState.git!.branch}'`];
      } else if (sub === 'status') {
        const modified: string[] = [];
        const untracked: string[] = [];
        for (const [pathKey, content] of Object.entries(workingFiles)) {
          if (!(pathKey in headSnapshot)) untracked.push(pathKey);
          else if (headSnapshot[pathKey] !== content) modified.push(pathKey);
        }
        const stagedKeys = Object.keys(defaultGit.staged);
        stdout = [
          `On branch ${defaultGit.branch}`,
          stagedKeys.length > 0
            ? `Changes to be committed: ${stagedKeys.map((k) => k.split('/').pop()).join(', ')}`
            : 'No staged changes.',
          modified.length > 0
            ? `Modified: ${modified.join(', ')}`
            : 'Working tree tracked files clean.',
          ...(untracked.length > 0 ? [`Untracked (${untracked.length}): ${untracked.slice(0, 6).join(', ')}`] : []),
        ];
      } else if (sub === 'add') {
        const target = args[1] ?? '.';
        const nextStaged = { ...defaultGit.staged };
        if (target === '.' || target === '-A') {
          Object.assign(nextStaged, workingFiles);
          stdout = [`Staged ${Object.keys(workingFiles).length} VFS file(s).`];
        } else {
          const full = formatCwd(resolvePathSegments(nextState.cwd, target));
          const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, target));
          if (!node || node.type !== 'file') {
            stderr.push(`git add: pathspec '${target}' did not match any file`);
            break;
          }
          nextStaged[full] = node.content ?? '';
          stdout = [`Staged ${full}`];
        }
        nextState = { ...nextState, git: { ...defaultGit, staged: nextStaged } };
      } else if (sub === 'commit') {
        const mIdx = args.indexOf('-m');
        const msg = mIdx !== -1 ? args.slice(mIdx + 1).join(' ') : args.slice(1).join(' ');
        if (!msg.trim()) {
          stderr.push('git commit: supply -m "<message>"');
          break;
        }
        const stagedOrAll =
          Object.keys(defaultGit.staged).length > 0
            ? { ...headSnapshot, ...defaultGit.staged }
            : workingFiles;
        const hash = sha256HexSync(`${msg}:${Date.now()}:${Object.keys(stagedOrAll).length}`).slice(0, 7);
        const newCommit: VfsGitCommit = {
          hash,
          branch: defaultGit.branch,
          message: msg.trim(),
          timestamp: new Date().toISOString(),
          snapshot: stagedOrAll,
        };
        nextState = {
          ...nextState,
          git: {
            ...defaultGit,
            staged: {},
            commits: [newCommit, ...defaultGit.commits].slice(0, 30),
          },
        };
        stdout = [`[${defaultGit.branch} ${hash}] ${msg.trim()}`];
      } else if (sub === 'branch') {
        const newName = args[1];
        if (!newName) {
          stdout = defaultGit.branches.map((b) => (b === defaultGit.branch ? `* ${b}` : `  ${b}`));
        } else if (defaultGit.branches.includes(newName)) {
          stderr.push(`fatal: A branch named '${newName}' already exists.`);
        } else {
          nextState = {
            ...nextState,
            git: { ...defaultGit, branches: [...defaultGit.branches, newName] },
          };
          stdout = [`Created branch '${newName}'`];
        }
      } else if (sub === 'checkout') {
        const createFlag = args[1] === '-b';
        const target = createFlag ? args[2] : args[1];
        if (!target) {
          stderr.push('git checkout: missing branch name');
          break;
        }
        const nextBranches =
          createFlag && !defaultGit.branches.includes(target)
            ? [...defaultGit.branches, target]
            : defaultGit.branches;
        if (!nextBranches.includes(target)) {
          stderr.push(`error: pathspec '${target}' did not match any branch`);
          break;
        }
        nextState = {
          ...nextState,
          git: { ...defaultGit, branches: nextBranches, branch: target },
        };
        stdout = [`Switched to branch '${target}'`];
      } else if (sub === 'diff') {
        const diffs: string[] = [];
        for (const [pathKey, content] of Object.entries(workingFiles)) {
          const prev = headSnapshot[pathKey] ?? '';
          if (prev !== content) {
            diffs.push(`--- a${pathKey}`, `+++ b${pathKey}`);
            computeLineDiff(prev, content).forEach((d) => {
              if (d.type !== 'same') diffs.push(`${d.type === 'added' ? '+' : '-'} ${d.line}`);
            });
          }
        }
        stdout = diffs.length > 0 ? diffs : ['No working tree diff against HEAD.'];
      } else if (sub === 'log') {
        stdout = defaultGit.commits.map(
          (c) => `commit ${c.hash} (${c.branch}) ${c.timestamp.slice(0, 19)} — ${c.message}`
        );
      } else {
        stderr.push(`git: unknown subcommand '${sub}'. Try: init, status, add, commit, log, branch, checkout, diff`);
      }
      break;
    }

    case 'mcp': {
      const sub = (args[0] ?? 'tools').toLowerCase();
      if (sub === 'tools') {
        stdout = [
          `PROSCHOOL Static MCP v2024-11-05 (${PROSCHOOL_MCP_TOOLS.length} Live Tools):`,
          ...PROSCHOOL_MCP_TOOLS.map((t) => `  - ${t.name}: ${t.description}`),
          `Run: open mcp  OR  mcp config <claude|cursor|vscode|gemini>  OR  mcp call proschool_search_catalog rust`,
        ];
      } else if (sub === 'url') {
        const originArg = args[1] || 'https://proschool.app';
        const eps = buildStaticMcpEndpoints(originArg);
        stdout = [
          `PROSCHOOL Direct Static MCP URL Endpoints (${originArg}):`,
          `  HTTP JSON-RPC 2.0 : ${eps.mcpHttpUrl}`,
          `  SSE Event Stream  : ${eps.mcpSseUrl}`,
          `  OpenAPI 3.1 JSON  : ${eps.openApiUrl}`,
          `  MCP Manifest      : ${eps.manifestUrl}`,
          `  Well-Known        : ${eps.wellKnownUrl}`,
          `  URL Query Gateway : ${eps.queryGatewayUrl}`,
        ];
      } else if (sub === 'config') {
        const client = (args[1] ?? 'claude').toLowerCase();
        if (!['claude', 'cursor', 'vscode', 'windsurf', 'gemini'].includes(client)) {
          stderr.push('mcp config: choose claude, cursor, vscode, windsurf, or gemini');
          break;
        }
        stdout = [
          generateChatbotClientConfig(client as 'claude' | 'cursor' | 'vscode' | 'windsurf' | 'gemini'),
        ];
      } else if (sub === 'openapi') {
        stdout = [generateOpenApiActionSchema()];
      } else if (sub === 'call') {
        const toolName = args[1] ?? 'proschool_search_catalog';
        const rawArg = args.slice(2).join(' ') || 'rust';
        if (toolName === 'proschool_search_catalog') {
          const hits = searchPlatform(
            rawArg,
            {
              languages: LANGUAGES_CATALOG,
              tools: TOOLS_CATALOG,
              embeds: [],
              securityModules: [],
              arenaProblems: [],
              aiModules: AI_CURRICULUM_MODULES,
            },
            5
          );
          stdout = [JSON.stringify({ jsonrpc: '2.0', tool: toolName, hits }, null, 2)];
        } else if (toolName === 'proschool_developer_tools') {
          stdout = [JSON.stringify({ jsonrpc: '2.0', tool: toolName, sha256: sha256HexSync(rawArg) }, null, 2)];
        } else {
          stdout = [
            JSON.stringify(
              {
                jsonrpc: '2.0',
                tool: toolName,
                input: rawArg,
                status: 'Use open mcp to run full interactive JSON-RPC Studio',
              },
              null,
              2
            ),
          ];
        }
      } else {
        stderr.push('mcp: usage mcp <tools|url [origin]|config <client>|openapi|call <tool> <arg>>');
      }
      break;
    }

    case 'curl': {
      const url = args[0] ?? 'https://api.proschool.dev/v1/health';
      if (url.includes('/mcp/tools')) {
        stdout = [JSON.stringify({ protocolVersion: '2024-11-05', tools: PROSCHOOL_MCP_TOOLS }, null, 2)];
        break;
      }
      stdout = [
        JSON.stringify(
          {
            status: 200,
            ok: true,
            endpoint: url,
            runtime: 'proschool-static-edge',
            languages: LANGUAGES_CATALOG.length,
            mcpTools: PROSCHOOL_MCP_TOOLS.length,
          },
          null,
          2
        ),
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

    case 'tree': {
      const targetPath = args[0] ?? '.';
      const segs = resolvePathSegments(nextState.cwd, targetPath);
      const node = getNodeAt(nextState.root, segs);
      if (!node || node.type !== 'dir') {
        stderr.push(`tree: '${targetPath}': No such directory`);
        break;
      }
      stdout = [formatCwd(segs), ...buildAsciiTree(node)];
      break;
    }

    case 'sort': {
      const reverse = args.includes('-r');
      const fileArg = args.find((a) => !a.startsWith('-'));
      let source: string[] = [];
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`sort: cannot read '${fileArg}'`);
          break;
        }
        source = (node.content ?? '').split('\n');
      } else if (stdinLines) {
        source = [...stdinLines];
      }
      source.sort((a, b) => (reverse ? b.localeCompare(a) : a.localeCompare(b)));
      stdout = source;
      break;
    }

    case 'uniq': {
      const fileArg = args.find((a) => !a.startsWith('-'));
      let source: string[] = [];
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`uniq: cannot read '${fileArg}'`);
          break;
        }
        source = (node.content ?? '').split('\n');
      } else if (stdinLines) {
        source = stdinLines;
      }
      stdout = source.filter((line, i) => i === 0 || line !== source[i - 1]);
      break;
    }

    case 'nl': {
      const fileArg = args.find((a) => !a.startsWith('-'));
      let source: string[] = [];
      if (fileArg) {
        const node = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, fileArg));
        if (!node || node.type !== 'file') {
          stderr.push(`nl: ${fileArg}: No such file`);
          break;
        }
        source = (node.content ?? '').split('\n');
      } else if (stdinLines) {
        source = stdinLines;
      }
      stdout = source.map((line, i) => `${String(i + 1).padStart(4, ' ')}  ${line}`);
      break;
    }

    case 'diff': {
      if (args.length < 2) {
        stderr.push('diff: usage diff <fileA> <fileB>');
        break;
      }
      const n1 = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, args[0]));
      const n2 = getNodeAt(nextState.root, resolvePathSegments(nextState.cwd, args[1]));
      if (!n1 || n1.type !== 'file' || !n2 || n2.type !== 'file') {
        stderr.push('diff: both arguments must exist and be files');
        break;
      }
      const diffLines = computeLineDiff(n1.content ?? '', n2.content ?? '');
      stdout = diffLines.map(
        (l) => `${l.type === 'added' ? '+ ' : l.type === 'removed' ? '- ' : '  '}${l.line}`
      );
      break;
    }

    case 'alias': {
      const aliases = { ...(nextState.aliases ?? {}) };
      if (args.length === 0) {
        stdout = Object.entries(aliases).map(([k, v]) => `alias ${k}='${v}'`);
        break;
      }
      const joined = args.join(' ');
      const eq = joined.indexOf('=');
      if (eq <= 0) {
        const val = aliases[joined.trim()];
        if (val) stdout = [`alias ${joined.trim()}='${val}'`];
        else stderr.push(`alias: ${joined.trim()}: not found`);
      } else {
        const key = joined.slice(0, eq).trim();
        const val = joined.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
        aliases[key] = val;
        nextState = { ...nextState, aliases };
        stdout = [`alias ${key}='${val}' registered`];
      }
      break;
    }

    case 'unalias': {
      if (!args[0]) {
        stderr.push('unalias: usage unalias <name>');
        break;
      }
      const aliases = { ...(nextState.aliases ?? {}) };
      delete aliases[args[0]];
      nextState = { ...nextState, aliases };
      break;
    }

    case 'which': {
      const target = args[0];
      if (!target) {
        stderr.push('which: missing command');
        break;
      }
      if (nextState.aliases?.[target]) {
        stdout = [`${target}: aliased to '${nextState.aliases[target]}'`];
      } else {
        stdout = [`/usr/local/aweshell/bin/${target}`];
      }
      break;
    }

    case 'uptime': {
      stdout = [
        `up 14d 06:42, 1 user (WebRTC P2P ready), load average: 0.12, 0.08, 0.05 — 0 server cost`,
      ];
      break;
    }

    case 'ps': {
      stdout = [
        '  PID TTY       TIME CMD',
        '    1 tty0  00:00:02 aweshell-vfs-init',
        `   14 tty0  00:00:01 proschool-compiler-vm (1,020 langs)`,
        '   27 tty0  00:00:00 webrtc-p2p-mesh-worker',
        '   42 tty0  00:00:00 ai-mlp-attention-kernel',
      ];
      break;
    }

    case 'free': {
      const stats = countVfsStats(nextState.root);
      const usedKb = Math.max(128, Math.ceil(stats.bytes / 1024) + 128);
      stdout = [
        '               total        used        free      shared',
        `Mem:          4096Mi       ${String(Math.round(usedKb / 1024 + 92)).padStart(3, ' ')}Mi      3990Mi        12Mi`,
        `VFS Heap:     5120Ki       ${String(usedKb).padStart(3, ' ')}Ki      ${5120 - usedKb}Ki         0Ki`,
      ];
      break;
    }

    case 'df': {
      const stats = countVfsStats(nextState.root);
      stdout = [
        'Filesystem      Size  Used Avail Use% Mounted on',
        `browser-vfs     5.0M   ${Math.max(1, Math.ceil(stats.bytes / 1024))}K  5.0M   1% /home/engineer`,
        `localstorage    5.0M   24K   4.9M   1% /var/proschool-state`,
      ];
      break;
    }

    case 'calc': {
      const expr = args.join(' ') || (stdinLines?.join(' ') ?? '');
      if (!expr) {
        stderr.push('calc: usage calc "(128 * 4) + 2^10"');
        break;
      }
      try {
        const res = evaluateSafeArithmetic(expr);
        stdout = [`${expr} = ${Number.isInteger(res) ? res : Number(res.toFixed(8))}`];
      } catch (err) {
        stderr.push(`calc: ${err instanceof Error ? err.message : 'invalid expression'}`);
      }
      break;
    }

    case 'uuid': {
      const count = Math.min(10, Math.max(1, Number(args[0]) || 1));
      stdout = Array.from({ length: count }, () => generateUuidV4());
      break;
    }

    case 'hex': {
      const decode = args.includes('-d');
      const payload = args.filter((a) => a !== '-d').join(' ') || (stdinLines?.join('\n') ?? '');
      if (decode) {
        try {
          stdout = [hexToText(payload)];
        } catch {
          stderr.push('hex: invalid hex payload');
        }
      } else {
        stdout = [textToHex(payload)];
      }
      break;
    }

    case 'crc32': {
      const payload = args.join(' ') || (stdinLines?.join('\n') ?? '');
      stdout = [`${crc32Hash(payload)}  ${args.length ? 'input' : 'stdin'}`];
      break;
    }

    case 'entropy': {
      const payload = args.join(' ') || (stdinLines?.join('\n') ?? '');
      const report = analyzeShannonEntropy(payload);
      stdout = [
        `bits/byte=${report.entropyBitsPerByte.toFixed(3)} · bytes=${report.byteLength} · redundancy=${report.redundancyPercent}% · class=${report.classification}`,
      ];
      break;
    }

    case 'jwt': {
      const token = args[0] || (stdinLines?.[0] ?? '');
      if (!token) {
        stderr.push('jwt: usage jwt <header.payload.signature>');
        break;
      }
      try {
        const decoded = decodeJwtToken(token);
        stdout = [
          `HEADER:  ${JSON.stringify(decoded.header)}`,
          `PAYLOAD: ${JSON.stringify(decoded.payload)}`,
          `EXP:     ${decoded.expiredStatus}`,
        ];
      } catch (err) {
        stderr.push(`jwt: ${err instanceof Error ? err.message : 'invalid JWT'}`);
      }
      break;
    }

    case 'subnet': {
      const cidr = args[0] ?? '10.42.0.0/24';
      try {
        const info = calculateSubnet(cidr);
        stdout = [
          `CIDR ${cidr} -> Network=${info.networkAddress} Broadcast=${info.broadcastAddress} Mask=${info.subnetMask} UsableHosts=${info.usableHosts}`,
        ];
      } catch (err) {
        stderr.push(`subnet: ${err instanceof Error ? err.message : 'invalid IPv4 CIDR'}`);
      }
      break;
    }

    case 'cron': {
      const expr = args.join(' ');
      if (!expr) {
        stderr.push('cron: usage cron "*/15 * * * *"');
        break;
      }
      const info = explainCronExpression(expr);
      if (!info.valid) stderr.push(`cron: ${info.summary}`);
      else stdout = [info.summary, ...info.fields.map((f) => `  ${f.name}: ${f.meaning}`)];
      break;
    }

    case 'chmodcalc': {
      try {
        const octal = args[0] ?? '755';
        const res = parseChmodOctal(octal);
        const summary = res.breakdown
          .map((b) => `${b.role}:${b.read ? 'r' : '-'}${b.write ? 'w' : '-'}${b.exec ? 'x' : '-'}`)
          .join(' ');
        stdout = [`${octal} -> ${res.symbolic} (${summary})`];
      } catch (err) {
        stderr.push(`chmodcalc: ${err instanceof Error ? err.message : 'invalid octal'}`);
      }
      break;
    }

    case 'open': {
      const rawTarget = (args[0] ?? '').toLowerCase();
      if (rawTarget === 'menu' || rawTarget === 'menus') {
        siteActions.push({ type: 'open-mega-menu' });
        stdout = ['Opening PROSCHOOL Unified Command Menu...'];
        break;
      }
      if (rawTarget === 'ui' || rawTarget === 'customizer') {
        siteActions.push({ type: 'open-customizer' });
        stdout = ['Opening Adaptive UI Customizer drawer...'];
        break;
      }
      if (rawTarget === 'search') {
        siteActions.push({ type: 'open-search', query: args.slice(1).join(' ') });
        stdout = ['Opening Global Search Index (⌘K)...'];
        break;
      }
      if (rawTarget === 'mcp') {
        navigateSection = 'ecosystem';
        siteActions.push({ type: 'navigate', section: 'ecosystem', subTab: 'mcp' });
        stdout = ['Opening AI MCP URL Studio & Universal Chatbot Bridge...'];
        break;
      }
      if (rawTarget === 'cellkernel') {
        navigateSection = 'labs';
        siteActions.push({ type: 'navigate', section: 'labs', subTab: 'cellkernel' });
        stdout = ['Opening CellKernel OS Microkernel & Capability IPC Lab...'];
        break;
      }
      if (rawTarget === 'workspace' || rawTarget === 'dashboard' || rawTarget === 'health' || rawTarget === 'diagnostics') {
        navigateSection = 'workspace';
        siteActions.push({
          type: 'navigate',
          section: 'workspace',
          subTab: rawTarget === 'health' || rawTarget === 'diagnostics' ? 'health' : 'dashboard',
        });
        stdout = [`Opening Unified Workspace (${rawTarget === 'health' || rawTarget === 'diagnostics' ? 'Health & Capabilities' : 'Dashboard'})...`];
        break;
      }
      const mapped = SECTION_ALIASES[rawTarget];
      if (!mapped) {
        stderr.push(
          `open: unknown target '${rawTarget}'. Try: workspace, health, academy, ai, books, arena, ide, tools, security, vault, labs, cellkernel, p2p, ecosystem, mcp, menu, ui`
        );
      } else {
        navigateSection = mapped;
        siteActions.push({ type: 'navigate', section: mapped });
        stdout = [`Navigating workspace to section: ${mapped}`];
      }
      break;
    }

    case 'theme': {
      const mode = (args[0] ?? '').toLowerCase();
      if (mode !== 'dark' && mode !== 'light') {
        stderr.push('theme: usage theme <dark|light>');
        break;
      }
      const isDark = mode === 'dark';
      siteActions.push({ type: 'set-theme', isDark });
      stdout = [`Theme switched to ${mode.toUpperCase()} mode.`];
      break;
    }

    case 'contrast': {
      const mode = (args[0] ?? '').toLowerCase();
      if (mode !== 'on' && mode !== 'off') {
        stderr.push('contrast: usage contrast <on|off>');
        break;
      }
      siteActions.push({ type: 'set-contrast', enabled: mode === 'on' });
      stdout = [`High Contrast mode ${mode === 'on' ? 'ENABLED' : 'DISABLED'}.`];
      break;
    }

    case 'lang': {
      const loc = (args[0] ?? '').toLowerCase();
      if (loc !== 'en' && loc !== 'hy') {
        stderr.push('lang: usage lang <en|hy>');
        break;
      }
      siteActions.push({ type: 'set-locale', locale: loc });
      stdout = [`Interface locale switched to ${loc === 'hy' ? 'Armenian (ՀԱՅ)' : 'English (ENG)'}.`];
      break;
    }

    case 'accent': {
      const preset = (args[0] ?? '').toLowerCase() as UiAccentPreset;
      if (!['emerald', 'cobalt', 'amber', 'violet'].includes(preset)) {
        stderr.push('accent: choose one of emerald, cobalt, amber, violet');
        break;
      }
      siteActions.push({ type: 'set-accent', accent: preset });
      stdout = [`Workspace accent palette updated to '${preset}'.`];
      break;
    }

    case 'density': {
      const mode = (args[0] ?? '').toLowerCase() as UiDensityMode;
      if (!['comfortable', 'compact', 'focus'].includes(mode)) {
        stderr.push('density: choose one of comfortable, compact, focus');
        break;
      }
      siteActions.push({ type: 'set-density', density: mode });
      stdout = [`Workspace density updated to '${mode}'.`];
      break;
    }

    case 'search': {
      const openModal = args.includes('--modal');
      const q = args.filter((a) => a !== '--modal').join(' ').trim();
      if (!q && !openModal) {
        stderr.push('search: usage search [--modal] <query>');
        break;
      }
      if (openModal) {
        siteActions.push({ type: 'open-search', query: q });
        stdout = [`Opened Global Search modal${q ? ` for "${q}"` : ''}.`];
        break;
      }
      const hits = searchPlatform(
        q,
        {
          languages: LANGUAGES_CATALOG,
          tools: TOOLS_CATALOG,
          embeds: [],
          securityModules: [],
          arenaProblems: [],
          aiModules: AI_CURRICULUM_MODULES,
        },
        8
      );
      stdout =
        hits.length > 0
          ? [
              `Search hits for "${q}" (${hits.length} shown):`,
              ...hits.map((h) => `  [${h.section.toUpperCase()}] ${h.title} — ${h.subtitle}`),
            ]
          : [`No matches for "${q}".`];
      break;
    }

    case 'learn': {
      const openFlag = args.includes('--open');
      const q = args.filter((a) => a !== '--open').join(' ').trim().toLowerCase();
      if (!q) {
        stderr.push('learn: usage learn <language> [--open]  (e.g. learn rust)');
        break;
      }
      const match =
        LANGUAGES_CATALOG.find((l) => l.id.toLowerCase() === q || l.name.toLowerCase() === q) ??
        LANGUAGES_CATALOG.find((l) => l.name.toLowerCase().includes(q));
      if (!match) {
        stderr.push(`learn: language "${q}" not found in 1,020+ catalog.`);
        break;
      }
      stdout = [
        `${match.name} (.${match.fileExtension}) · ${match.categoryLabel} · ${match.difficulty}`,
        `Paradigm: ${match.paradigm} · Install: ${match.installCommand}`,
        `Lessons (0→Pro): ${match.lessons.length} interactive modules`,
      ];
      if (openFlag) {
        siteActions.push({ type: 'navigate', section: 'learn', languageId: match.id });
        navigateSection = 'learn';
      }
      break;
    }

    case 'train': {
      const dsRaw = (args[0] ?? 'xor').toLowerCase();
      const datasetId = (['xor', 'circle', 'spiral', 'linear'].includes(dsRaw) ? dsRaw : 'xor') as
        | 'xor'
        | 'circle'
        | 'spiral'
        | 'linear';
      const epochs = Math.min(400, Math.max(10, Number(args[1]) || 80));
      const data = generateAiDataset(datasetId, 60);
      let net = createMlpNetwork([6, 4], 'tanh', 0.22, 42);
      net = trainMlpBatch(net, data, epochs);
      const lastLoss = net.lossHistory[net.lossHistory.length - 1] ?? 0;
      stdout = [
        `[Zero-Server MLP Engine] Dataset=${datasetId.toUpperCase()} · Architecture=2→6→4→1 (Tanh)`,
        `Completed ${epochs} backpropagation epochs in browser memory ($0 server cost)`,
        `BCE Loss: ${lastLoss.toFixed(4)} · Classification Accuracy: ${(net.accuracy * 100).toFixed(1)}%`,
        `Type 'open ai' to inspect live 2D decision boundary & export PyTorch/Keras code.`,
      ];
      break;
    }

    case 'attention': {
      const sentence = args.join(' ').trim() || 'Zero server neural transformers run locally';
      const attn = computeSelfAttentionMatrix(sentence.split(/\s+/));
      const row0 = attn.weights[0]?.map((w, i) => `${attn.tokens[i]}:${(w * 100).toFixed(1)}%`).join('  ') ?? '';
      stdout = [
        `[Transformer Scaled Dot-Product Q·K^T / √${attn.dModel}] Tokens (${attn.tokens.length}): ${attn.tokens.join(' ')}`,
        `Attention from "${attn.tokens[0]}" -> ${row0}`,
      ];
      break;
    }

    case 'blueprint': {
      const openFlag = args.includes('--open');
      const pos = args.filter((a) => !a.startsWith('--'));
      const langQuery = (pos[0] ?? 'typescript').toLowerCase();
      const matchedLang =
        COMBO_LANGUAGES.find((l) => l.id === langQuery || l.label.toLowerCase().includes(langQuery)) ??
        COMBO_LANGUAGES[0];
      const project = synthesizeCombinatorialProject({
        languageId: matchedLang.id,
        frameworkId: pos[1] ?? 'webrtc-mesh',
        databaseId: 'indexeddb',
        architectureId: 'local-first-crdt',
        securityId: 'webcrypto-ecdh',
        deployId: 'static-zero-cost',
        uiKitId: 'aweui-zero',
        observabilityId: 'otel-vitest',
      });
      stdout = [
        `Synthesized ${project.blueprintCode} from ${TOTAL_COMBINATORIAL_TEMPLATES.toLocaleString('en-US')}+ Matrix:`,
        `  Stack: ${project.title}`,
        `  Run:   ${project.runCommand} (${project.zeroServerCompatible ? '$0 Zero-Server' : 'Container Spec'})`,
        `  Files: ${project.files.map((f) => f.path).join(', ')}`,
      ];
      if (openFlag && project.files[0]) {
        const mappedLang = ['python', 'rust', 'go', 'javascript', 'typescript'].includes(matchedLang.id)
          ? matchedLang.id
          : 'typescript';
        siteActions.push({
          type: 'open-playground',
          code: project.files[0].content,
          languageId: mappedLang,
        });
        navigateSection = 'playground';
      }
      break;
    }

    case 'tool': {
      const op = (args[0] ?? '').toLowerCase();
      const payload = args.slice(1).join(' ') || (stdinLines?.join('\n') ?? '');
      if (op === 'sha256') stdout = [sha256HexSync(payload)];
      else if (op === 'base64') stdout = [utf8ToBase64(payload)];
      else if (op === 'base64d') stdout = [base64ToUtf8(payload)];
      else if (op === 'hex') stdout = [textToHex(payload)];
      else if (op === 'crc32') stdout = [crc32Hash(payload)];
      else if (op === 'uuid') stdout = [generateUuidV4()];
      else if (op === 'subnet') {
        try {
          const s = calculateSubnet(payload || '10.0.0.0/24');
          stdout = [`${s.networkAddress} .. ${s.broadcastAddress} (${s.usableHosts} hosts)`];
        } catch {
          stderr.push('tool subnet: invalid CIDR');
        }
      } else if (op === 'entropy') {
        const r = analyzeShannonEntropy(payload);
        stdout = [`${r.entropyBitsPerByte.toFixed(3)} bits/byte (${r.classification})`];
      } else {
        stderr.push('tool: usage tool <sha256|base64|base64d|hex|crc32|uuid|subnet|entropy> <input>');
      }
      break;
    }

    case 'aweshell': {
      const stats = countVfsStats(nextState.root);
      stdout = [
        `AweShell v4.0 — PROSCHOOL Dual-Engine Console (POSIX VFS + Live Site Runtime)`,
        `VFS Nodes: ${stats.dirs} dirs, ${stats.files} files (${stats.bytes}B) · Commands Run: ${nextState.commandsRun}`,
        `Catalogs Linked: ${LANGUAGES_CATALOG.length} languages · ${TOOLS_CATALOG.length.toLocaleString()} tools · ${TOTAL_COMBINATORIAL_TEMPLATES.toLocaleString()}+ scaffolds`,
        `Try: train xor 80 | attention "neural attention works" | blueprint rust --open | accent cobalt | theme dark`,
      ];
      break;
    }

    default: {
      stderr.push(`aweshell: command not found: ${cmd} (type 'help' for POSIX & PROSCHOOL site commands)`);
    }
  }

  // Write redirected stdout into VFS file if `>` or `>>` specified
  if (redirectTarget && stderr.length === 0) {
    const rootCopy = ensureRootClone();
    const segs = resolvePathSegments(nextState.cwd, redirectTarget);
    const fileName = segs[segs.length - 1];
    const parent = getNodeAt(rootCopy, segs.slice(0, -1));
    if (!parent || parent.type !== 'dir' || !fileName) {
      stderr.push(`aweshell: ${redirectTarget}: No such directory`);
    } else {
      if (!parent.children) parent.children = {};
      const existing = parent.children[fileName];
      const textOut = stdout.join('\n');
      if (existing && existing.type === 'dir') {
        stderr.push(`aweshell: ${redirectTarget}: Is a directory`);
      } else if (existing && appendMode) {
        existing.content = existing.content ? `${existing.content}\n${textOut}` : textOut;
        existing.updatedAt = Date.now();
      } else {
        parent.children[fileName] = makeFile(fileName, textOut);
      }
      stdout = [];
    }
  }

  return { nextState, stdout, stderr, clearScreen, navigateSection, siteActions };
}

function expandCommandAliases(segment: string, aliases?: Record<string, string>): string {
  if (!aliases) return segment;
  const trimmed = segment.trim();
  const match = trimmed.match(/^([a-zA-Z0-9_-]+)(.*)$/);
  if (!match) return segment;
  const cmdName = match[1];
  const rest = match[2] ?? '';
  const expanded = aliases[cmdName];
  return expanded ? `${expanded}${rest}` : segment;
}

export function executeShellCommand(state: ShellState, rawInput: string): ShellExecResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { nextState: state, stdout: [], stderr: [] };
  }

  // Support both `&&` and `;` chaining cleanly outside quotes
  const chainedParts = trimmed.split(/\s*(?:&&|;)\s*/);
  let curState: ShellState = {
    ...state,
    aliases: state.aliases ?? { ll: 'ls -la', cls: 'clear' },
    history: [...state.history, trimmed].slice(-80),
    commandsRun: state.commandsRun + 1,
  };

  const allStdout: string[] = [];
  const allStderr: string[] = [];
  let clearScreen = false;
  let navigateSection: string | undefined;
  const siteActions: ShellSiteAction[] = [];

  for (const chainSegment of chainedParts) {
    const expandedChain = expandCommandAliases(chainSegment, curState.aliases);
    const stages = splitPipesOutsideQuotes(expandedChain);
    let pipeBuffer: string[] | null = null;
    let stageFailed = false;

    for (let sIdx = 0; sIdx < stages.length; sIdx++) {
      const stageCmd = expandCommandAliases(stages[sIdx], curState.aliases);
      const res = runSingleCommandStage(stageCmd, curState, pipeBuffer);
      curState = res.nextState;
      if (res.clearScreen) clearScreen = true;
      if (res.navigateSection) navigateSection = res.navigateSection;
      if (res.siteActions.length > 0) siteActions.push(...res.siteActions);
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
    siteActions,
  };
}
