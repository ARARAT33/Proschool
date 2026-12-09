import {
  Activity,
  Binary,
  Check,
  Cloud,
  Code2,
  Copy,
  Cpu,
  GitBranch,
  Layers,
  Network,
  Play,
  Radio,
  RotateCcw,
  ShieldCheck,
  StepForward,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { CloudNetSimulator } from './CloudNetSimulator';
import {
  createInitialCellKernel,
  sendKernelCellIpc,
  spawnKernelCell,
  stepCellKernelScheduler,
} from '../utils/cellKernelEngine';
import {
  analyzeBitTimingProtocol,
  buildMerkleTree,
  compileExprToWasmBytes,
  createInitialClusterState,
  getMerkleProof,
  performClusterLocalWrite,
  syncClusterReplicas,
  verifyMerkleProof,
  type HardwareProtocol,
} from '../utils/frontierLabEngine';
import {
  assembleCpuProgram,
  compileAndTraceRegex,
  computeComplexityMetrics,
  createInitialCpuState,
  stepCpu,
  transpileMiniProgram,
} from '../utils/innovationLabEngine';

export type LabTab =
  | 'cloud'
  | 'cellkernel'
  | 'cpu'
  | 'wasm'
  | 'merkle'
  | 'crdt'
  | 'timing'
  | 'morph'
  | 'bigo'
  | 'regex';

interface InnovationLabProps {
  onOpenInPlayground: (code: string, langId: string) => void;
  initialTab?: LabTab;
}

const CPU_PRESETS = [
  {
    id: 'sum-loop',
    label: '1..N Sum (Loop)',
    code: `; PRO-8 Assembly: Sum from 1 to 5\nMOV A, 0\nMOV B, 5\nLOOP:\nADD A, B\nSTORE A, 0\nDEC B\nJNZ LOOP\nOUT A\nHLT`,
  },
  {
    id: 'fibonacci',
    label: 'Fibonacci (8 steps)',
    code: `; PRO-8 Assembly: Fibonacci\nMOV A, 1\nMOV B, 1\nMOV C, 6\nFIB:\nMOV D, B\nADD B, A\nMOV A, D\nOUT B\nDEC C\nJNZ FIB\nHLT`,
  },
  {
    id: 'ram-matrix',
    label: 'RAM Store & Load',
    code: `; RAM 64-byte Memory Demo\nMOV A, 42\nSTORE A, 4\nMUL A, 2\nSTORE A, 5\nLOAD D, 4\nOUT D\nOUT A\nHLT`,
  },
];

const DEFAULT_MORPH_SOURCE = `let level = 10
for step in range(1, 5):
  print(step)
if level >= 8:
  print("PROSCHOOL Ready")`;

export function InnovationLab({ onOpenInPlayground, initialTab = 'cloud' }: InnovationLabProps) {
  const [labTab, setLabTab] = useState<LabTab>(initialTab);

  useEffect(() => {
    setLabTab(initialTab);
  }, [initialTab]);

  // 1. CPU State
  const [asmCode, setAsmCode] = useState(CPU_PRESETS[0].code);
  const [cpuState, setCpuState] = useState(createInitialCpuState);
  const [autoClock, setAutoClock] = useState(false);

  const assembled = useMemo(() => assembleCpuProgram(asmCode), [asmCode]);

  useEffect(() => {
    if (!autoClock || cpuState.halted) {
      if (cpuState.halted && autoClock) setAutoClock(false);
      return;
    }
    const id = setInterval(() => {
      setCpuState((prev) => stepCpu(prev, assembled));
    }, 140);
    return () => clearInterval(id);
  }, [autoClock, cpuState.halted, assembled]);

  const handleResetCpu = (nextCode?: string) => {
    setAutoClock(false);
    if (nextCode !== undefined) setAsmCode(nextCode);
    setCpuState(createInitialCpuState());
  };

  const handleRunToHalt = () => {
    setAutoClock(false);
    setCpuState((prev) => {
      let current = prev;
      let guard = 0;
      while (!current.halted && guard < 256) {
        current = stepCpu(current, assembled);
        guard++;
      }
      return current;
    });
  };

  // 2. AST Universal Code Morph State
  const [morphInput, setMorphInput] = useState(DEFAULT_MORPH_SOURCE);
  const [copiedMorphKey, setCopiedMorphKey] = useState<string | null>(null);
  const morphResult = useMemo(() => transpileMiniProgram(morphInput), [morphInput]);

  // 3. Big-O Simulator State
  const [arraySizeN, setArraySizeN] = useState(1000);
  const bigOMetrics = useMemo(() => computeComplexityMetrics(arraySizeN), [arraySizeN]);

  // 4. Regex State Machine
  const [regexPattern, setRegexPattern] = useState('^([a-z]+)_([0-9]{2,4})$');
  const [regexSample, setRegexSample] = useState('proschool_2026');
  const regexReport = useMemo(
    () => compileAndTraceRegex(regexPattern, regexSample),
    [regexPattern, regexSample]
  );

  // 5. Frontier Lab 1: Live WASM Compiler & VM
  const [wasmExpr, setWasmExpr] = useState('(a + b) * 3 - 5');
  const [wasmArgA, setWasmArgA] = useState(4);
  const [wasmArgB, setWasmArgB] = useState(6);
  const [wasmVmOutput, setWasmVmOutput] = useState<string>('');
  const wasmCompiled = useMemo(() => compileExprToWasmBytes(wasmExpr), [wasmExpr]);

  useEffect(() => {
    if (!wasmCompiled.success) {
      setWasmVmOutput('');
      return;
    }
    let cancelled = false;
    WebAssembly.instantiate(wasmCompiled.bytes.slice().buffer)
      .then((res) => {
        if (cancelled) return;
        const fn = res.instance.exports.compute as (a: number, b: number) => number;
        const val = fn(wasmArgA, wasmArgB);
        setWasmVmOutput(`compute(${wasmArgA}, ${wasmArgB}) = ${val}`);
      })
      .catch((err) => {
        if (!cancelled) {
          setWasmVmOutput(`VM error: ${err instanceof Error ? err.message : String(err)}`);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [wasmCompiled, wasmArgA, wasmArgB]);

  // 6. Frontier Lab 2: Merkle SHA-256 Proof Tree
  const [merkleInput, setMerkleInput] = useState('block-0:genesis\nblock-1:tx_alice_20\nblock-2:tx_bob_45\nblock-3:commit_99');
  const [merkleTargetIdx, setMerkleTargetIdx] = useState(2);
  const [merkleClaimText, setMerkleClaimText] = useState('block-2:tx_bob_45');
  const merkleChunks = useMemo(
    () =>
      merkleInput
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean),
    [merkleInput]
  );
  const merkleTree = useMemo(() => buildMerkleTree(merkleChunks), [merkleChunks]);
  const merkleProof = useMemo(() => getMerkleProof(merkleChunks, merkleTargetIdx), [merkleChunks, merkleTargetIdx]);
  const merkleVerification = useMemo(
    () => verifyMerkleProof(merkleClaimText, merkleProof, merkleTree.root),
    [merkleClaimText, merkleProof, merkleTree.root]
  );

  // 7. Frontier Lab 3: CRDT Vector Clocks
  const [cluster, setCluster] = useState(createInitialClusterState);
  const [lastSyncNote, setLastSyncNote] = useState('No sync performed yet. Perform offline writes on Node-A and Node-B, then merge.');
  const [crdtDraftA, setCrdtDraftA] = useState('Distributed Spec v2');
  const [crdtDraftB, setCrdtDraftB] = useState('Conflict Patch Beta');

  // 8. Frontier Lab 4: Hardware Bit-Timing Logic Analyzer
  const [hwProtocol, setHwProtocol] = useState<HardwareProtocol>('UART');
  const [hwPayload, setHwPayload] = useState('PRO');
  const timingReport = useMemo(
    () => analyzeBitTimingProtocol(hwProtocol, hwPayload),
    [hwProtocol, hwPayload]
  );

  // 9. CellKernel Microkernel OS Simulator state
  const [kernel, setKernel] = useState(createInitialCellKernel);
  const [newCellName, setNewCellName] = useState('cell-ai-worker');
  const [newCellRing, setNewCellRing] = useState<0 | 1 | 3>(1);
  const [ipcFrom, setIpcFrom] = useState(2);
  const [ipcTo, setIpcTo] = useState(1);
  const [ipcOpcode, setIpcOpcode] = useState('FLUSH_CACHE');
  const [ipcMsgError, setIpcMsgError] = useState<string | null>(null);

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
          PROSCHOOL Architecture &amp; Frontier Systems Lab
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Cloud &amp; Kubernetes, AWE OS CellKernel microkernel IPC simulator, PRO-8 CPU, WASM VM, Merkle proofs, CRDT clocks, logic waveforms, and DFA automata.
        </p>
      </div>

      {/* 10 Architecture & Cloud Simulation Tabs */}
      <div className="mb-6 flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
        {[
          { id: 'cloud' as const, label: 'Cloud & K8s', Icon: Cloud },
          { id: 'cellkernel' as const, label: 'CellKernel OS', Icon: Cpu },
          { id: 'cpu' as const, label: 'PRO-8 CPU', Icon: Cpu },
          { id: 'wasm' as const, label: 'WASM VM', Icon: Layers },
          { id: 'merkle' as const, label: 'Merkle Proof', Icon: ShieldCheck },
          { id: 'crdt' as const, label: 'CRDT Clocks', Icon: Network },
          { id: 'timing' as const, label: 'Logic Analyzer', Icon: Radio },
          { id: 'morph' as const, label: 'AST Morph', Icon: Code2 },
          { id: 'bigo' as const, label: 'Big-O', Icon: Activity },
          { id: 'regex' as const, label: 'Regex DFA', Icon: GitBranch },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setLabTab(id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
              labTab === id
                ? 'bg-emerald-600 text-white'
                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 0: Cloud, Kubernetes & Network Packet Flow Simulator */}
      {labTab === 'cloud' && <CloudNetSimulator />}

      {/* TAB 0.5: AWE OS CellKernel Microkernel & Capability IPC Simulator */}
      {labTab === 'cellkernel' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  CellKernel Ring-Isolated Cells &amp; Priority Scheduler
                </h2>
                <p className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  Kernel Tick: {kernel.tick} · Active CID: {kernel.activeCid ?? 'IDLE'} · Cells: {kernel.cells.length}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="cellkernel-step-btn"
                  onClick={() => setKernel((prev) => stepCellKernelScheduler(prev))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <StepForward className="h-3.5 w-3.5" />
                  <span>Step Kernel Tick</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setKernel(createInitialCellKernel());
                    setIpcMsgError(null);
                  }}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  Reset Kernel
                </button>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {kernel.cells.map((cell) => (
                <div
                  key={cell.cid}
                  className={`min-w-0 rounded-xl border p-3.5 text-xs ${
                    cell.state === 'RUNNING'
                      ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                      : 'border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-mono font-bold text-slate-900 dark:text-white">
                      CID={cell.cid} · {cell.name}
                    </span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      {cell.state}
                    </span>
                  </div>
                  <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    Ring {cell.ring} · Priority {cell.priority} · {cell.memoryKb} KB · {cell.cpuTicks} ticks
                  </div>
                  <div className="mt-2 truncate font-mono text-[10px] text-slate-600 dark:text-slate-300">
                    Caps: {cell.capabilities.join(', ') || 'NONE'}
                  </div>
                  <div className="mt-1 font-mono text-[10px] text-sky-700 dark:text-sky-400">
                    Mailbox Queue: {cell.mailbox.length} msg(s)
                  </div>
                </div>
              ))}
            </div>

            {/* Spawn & IPC Syscalls */}
            <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 dark:border-slate-800">
              <div className="min-w-0 space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Spawn New Kernel Cell</div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={newCellName}
                    onChange={(e) => setNewCellName(e.target.value)}
                    aria-label="New cell name"
                    className="min-w-[120px] flex-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <select
                    aria-label="Protection ring"
                    value={newCellRing}
                    onChange={(e) => setNewCellRing(Number(e.target.value) as 0 | 1 | 3)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value={0}>Ring 0</option>
                    <option value={1}>Ring 1</option>
                    <option value={3}>Ring 3</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setKernel((prev) =>
                        spawnKernelCell(prev, newCellName, newCellRing, 2048, ['CAP_IPC_SEND'])
                      )
                    }
                    className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600"
                  >
                    Spawn
                  </button>
                </div>
              </div>

              <div className="min-w-0 space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Dispatch Capability IPC</div>
                <div className="flex flex-wrap gap-1.5">
                  <select
                    aria-label="Source cell ID"
                    value={ipcFrom}
                    onChange={(e) => setIpcFrom(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {kernel.cells.map((c) => (
                      <option key={c.cid} value={c.cid}>
                        From #{c.cid}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Target cell ID"
                    value={ipcTo}
                    onChange={(e) => setIpcTo(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    {kernel.cells.map((c) => (
                      <option key={c.cid} value={c.cid}>
                        To #{c.cid}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={ipcOpcode}
                    onChange={(e) => setIpcOpcode(e.target.value)}
                    aria-label="IPC Opcode"
                    className="w-28 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const res = sendKernelCellIpc(kernel, ipcFrom, ipcTo, ipcOpcode, '{"sync":true}');
                      setKernel(res.snapshot);
                      setIpcMsgError(res.ok ? null : (res.error ?? 'IPC Error'));
                    }}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Send IPC
                  </button>
                </div>
                {ipcMsgError && <div className="text-[11px] font-medium text-rose-600">{ipcMsgError}</div>}
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-3 rounded-xl border border-slate-200 bg-slate-950 p-4 sm:p-5 text-emerald-300 lg:col-span-5 dark:border-slate-800">
            <h3 className="font-mono text-xs font-bold text-slate-300">
              CellKernel Ring-0 Syscall &amp; Scheduler Ring Buffer
            </h3>
            <div className="max-h-96 space-y-1.5 overflow-y-auto font-mono text-[11px] leading-relaxed">
              {kernel.syscallLog.map((line, i) => (
                <div key={i} className="break-words border-b border-slate-900 pb-1">
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: PRO-8 8-bit CPU Emulator */}
      {labTab === 'cpu' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Assembly Editor (PRO-8 ISA)
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {CPU_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleResetCpu(p.code)}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              aria-label="Assembly code editor"
              rows={11}
              value={asmCode}
              onChange={(e) => handleResetCpu(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border border-slate-300 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-emerald-300 focus:border-emerald-500 focus:outline-none dark:border-slate-700"
            />

            {assembled.errors.length > 0 && (
              <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                {assembled.errors.join('\n')}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setCpuState((prev) => stepCpu(prev, assembled))}
                disabled={cpuState.halted}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-40"
              >
                <StepForward className="h-3.5 w-3.5" />
                <span>Step (Clock Tick)</span>
              </button>
              <button
                type="button"
                onClick={() => setAutoClock((v) => !v)}
                disabled={cpuState.halted}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <Play className="h-3.5 w-3.5 text-emerald-600" />
                <span>{autoClock ? 'Pause Clock' : 'Auto Run'}</span>
              </button>
              <button
                type="button"
                onClick={handleRunToHalt}
                disabled={cpuState.halted}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-40 dark:bg-emerald-950/50 dark:text-emerald-300"
              >
                <span>Run to HLT</span>
              </button>
              <button
                type="button"
                onClick={() => handleResetCpu()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {/* Right: Live Registers, Control Unit, RAM Matrix & TTY */}
          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  <Binary className="h-4 w-4 text-emerald-600" />
                  CPU Registers &amp; Status Flags
                </span>
                <span className="font-mono text-xs text-slate-500 dark:text-slate-400">
                  Stage: <strong className="text-emerald-700 dark:text-emerald-400">{cpuState.stage}</strong> · Cycle #{cpuState.cycle} · [{cpuState.activeInstruction}]
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-7">
                {[
                  ['Reg A', cpuState.A],
                  ['Reg B', cpuState.B],
                  ['Reg C', cpuState.C],
                  ['Reg D', cpuState.D],
                  ['PC', cpuState.PC],
                  ['ZERO', cpuState.ZERO ? 1 : 0],
                  ['CARRY', cpuState.CARRY ? 1 : 0],
                ].map(([label, val]) => (
                  <div
                    key={String(label)}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-center font-mono dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="text-[10px] font-semibold text-slate-500">{label}</div>
                    <div className="mt-0.5 text-base font-bold tabular-nums text-slate-900 dark:text-emerald-300">
                      {val}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 64-Byte Live RAM Matrix */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-xs font-semibold text-slate-700 dark:text-slate-300">
                64-Byte Memory Matrix (Hex RAM)
              </h3>
              <div className="grid grid-cols-8 gap-1.5 font-mono text-[11px] sm:grid-cols-16">
                {cpuState.ram.map((byteVal, idx) => {
                  const isActive = cpuState.lastMemAddr === idx;
                  return (
                    <div
                      key={idx}
                      title={`0x${idx.toString(16).padStart(2, '0')} = ${byteVal}`}
                      className={`rounded border py-1 text-center tabular-nums transition-colors ${
                        isActive
                          ? 'border-emerald-500 bg-emerald-600 font-bold text-white'
                          : byteVal > 0
                            ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'border-slate-200 bg-slate-50 text-slate-400 dark:border-slate-800 dark:bg-slate-950'
                      }`}
                    >
                      {byteVal.toString(16).toUpperCase().padStart(2, '0')}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Serial TTY Console */}
            <div className="rounded-xl border border-slate-200 bg-slate-950 p-4 font-mono text-xs text-emerald-300 dark:border-slate-800">
              <div className="mb-1.5 text-[11px] text-slate-400">Serial TTY Output (OUT instructions)</div>
              {cpuState.stdout.length === 0 ? (
                <div className="text-slate-500">Click Step or Auto Run to inspect serial register output...</div>
              ) : (
                cpuState.stdout.map((line, i) => <div key={i}>&gt; {line}</div>)
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Universal AST 6-Language Transpiler */}
      {labTab === 'morph' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Source Algorithm (Python / JS / Go style)
            </h2>
            <textarea
              aria-label="AST source input editor"
              rows={8}
              value={morphInput}
              onChange={(e) => setMorphInput(e.target.value)}
              spellCheck={false}
              className="w-full rounded-lg border border-slate-300 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-emerald-300 focus:border-emerald-500 focus:outline-none dark:border-slate-700"
            />
            <div>
              <h3 className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Parsed AST Nodes ({morphResult.ast.length})
              </h3>
              <div className="space-y-1.5">
                {morphResult.ast.map((node, idx) => (
                  <div
                    key={idx}
                    className="overflow-x-auto break-all rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[11px] leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">{node.kind}</span>{' '}
                    · <span className="text-slate-600 dark:text-slate-300">{JSON.stringify(node)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            {[
              { key: 'python', title: 'Python 3', code: morphResult.python },
              { key: 'typescript', title: 'TypeScript', code: morphResult.typescript },
              { key: 'rust', title: 'Rust', code: morphResult.rust },
              { key: 'go', title: 'Go (Golang)', code: morphResult.go },
              { key: 'cpp', title: 'C++20', code: morphResult.cpp },
              { key: 'java', title: 'Java 21', code: morphResult.java },
            ].map((target) => (
              <div
                key={target.key}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-display text-xs font-bold text-slate-900 dark:text-white">
                      {target.title}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(target.code);
                          setCopiedMorphKey(target.key);
                          setTimeout(() => setCopiedMorphKey(null), 1200);
                        }}
                        className="rounded border border-slate-200 px-2 py-1 text-[10px] font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                      >
                        {copiedMorphKey === target.key ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenInPlayground(target.code, target.key)}
                        className="rounded bg-emerald-600 px-2 py-1 text-[10px] font-semibold text-white hover:bg-emerald-500"
                      >
                        Playground
                      </button>
                    </div>
                  </div>
                  <pre className="max-h-36 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
                    {target.code}
                  </pre>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Big-O Algorithmic Complexity & Speed Race */}
      {labTab === 'bigo' && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Input Scale (N) vs. Asymptotic Operation Count
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Drag N to observe why O(log n) scales effortlessly while O(n²) saturates compute budgets.
              </p>
            </div>
            <label className="flex items-center gap-3 text-xs font-semibold text-slate-800 dark:text-white">
              <span>N = {arraySizeN.toLocaleString('en-US')}</span>
              <input
                type="range"
                min={10}
                max={20000}
                step={10}
                value={arraySizeN}
                onChange={(e) => setArraySizeN(Number(e.target.value))}
                className="w-48 accent-emerald-600"
              />
            </label>
          </div>

          <div className="space-y-4">
            {bigOMetrics.map((m) => (
              <div key={m.id} className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {m.name} · <span className="font-mono text-emerald-700 dark:text-emerald-400">{m.notation}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    {m.operations.toLocaleString('en-US')} ops · ~{m.estimatedTimeLabel}
                  </span>
                </div>
                <div className="h-3.5 w-full overflow-hidden rounded bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full transition-all duration-200 ${
                      m.id === 'o1' || m.id === 'ologn'
                        ? 'bg-emerald-600'
                        : m.id === 'on' || m.id === 'onlogn'
                          ? 'bg-sky-600'
                          : 'bg-rose-600'
                    }`}
                    style={{ width: `${m.relativeBarPercent}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: Regex Finite Automaton SVG State Graph */}
      {labTab === 'regex' && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Regular Expression Pattern
              <input
                type="text"
                value={regexPattern}
                onChange={(e) => setRegexPattern(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300 dark:border-slate-700"
              />
            </label>
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Test Input String
              <input
                type="text"
                value={regexSample}
                onChange={(e) => setRegexSample(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
          </div>

          {/* Horizontal Vector Finite Automaton Transition Diagram */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
            <div className="flex min-w-max items-center gap-3">
              {regexReport.states.map((st, idx) => (
                <div key={st.id} className="flex items-center gap-3">
                  <div
                    className={`rounded-lg border px-3.5 py-2.5 text-center font-mono text-xs ${
                      st.isAccepting
                        ? 'border-emerald-600 bg-emerald-600 font-bold text-white'
                        : 'border-slate-300 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white'
                    }`}
                  >
                    <div className="text-[10px] opacity-75">{st.label}</div>
                    <div className="font-bold">{st.token}</div>
                    <div className="text-[10px] text-emerald-600 dark:text-emerald-400">
                      {st.isAccepting ? 'MATCH OK' : `×${st.quantifier}`}
                    </div>
                  </div>
                  {idx < regexReport.states.length - 1 && (
                    <span className="font-mono text-sm font-bold text-slate-400">→</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {regexReport.error ? (
            <div className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
              {regexReport.error}
            </div>
          ) : (
            <div className="rounded-lg bg-slate-950 p-4 font-mono text-xs text-emerald-300">
              <div>
                Match Status:{' '}
                <strong>{regexReport.matched ? 'MATCH FOUND' : 'NO MATCH'}</strong>
              </div>
              {regexReport.matched && (
                <>
                  <div>Matched Slice: &quot;{regexReport.matchedSlice}&quot; (index {regexReport.matchedIndex})</div>
                  <div>Capture Groups: {JSON.stringify(regexReport.groups)}</div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Live WebAssembly Binary Compiler & VM */}
      {labTab === 'wasm' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Arithmetic Expression to .wasm Binary Compiler
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Compiles an expression over 32-bit signed integers <code className="font-mono">a</code> and <code className="font-mono">b</code> directly into WebAssembly MVP binary bytes with LEB128 encoding, then executes it natively in Chromium&apos;s WASM VM.
            </p>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Expression f(a, b)
              <input
                type="text"
                value={wasmExpr}
                onChange={(e) => setWasmExpr(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-950 px-3 py-2 font-mono text-xs text-emerald-300 dark:border-slate-700"
              />
            </label>
            <div className="flex flex-wrap gap-1.5">
              {['(a + b) * 3 - 5', 'a * a + b * b', '(a * 10) % b + 7'].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setWasmExpr(preset)}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-[11px] text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Param a (i32)
                <input
                  type="number"
                  value={wasmArgA}
                  onChange={(e) => setWasmArgA(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Param b (i32)
                <input
                  type="number"
                  value={wasmArgB}
                  onChange={(e) => setWasmArgB(Number(e.target.value) || 0)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
            </div>
            <div className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs">
              <div className="text-slate-400">Live WebAssembly.instantiate() VM Execution</div>
              {wasmCompiled.success ? (
                <div className="mt-1 text-sm font-bold tabular-nums text-emerald-300">
                  {wasmVmOutput || 'Executing...'}
                </div>
              ) : (
                <div className="mt-1 text-rose-400">{wasmCompiled.error}</div>
              )}
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Emitted .wasm Binary ({wasmCompiled.bytes.length} bytes · {wasmCompiled.opcodesCount} opcodes)
              </h3>
            </div>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {wasmCompiled.sections.map((sec) => (
                <div key={sec.id} className="p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                    <span>{sec.name}</span>
                    <span className="text-[11px] font-normal text-slate-500">{sec.detail}</span>
                  </div>
                  <div className="mt-1 break-all font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                    {sec.hexBytes}
                  </div>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-300">
                WAT Stack Disassembly
              </div>
              <pre className="max-h-44 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                {wasmCompiled.watDisassembly.join('\n')}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: Cryptographic Merkle SHA-256 Proof Tree */}
      {labTab === 'merkle' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              FIPS 180-4 SHA-256 Merkle Tree Builder
            </h2>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Ledger Data Blocks (1 block per line)
              <textarea
                rows={5}
                value={merkleInput}
                onChange={(e) => setMerkleInput(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-emerald-300 dark:border-slate-700"
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Verify Leaf Index
                <select
                  value={merkleTargetIdx}
                  onChange={(e) => {
                    const idx = Number(e.target.value);
                    setMerkleTargetIdx(idx);
                    setMerkleClaimText(merkleChunks[idx] ?? '');
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {merkleChunks.map((c, idx) => (
                    <option key={idx} value={idx}>
                      Leaf #{idx}: {c.slice(0, 18)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Claimed Leaf Payload
                <input
                  type="text"
                  value={merkleClaimText}
                  onChange={(e) => setMerkleClaimText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setMerkleClaimText(`${merkleChunks[merkleTargetIdx] ?? ''}_TAMPERED`)}
                className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-200"
              >
                Simulate Tampered Leaf
              </button>
              <button
                type="button"
                onClick={() => setMerkleClaimText(merkleChunks[merkleTargetIdx] ?? '')}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
              >
                Restore Authentic Leaf
              </button>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="rounded-lg bg-slate-950 p-3.5 font-mono text-xs">
              <div className="text-slate-400">Merkle Root SHA-256</div>
              <div className="mt-0.5 break-all text-emerald-300">{merkleTree.root}</div>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-slate-400">Proof Verification:</span>
                <strong className={merkleVerification.valid ? 'text-emerald-400' : 'text-rose-400'}>
                  {merkleVerification.valid
                    ? 'VALID INCLUSION PROOF (Root Matches)'
                    : 'TAMPER DETECTED (Root Mismatch)'}
                </strong>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Cryptographic Proof Path ({merkleProof.length} sibling hashes)
              </div>
              {merkleVerification.trace.map((line, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
                >
                  {line}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: CRDT Vector Clock & Distributed Merge Lab */}
      {labTab === 'crdt' && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Multi-Replica Vector Clock &amp; Causal Conflict Resolution
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{lastSyncNote}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = syncClusterReplicas(cluster, 'Node-A', 'Node-B');
                  setCluster(res.nextCluster);
                  setLastSyncNote(`Synced Node-A -> Node-B. Causal ordering detected: ${res.relation.toUpperCase()}.`);
                }}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
              >
                Sync Node-A → Node-B
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = syncClusterReplicas(cluster, 'Node-B', 'Node-C');
                  setCluster(res.nextCluster);
                  setLastSyncNote(`Synced Node-B -> Node-C. Causal ordering detected: ${res.relation.toUpperCase()}.`);
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200"
              >
                Sync Node-B → Node-C
              </button>
              <button
                type="button"
                onClick={() => {
                  setCluster(createInitialClusterState());
                  setLastSyncNote('Reset all 3 replicas to initial baseline.');
                }}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300"
              >
                Reset Cluster
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {(['Node-A', 'Node-B', 'Node-C'] as const).map((nodeId) => {
              const node = cluster[nodeId];
              return (
                <div
                  key={nodeId}
                  className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-bold text-slate-900 dark:text-white">{nodeId}</span>
                    <span className="font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                      [{node.clock['Node-A']},{node.clock['Node-B']},{node.clock['Node-C']}]
                    </span>
                  </div>
                  <div className="rounded-lg bg-slate-900 p-2.5 font-mono text-[11px] text-emerald-300">
                    <div>title: &quot;{node.entries.title?.value}&quot;</div>
                    <div className="text-slate-400">
                      Lamport L{node.entries.title?.lamport} by {node.entries.title?.updatedBy}
                    </div>
                  </div>
                  {nodeId !== 'Node-C' && (
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        aria-label={`Write draft value for ${nodeId}`}
                        value={nodeId === 'Node-A' ? crdtDraftA : crdtDraftB}
                        onChange={(e) =>
                          nodeId === 'Node-A' ? setCrdtDraftA(e.target.value) : setCrdtDraftB(e.target.value)
                        }
                        className="min-w-0 flex-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setCluster((prev) =>
                            performClusterLocalWrite(
                              prev,
                              nodeId,
                              'title',
                              nodeId === 'Node-A' ? crdtDraftA : crdtDraftB
                            )
                          )
                        }
                        className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600"
                      >
                        Write
                      </button>
                    </div>
                  )}
                  <ul className="space-y-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    {node.history.map((h, idx) => (
                      <li key={idx} className="truncate">{h}</li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 8: Hardware Bit-Timing Logic Analyzer */}
      {labTab === 'timing' && (
        <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['UART', 'SPI', 'I2C'] as const).map((proto) => (
                <button
                  key={proto}
                  type="button"
                  onClick={() => setHwProtocol(proto)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                    hwProtocol === proto
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  {proto}
                </button>
              ))}
              <span className="ml-2 font-mono text-xs text-slate-500 dark:text-slate-400">
                {timingReport.baudOrFreq}
              </span>
            </div>

            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              ASCII Wire Payload (1-4 chars)
              <input
                type="text"
                maxLength={4}
                value={hwPayload}
                onChange={(e) => setHwPayload(e.target.value)}
                className="ml-2 w-28 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
          </div>

          {/* Crisp SVG Oscilloscope Timing Diagram */}
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-4 dark:border-slate-800">
            <svg
              width={Math.max(640, timingReport.cycles.length * 26 + 80)}
              height={152}
              aria-label="Digital protocol bit timing waveform"
              className="block font-mono text-[10px]"
            >
              <text x={8} y={40} fill="#38bdf8" fontSize="11">
                {hwProtocol === 'UART' ? 'BAUD' : hwProtocol === 'SPI' ? 'SCLK' : 'SCL'}
              </text>
              <text x={8} y={102} fill="#34d399" fontSize="11">
                {hwProtocol === 'UART' ? 'TX' : hwProtocol === 'SPI' ? 'MOSI' : 'SDA'}
              </text>

              {timingReport.cycles.map((c, idx) => {
                const x = 52 + idx * 26;
                const datY = c.data === 1 ? 82 : 112;
                const prevDatY = idx > 0 ? (timingReport.cycles[idx - 1].data === 1 ? 82 : 112) : datY;
                const isClockedBit =
                  hwProtocol !== 'UART' &&
                  (c.phase === 'ADDR' || c.phase === 'DATA' || c.phase === 'ACK');

                return (
                  <g key={c.index}>
                    <line x1={x} y1={14} x2={x} y2={132} stroke="rgba(148,163,184,0.16)" strokeWidth={1} />

                    {hwProtocol === 'UART' ? (
                      <polyline
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={1.75}
                        points={`${x},48 ${x + 4},48 ${x + 4},26 ${x + 12},26 ${x + 12},48 ${x + 26},48`}
                      />
                    ) : isClockedBit ? (
                      <polyline
                        fill="none"
                        stroke="#38bdf8"
                        strokeWidth={2}
                        points={`${x},48 ${x + 5},48 ${x + 5},26 ${x + 19},26 ${x + 19},48 ${x + 26},48`}
                      />
                    ) : (
                      <line
                        x1={x}
                        y1={c.clock === 1 ? 26 : 48}
                        x2={x + 26}
                        y2={c.clock === 1 ? 26 : 48}
                        stroke="#38bdf8"
                        strokeWidth={2}
                      />
                    )}

                    {idx > 0 && prevDatY !== datY && (
                      <line x1={x} y1={prevDatY} x2={x} y2={datY} stroke="#34d399" strokeWidth={2} />
                    )}
                    <line x1={x} y1={datY} x2={x + 26} y2={datY} stroke="#34d399" strokeWidth={2} />
                    <text x={x + 4} y={140} fill={c.phase === 'ACK' ? '#facc15' : '#94a3b8'} fontSize="9">
                      {c.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {timingReport.frames.map((f, i) => (
              <div
                key={i}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="font-bold text-slate-900 dark:text-white">
                  &apos;{f.charLabel}&apos; · {f.hexByte}
                </div>
                <div className="mt-1 text-emerald-700 dark:text-emerald-400">{f.binaryByte}</div>
                <div className="mt-1 text-[10px] text-slate-500 dark:text-slate-400">{f.bitSummary}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
