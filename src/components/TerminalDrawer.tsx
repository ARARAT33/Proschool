import {
  Download,
  Maximize2,
  Minimize2,
  PictureInPicture2,
  RotateCcw,
  Terminal as TerminalIcon,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AweShellDockMode, PlatformSection } from '../types/proschool';
import {
  createInitialShellState,
  executeShellCommand,
  type ShellSiteAction,
  type ShellState,
} from '../utils/terminalEngine';

interface TerminalDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateSection: (section: PlatformSection) => void;
  onSiteActions?: (actions: ShellSiteAction[]) => void;
  dockMode?: AweShellDockMode;
  onChangeDockMode?: (mode: AweShellDockMode) => void;
  pendingCommand?: string | null;
  onConsumePendingCommand?: () => void;
}

interface TerminalLine {
  id: number;
  kind: 'prompt' | 'stdout' | 'stderr' | 'info';
  text: string;
}

const SHELL_STORAGE_KEY = 'proschool_shell_state';

const POSIX_MACROS = [
  'ls -la',
  'git status',
  'git log',
  'less README.md',
  'man git',
  'python projects/algo/main.py',
  'npm test',
];

const SITE_MACROS = [
  'open workspace',
  'open health',
  'mcp url',
  'mcp tools',
  'open mcp',
  'train xor 80',
  'help',
];

const KNOWN_COMMANDS = [
  'ls',
  'll',
  'tree',
  'cd',
  'pwd',
  'mkdir',
  'touch',
  'write',
  'cat',
  'less',
  'man',
  'head',
  'tail',
  'wc',
  'grep',
  'find',
  'sort',
  'uniq',
  'nl',
  'diff',
  'cp',
  'mv',
  'rm',
  'chmod',
  'chmodcalc',
  'echo',
  'env',
  'export',
  'alias',
  'unalias',
  'which',
  'uptime',
  'ps',
  'free',
  'df',
  'whoami',
  'uname',
  'date',
  'history',
  'clear',
  'help',
  'python',
  'node',
  'sql',
  'calc',
  'jq',
  'sed',
  'awk',
  'npm',
  'uuid',
  'sha256',
  'base64',
  'hex',
  'crc32',
  'entropy',
  'jwt',
  'subnet',
  'cron',
  'git',
  'curl',
  'nslookup',
  'traceroute',
  'mcp',
  'open',
  'theme',
  'contrast',
  'lang',
  'accent',
  'density',
  'search',
  'learn',
  'train',
  'attention',
  'blueprint',
  'tool',
  'aweshell',
];

function formatCwdPrompt(cwd: string[]): string {
  if (cwd.length === 0) return '/';
  if (cwd[0] === 'home' && cwd[1] === 'engineer') {
    return cwd.length === 2 ? '~' : `~/${cwd.slice(2).join('/')}`;
  }
  return `/${cwd.join('/')}`;
}

