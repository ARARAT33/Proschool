import { Maximize2, Minimize2, RotateCcw, Terminal as TerminalIcon, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PlatformSection } from '../types/proschool';
import {
  createInitialShellState,
  executeShellCommand,
  type ShellState,
} from '../utils/terminalEngine';

interface TerminalDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateSection: (section: PlatformSection) => void;
}

interface TerminalLine {
  id: number;
  kind: 'prompt' | 'stdout' | 'stderr' | 'info';
  text: string;
}

const SHELL_STORAGE_KEY = 'proschool_shell_state';

const QUICK_COMMANDS = [
  'ls -la',
  'python projects/algo/main.py',
  'node projects/api/server.js',
  'sql projects/api/queries.sql',
  'cat projects/algo/notes.txt | grep Search',
  'curl https://api.proschool.dev/v1/health',
  'open arena',
  'help',
];

const KNOWN_COMMANDS = [
  'ls',
  'cd',
  'pwd',
  'mkdir',
  'touch',
  'cat',
  'head',
  'tail',
  'wc',
  'grep',
  'find',
  'cp',
  'mv',
  'rm',
  'chmod',
  'echo',
  'env',
  'export',
  'whoami',
  'uname',
  'date',
  'history',
  'clear',
  'help',
  'python',
  'node',
  'sql',
  'sha256',
  'base64',
  'git',
  'curl',
  'nslookup',
  'traceroute',
  'open',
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
      text: 'PROSCHOOL Linux POSIX VFS (proschool-sh) — Type `help`, try pipes (`| grep`, `| wc -l`), or run scripts (`python projects/algo/main.py`).',
    },
  ]);
  const [input, setInput] = useState('');
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [expanded, setExpanded] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lineCounter = useRef(2);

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

  if (!isOpen) return null;

  const runCommand = (rawCommand: string) => {
    const trimmed = rawCommand.trim();
    if (!trimmed) return;

    const promptHeader = `engineer@proschool:${formatCwdPrompt(shellState.cwd)}$ ${trimmed}`;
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
      setLines((prev) => [...prev, ...appended].slice(-200));
    }

    if (result.navigateSection) {
      onNavigateSection(result.navigateSection as PlatformSection);
    }
    setInput('');
  };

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
        text: 'POSIX Virtual Filesystem reset to clean /home/engineer state.',
      },
    ]);
  };

  return (
    <div
      role="region"
      aria-label="PROSCHOOL Persistent POSIX Terminal"
      className={`fixed inset-x-0 bottom-0 z-50 flex flex-col border-t border-slate-700 bg-slate-950 text-slate-100 shadow-2xl ${
        expanded ? 'h-[62vh]' : 'h-[340px]'
      }`}
    >
      {/* Terminal Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900 px-4 py-2">
        <div className="flex items-center gap-2.5">
          <TerminalIcon className="h-4 w-4 text-emerald-400" />
          <span className="font-mono text-xs font-semibold text-white">
            proschool-sh · POSIX Virtual Workspace
          </span>
          <span className="font-mono text-[11px] tabular-nums text-slate-400">
            {formatCwdPrompt(shellState.cwd)} · {shellState.commandsRun} cmds
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetVfs}
            title="Reset Virtual Filesystem"
            className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 font-mono text-[11px] text-slate-300 hover:bg-slate-800"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset VFS</span>
          </button>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            aria-label={expanded ? 'Collapse terminal' : 'Expand terminal'}
            className="rounded border border-slate-700 p-1 text-slate-300 hover:bg-slate-800"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close terminal"
            className="rounded border border-slate-700 p-1 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Command Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 bg-slate-950 px-4 py-1.5">
        <span className="font-mono text-[10px] text-slate-500 shrink-0">Quick:</span>
        {QUICK_COMMANDS.map((cmd) => (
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

      {/* Terminal Output Buffer */}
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

        {/* Active Prompt Input Line */}
        <div className="mt-2 flex items-center gap-2 font-mono text-xs">
          <span className="font-semibold text-emerald-400 shrink-0">
            engineer@proschool:{formatCwdPrompt(shellState.cwd)}$
          </span>
          <input
            ref={inputRef}
            type="text"
            aria-label="POSIX shell command input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="type a command (e.g. ls -la, cat README.md, mkdir -p app && cd app)..."
            spellCheck={false}
            autoComplete="off"
            className="w-full bg-transparent text-white placeholder:text-slate-600 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
}