export function TerminalDrawer({
  isOpen,
  onClose,
  onNavigateSection,
  onSiteActions,
  dockMode = 'bottom',
  onChangeDockMode,
  pendingCommand,
  onConsumePendingCommand,
}: TerminalDrawerProps) {
  const [shellState, setShellState] = useState<ShellState>(() => {
    try {
      const raw = localStorage.getItem(SHELL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ShellState;
        if (parsed && parsed.root && Array.isArray(parsed.cwd)) {
          return parsed;
        }
      }
    } catch {
      // fall back to fresh initial shell
    }
    return createInitialShellState();
  });

  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 1,
      kind: 'info',
      text: 'AweShell v4.2 (POSIX VFS + Git + jq/sed/awk + MCP CLI) — Try `git status`, `mcp tools`, `open mcp`, `train xor 80`, `npm test`, or `help`.',
    },
  ]);
  const [input, setInput] = useState('');
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [localDock, setLocalDock] = useState<AweShellDockMode>(dockMode);
  const [shellMode, setShellMode] = useState<'vfs' | 'local-ws'>('vfs');
  const [wsEndpoint, setWsEndpoint] = useState('ws://127.0.0.1:7681');
  const [wsConsent, setWsConsent] = useState(false);
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const wsRef = useRef<WebSocket | null>(null);

  const activeDock = onChangeDockMode ? dockMode : localDock;
  const setDock = (next: AweShellDockMode) => {
    if (onChangeDockMode) onChangeDockMode(next);
    else setLocalDock(next);
  };

  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lineCounter = useRef(2);

  useEffect(() => {
    return () => {
      wsRef.current?.close();
    };
  }, []);

  const connectLocalWsBridge = () => {
    if (!wsConsent) {
      setLines((prev) => [
        ...prev,
        {
          id: lineCounter.current++,
          kind: 'stderr',
          text: 'Permission required: check the localhost bridge consent box before opening a WebSocket shell.',
        },
      ]);
      return;
    }
    try {
      wsRef.current?.close();
      setWsStatus('connecting');
      const socket = new WebSocket(wsEndpoint);
      wsRef.current = socket;
      socket.onopen = () => {
        setWsStatus('connected');
        setLines((prev) => [
          ...prev,
          {
            id: lineCounter.current++,
            kind: 'info',
            text: `Connected to Localhost Terminal Bridge (${wsEndpoint}). Commands sent here run on your local daemon.`,
          },
        ]);
      };
      socket.onmessage = (ev) => {
        const msg = typeof ev.data === 'string' ? ev.data : '[binary data]';
        setLines((prev) => [
          ...prev,
          { id: lineCounter.current++, kind: 'stdout', text: msg },
        ]);
      };
      socket.onerror = () => {
        setWsStatus('disconnected');
        setLines((prev) => [
          ...prev,
          {
            id: lineCounter.current++,
            kind: 'stderr',
            text: `Could not reach ${wsEndpoint}. Ensure your local WebSocket PTY daemon is running on your computer.`,
          },
        ]);
      };
      socket.onclose = () => {
        setWsStatus('disconnected');
      };
    } catch {
      setWsStatus('disconnected');
    }
  };

  useEffect(() => {
    try {
      localStorage.setItem(SHELL_STORAGE_KEY, JSON.stringify(shellState));
      window.dispatchEvent(new CustomEvent('proschool-storage-update'));
    } catch {
      // ignore storage failure
    }
  }, [shellState]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [lines, isOpen]);

  const runCommand = (rawCommand: string) => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;

    if (shellMode === 'local-ws') {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        setLines((prev) => [
          ...prev,
          { id: lineCounter.current++, kind: 'prompt', text: `local-ws$ ${trimmed}` },
        ]);
        wsRef.current.send(trimmed + '\n');
        setInput('');
      } else {
        setLines((prev) => [
          ...prev,
          {
            id: lineCounter.current++,
            kind: 'stderr',
            text: 'Localhost WS bridge is not connected. Connect above or switch back to Browser VFS Simulator.',
          },
        ]);
      }
      return;
    }

    const promptHeader = `engineer@aweshell:${formatCwdPrompt(shellState.cwd)}$ ${trimmed}`;
    const result = executeShellCommand(shellState, trimmed);
    setShellState(result.nextState);
    setHistoryIdx(-1);

    if (result.clearScreen) {
      setLines([]);
    } else {
      const appended: TerminalLine[] = [
        { id: lineCounter.current++, kind: 'prompt', text: promptHeader },
        ...result.stdout.map((text) => ({
          id: lineCounter.current++,
          kind: 'stdout' as const,
          text,
        })),
        ...result.stderr.map((text) => ({
          id: lineCounter.current++,
          kind: 'stderr' as const,
          text,
        })),
      ];
      setLines((prev) => [...prev, ...appended].slice(-250));
    }

    if (result.siteActions && result.siteActions.length > 0 && onSiteActions) {
      onSiteActions(result.siteActions);
    } else if (result.navigateSection) {
      onNavigateSection(result.navigateSection as PlatformSection);
    }
    setInput('');
  };

  useEffect(() => {
    if (isOpen && pendingCommand && pendingCommand.trim()) {
      runCommand(pendingCommand);
      onConsumePendingCommand?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, pendingCommand]);

  const autocompleteMatches = useMemo(() => {
    const trimmed = input.trimStart();
    if (!trimmed || trimmed.includes(' ')) return [];
    return KNOWN_COMMANDS.filter((c) => c.startsWith(trimmed)).slice(0, 7);
  }, [input]);

  if (!isOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      runCommand(input);
    } else if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const hist = shellState.history;
      if (hist.length === 0) return;
      const nextIdx = historyIdx < 0 ? hist.length - 1 : Math.max(0, historyIdx - 1);
      setHistoryIdx(nextIdx);
      setInput(hist[nextIdx] ?? '');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      const hist = shellState.history;
      if (historyIdx < 0) return;
      if (historyIdx >= hist.length - 1) {
        setHistoryIdx(-1);
        setInput('');
      } else {
        const nextIdx = historyIdx + 1;
        setHistoryIdx(nextIdx);
        setInput(hist[nextIdx] ?? '');
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const parts = input.split(/\s+/);
      if (parts.length <= 1) {
        const prefix = parts[0] ?? '';
        const match = KNOWN_COMMANDS.find((c) => c.startsWith(prefix));
        if (match) setInput(`${match} `);
      }
    }
  };

  const handleResetVfs = () => {
    const fresh = createInitialShellState();
    setShellState(fresh);
    setLines([
      {
        id: lineCounter.current++,
        kind: 'info',
        text: 'AweShell POSIX Virtual Filesystem reset to clean /home/engineer state.',
      },
    ]);
  };

  const handleExportLog = () => {
    const content = lines.map((l) => l.text).join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aweshell-session-${Date.now()}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const containerDockClass =
    activeDock === 'floating'
      ? 'right-4 bottom-4 left-4 sm:left-auto sm:w-[760px] h-[440px] rounded-xl border border-slate-700'
      : activeDock === 'tall'
        ? 'inset-x-0 bottom-0 h-[66vh] border-t border-slate-700'
        : 'inset-x-0 bottom-0 h-[360px] border-t border-slate-700';

  return (
    <div
      role="region"
      aria-label="AweShell v4.0 Persistent POSIX and Site Terminal"
      className={`fixed z-50 flex flex-col bg-slate-950 text-slate-100 shadow-2xl ${containerDockClass}`}
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <TerminalIcon className="h-4 w-4 text-emerald-400" />
          <span className="font-mono text-xs font-semibold text-white">
            AweShell v4.3 · {shellMode === 'vfs' ? 'Browser VFS Simulator' : 'External Localhost WS Bridge'}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-slate-400">
            {formatCwdPrompt(shellState.cwd)} · {shellState.commandsRun} cmds
          </span>
          <div className="inline-flex overflow-hidden rounded border border-slate-700 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setShellMode('vfs')}
              className={`px-2 py-0.5 ${shellMode === 'vfs' ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              VFS Sim (Tier 4)
            </button>
            <button
              type="button"
              onClick={() => setShellMode('local-ws')}
              className={`px-2 py-0.5 ${shellMode === 'local-ws' ? 'bg-amber-600 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
            >
              Localhost WS (Tier 3)
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportLog}
            title="Export AweShell log"
            className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[11px] text-slate-300 hover:bg-slate-800"
          >
            <Download className="h-3 w-3" />
            <span className="hidden sm:inline">Log</span>
          </button>
          <button
            type="button"
            onClick={handleResetVfs}
            title="Reset Virtual Filesystem"
            className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[11px] text-slate-300 hover:bg-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">Reset VFS</span>
          </button>
          <button
            type="button"
            onClick={() => setDock(activeDock === 'floating' ? 'bottom' : 'floating')}
            aria-label="Toggle floating window"
            title="Floating window"
            className={`rounded border p-1 ${
              activeDock === 'floating'
                ? 'border-emerald-500 bg-emerald-600/20 text-emerald-300'
                : 'border-slate-700 text-slate-300 hover:bg-slate-800'
            }`}
          >
            <PictureInPicture2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setDock(activeDock === 'tall' ? 'bottom' : 'tall')}
            aria-label={activeDock === 'tall' ? 'Collapse terminal' : 'Expand terminal'}
            title={activeDock === 'tall' ? 'Standard dock' : 'Tall split'}
            className="rounded border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
          >
            {activeDock === 'tall' ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AweShell"
            className="rounded border border-slate-700 p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {shellMode === 'local-ws' && (
        <div className="flex flex-wrap items-center gap-2 border-b border-amber-800/60 bg-amber-950/30 px-4 py-2 text-[11px] text-amber-200">
          <span>Real OS Bridge ({wsStatus}):</span>
          <input
            type="text"
            aria-label="Localhost WebSocket Bridge URL"
            value={wsEndpoint}
            onChange={(e) => setWsEndpoint(e.target.value)}
            className="w-48 rounded border border-amber-700 bg-slate-950 px-2 py-0.5 font-mono text-xs text-white"
          />
          <label className="inline-flex cursor-pointer items-center gap-1">
            <input
              type="checkbox"
              checked={wsConsent}
              onChange={(e) => setWsConsent(e.target.checked)}
              className="accent-amber-500"
            />
            <span>Authorize external local daemon</span>
          </label>
          <button
            type="button"
            onClick={connectLocalWsBridge}
            className="rounded bg-amber-600 px-2.5 py-0.5 font-semibold text-white hover:bg-amber-500"
          >
            {wsStatus === 'connected' ? 'Reconnect WS' : 'Connect Local WS'}
          </button>
        </div>
      )}

      {/* Categorized Quick Macro Strips */}
      <div className="flex flex-col gap-1 border-b border-slate-800 bg-slate-950 px-4 py-1.5">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <span className="font-mono text-[10px] font-semibold uppercase text-slate-500 shrink-0">
            POSIX:
          </span>
          {POSIX_MACROS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => runCommand(cmd)}
              className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-emerald-300 hover:border-emerald-500 whitespace-nowrap shrink-0"
            >
              {cmd}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <span className="font-mono text-[10px] font-semibold uppercase text-sky-400 shrink-0">
            SITE/AI:
          </span>
          {SITE_MACROS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => runCommand(cmd)}
              className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-sky-300 hover:border-sky-400 whitespace-nowrap shrink-0"
            >
              {cmd}
            </button>
          ))}
        </div>
      </div>

      {/* Output Buffer */}
      <div
        ref={scrollRef}
        onClick={() => inputRef.current?.focus()}
        className="flex-1 overflow-y-auto px-4 py-3 font-mono text-xs leading-relaxed"
      >
        {lines.map((line) => (
          <div
            key={line.id}
            className={`whitespace-pre-wrap break-all ${
              line.kind === 'prompt'
                ? 'mt-1.5 font-semibold text-emerald-400'
                : line.kind === 'stderr'
                  ? 'text-rose-400'
                  : line.kind === 'info'
                    ? 'text-sky-300'
                    : 'text-slate-200'
            }`}
          >
            {line.text}
          </div>
        ))}

        {/* Autocomplete Hint */}
        {autocompleteMatches.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-400">
            <span>Tab:</span>
            {autocompleteMatches.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setInput(`${m} `);
                  inputRef.current?.focus();
                }}
                className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-emerald-300 hover:border-emerald-500"
              >
                {m}
              </button>
            ))}
          </div>
        )}

        {/* Active Prompt Input */}
        <div className="mt-2 flex items-center gap-2 font-mono text-xs">
          <span className="font-semibold text-emerald-400 shrink-0">
            engineer@aweshell:{formatCwdPrompt(shellState.cwd)}$
          </span>
          <input
            ref={inputRef}
            type="text"
            aria-label="AweShell command input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="type POSIX, Git, jq/sed/awk, or MCP command (e.g. git status, mcp tools, open mcp, help)..."
            spellCheck={false}
            autoComplete="off"
            className="w-full bg-transparent text-white placeholder:text-slate-600 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
