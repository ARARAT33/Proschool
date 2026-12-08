import { Pause, Play, RotateCcw, Shuffle, StepForward } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { VisualizerKind } from '../types/proschool';
import { shaHex } from '../utils/toolEngine';
import {
  computeBitAvalanchePercent,
  computeSqlJoinPreview,
  generateSortingTrace,
  SAMPLE_SQL_FRAMEWORKS,
  SAMPLE_SQL_LANGUAGES,
} from '../utils/visualizerEngine';

interface ConceptVisualizerProps {
  kind: VisualizerKind;
  languageName: string;
}

const EVENT_LOOP_STAGES = [
  {
    stack: ['main()', 'fetchData()'],
    webApi: ['Timer(1000ms)'],
    queue: ['onResponse()'],
    note: '1. Synchronous frames push onto the Call Stack while async tasks delegate to Web APIs.',
  },
  {
    stack: ['main()'],
    webApi: [],
    queue: ['onResponse()', 'renderUI()'],
    note: '2. Once Web API work finishes, its callback is enqueued in the Task Callback Queue.',
  },
  {
    stack: ['onResponse()'],
    webApi: [],
    queue: ['renderUI()'],
    note: '3. When the Call Stack empties, the Event Loop dequeues and executes the next callback.',
  },
  {
    stack: ['renderUI()'],
    webApi: [],
    queue: [],
    note: '4. All asynchronous work is resolved and the rendered UI state is synchronized.',
  },
];

const STACK_STEPS = [
  {
    stack: ['x: i32 = 42', 'ptr -> 0x7f1a'],
    heap: ['0x7f1a: "PROSCHOOL" (9 bytes)'],
    note: 'Scalar value x lives on the Stack frame while the dynamic buffer is allocated on the Heap.',
  },
  {
    stack: ['x: i32 = 42', 'ptr -> 0x7f1a', 'len: usize = 9'],
    heap: ['0x7f1a: "PROSCHOOL" (9 bytes)'],
    note: 'Slice length metadata stays in fast register/stack memory for O(1) bounds checks.',
  },
  {
    stack: ['x: i32 = 42', 'moved_ptr -> 0x7f1a'],
    heap: ['0x7f1a: "PROSCHOOL" (Owner: moved_ptr)'],
    note: 'Ownership moves via shallow pointer transfer without deep-cloning the heap allocation.',
  },
  {
    stack: ['(Scope dropped)'],
    heap: ['0x7f1a: Freed cleanly'],
    note: 'Upon scope exit, deterministic RAII cleanup deallocates heap memory with zero leaks.',
  },
];

const INITIAL_ARRAY = [64, 28, 92, 45, 76, 18, 54];

export function ConceptVisualizer({ kind, languageName }: ConceptVisualizerProps) {
  // Interactive Box Model state
  const [paddingPx, setPaddingPx] = useState(20);
  const [gapPx, setGapPx] = useState(12);
  const [flexDir, setFlexDir] = useState<'row' | 'column'>('row');

  // Event loop / Stack state
  const [stepIdx, setStepIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Sorting visualizer state
  const [sortAlgo, setSortAlgo] = useState<'bubble' | 'selection' | 'insertion'>('bubble');
  const [baseArray, setBaseArray] = useState<number[]>(INITIAL_ARRAY);
  const [sortFrameIdx, setSortFrameIdx] = useState(0);

  // SQL Join visualizer state
  const [joinType, setJoinType] = useState<'INNER' | 'LEFT' | 'RIGHT'>('INNER');

  // Crypto avalanche state
  const [cryptoInputA, setCryptoInputA] = useState('PROSCHOOL-2026');
  const [cryptoInputB, setCryptoInputB] = useState('PROSCHOOL-2027');
  const [hashA, setHashA] = useState('');
  const [hashB, setHashB] = useState('');

  const sortTrace = useMemo(
    () => generateSortingTrace(baseArray, sortAlgo),
    [baseArray, sortAlgo]
  );

  useEffect(() => {
    if (kind !== 'crypto-flow') return;
    let cancelled = false;
    Promise.all([shaHex(cryptoInputA, 'SHA-256'), shaHex(cryptoInputB, 'SHA-256')])
      .then(([a, b]) => {
        if (!cancelled) {
          setHashA(a);
          setHashB(b);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [kind, cryptoInputA, cryptoInputB]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      if (kind === 'sorting') {
        setSortFrameIdx((idx) => {
          if (idx >= sortTrace.length - 1) {
            setIsPlaying(false);
            return idx;
          }
          return idx + 1;
        });
      } else {
        setStepIdx((s) => (s + 1) % 4);
      }
    }, 650);
    return () => window.clearInterval(timer);
  }, [isPlaying, kind, sortTrace.length]);

  const resetVisual = () => {
    setIsPlaying(false);
    setStepIdx(0);
    setSortFrameIdx(0);
  };

  if (kind === 'dom-box') {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Interactive Layout &amp; Box Model Simulator ({languageName})
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adjust flexbox direction, padding, and gap tokens to inspect live CSS geometry
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setFlexDir('row')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                flexDir === 'row'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Row (Horizontal)
            </button>
            <button
              type="button"
              onClick={() => setFlexDir('column')}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                flexDir === 'column'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              Column (Vertical)
            </button>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-4">
            <label className="block">
              <div className="mb-1 flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>Container Padding</span>
                <span className="font-mono tabular-nums">{paddingPx}px</span>
              </div>
              <input
                type="range"
                min={8}
                max={40}
                value={paddingPx}
                onChange={(e) => setPaddingPx(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </label>
            <label className="block">
              <div className="mb-1 flex justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                <span>Flex Item Gap</span>
                <span className="font-mono tabular-nums">{gapPx}px</span>
              </div>
              <input
                type="range"
                min={4}
                max={28}
                value={gapPx}
                onChange={(e) => setGapPx(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </label>
            <pre className="rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
              {`display: flex;\nflex-direction: ${flexDir};\npadding: ${paddingPx}px;\ngap: ${gapPx}px;`}
            </pre>
          </div>

          <div className="flex items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
            <div
              className="flex w-full rounded-lg border border-emerald-500/40 bg-emerald-500/10 transition-all duration-150"
              style={{
                flexDirection: flexDir,
                padding: `${paddingPx}px`,
                gap: `${gapPx}px`,
              }}
            >
              {['Item A', 'Item B', 'Item C'].map((label) => (
                <div
                  key={label}
                  className="flex-1 rounded-md bg-slate-900 px-3 py-2 text-center text-xs font-medium text-white dark:bg-emerald-600"
                >
                  {label}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'sql-relational') {
    const joined = computeSqlJoinPreview(joinType);
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              SQL Relational JOIN Visualizer ({languageName})
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select a JOIN strategy to inspect how <code>languages</code> and <code>frameworks</code> rows relate
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(['INNER', 'LEFT', 'RIGHT'] as const).map((jt) => (
              <button
                key={jt}
                type="button"
                onClick={() => setJoinType(jt)}
                className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  joinType === jt
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {jt} JOIN
              </button>
            ))}
          </div>
        </div>

        <div className="mb-3 grid gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Table A · languages (PK: id)
            </div>
            <div className="space-y-1 font-mono text-[11px]">
              {SAMPLE_SQL_LANGUAGES.map((r) => (
                <div
                  key={r.id}
                  className="flex justify-between rounded bg-white px-2.5 py-1 text-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span>id={r.id} · {r.name}</span>
                  <span className="text-slate-500">{r.paradigm}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Table B · frameworks (FK: langId)
            </div>
            <div className="space-y-1 font-mono text-[11px]">
              {SAMPLE_SQL_FRAMEWORKS.map((f) => (
                <div
                  key={f.id}
                  className="flex justify-between rounded bg-white px-2.5 py-1 text-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  <span>langId={f.langId} · {f.framework}</span>
                  <span className="text-slate-500">{f.purpose}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left font-mono text-xs">
            <thead className="bg-slate-100 text-slate-700 dark:bg-slate-950 dark:text-slate-300">
              <tr>
                <th className="px-3 py-2">language.name</th>
                <th className="px-3 py-2">framework.name</th>
                <th className="px-3 py-2">Join Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {joined.map((row, idx) => (
                <tr key={idx}>
                  <td className="px-3 py-2 text-slate-900 dark:text-slate-100">{row.langName}</td>
                  <td className="px-3 py-2 text-emerald-700 dark:text-emerald-400">
                    {row.framework ?? 'NULL'}
                  </td>
                  <td className="px-3 py-2 text-slate-500">
                    {row.matched ? 'Matched Row' : 'Unmatched (NULL Fill)'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (kind === 'crypto-flow') {
    const avalanchePct = computeBitAvalanchePercent(hashA, hashB);
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Cryptographic SHA-256 Avalanche Effect Visualizer ({languageName})
            </h4>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Modify a single character and observe ~50% bit diffusion across the 256-bit digest
            </p>
          </div>
          <div className="font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            Bit Divergence: {avalanchePct}%
          </div>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Input A
              <input
                type="text"
                value={cryptoInputA}
                onChange={(e) => setCryptoInputA(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <div className="mt-2 break-all rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300">
              {hashA || '...'}
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Input B
              <input
                type="text"
                value={cryptoInputB}
                onChange={(e) => setCryptoInputB(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </label>
            <div className="mt-2 break-all rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-sky-300">
              {hashB || '...'}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (kind === 'sorting') {
    const safeIdx = Math.min(sortFrameIdx, Math.max(0, sortTrace.length - 1));
    const currentStep = sortTrace[safeIdx] ?? {
      array: baseArray,
      activeIndices: [0, 1] as [number, number],
      swapped: false,
      comparisons: 0,
      swaps: 0,
    };

    const scrambleArray = () => {
      setIsPlaying(false);
      setSortFrameIdx(0);
      setBaseArray((prev) => [...prev].sort(() => Math.random() - 0.5));
    };

    return (
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              Algorithmic Sorting Visualizer ({languageName})
            </h4>
            <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
              Step {safeIdx + 1}/{sortTrace.length} · Comparisons: {currentStep.comparisons} · Swaps: {currentStep.swaps}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              {(
                [
                  ['bubble', 'Bubble'],
                  ['selection', 'Selection'],
                  ['insertion', 'Insertion'],
                ] as const
              ).map(([algoId, label]) => (
                <button
                  key={algoId}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setSortAlgo(algoId);
                    setSortFrameIdx(0);
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium ${
                    sortAlgo === algoId
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              <span>{isPlaying ? 'Pause' : 'Run'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setSortFrameIdx((idx) => Math.min(sortTrace.length - 1, idx + 1))
              }
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <StepForward className="h-3.5 w-3.5" />
              <span>Step</span>
            </button>
            <button
              type="button"
              aria-label="Shuffle array"
              onClick={scrambleArray}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Shuffle className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset visualizer"
              onClick={resetVisual}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex h-44 items-end gap-2 rounded-lg bg-slate-50 p-4 dark:bg-slate-950">
          {currentStep.array.map((val, idx) => {
            const highlighted =
              idx === currentStep.activeIndices[0] || idx === currentStep.activeIndices[1];
            return (
              <div key={idx} className="flex flex-1 flex-col items-center gap-1.5">
                <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400">
                  {val}
                </span>
                <div
                  className={`w-full rounded-t-md transition-all duration-300 ${
                    highlighted
                      ? currentStep.swapped
                        ? 'bg-rose-500'
                        : 'bg-amber-500'
                      : 'bg-emerald-600 dark:bg-emerald-500'
                  }`}
                  style={{ height: `${val}%` }}
                />
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const isEventLoop = kind === 'event-loop';
  const stage = isEventLoop ? EVENT_LOOP_STAGES[stepIdx] : STACK_STEPS[stepIdx];

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            {isEventLoop
              ? `Event Loop & Async Queue Visualizer (${languageName})`
              : `Stack & Heap Memory Lifecycle Visualizer (${languageName})`}
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">{stage.note}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Animate'}</span>
          </button>
          <button
            type="button"
            onClick={() => setStepIdx((s) => (s + 1) % 4)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <StepForward className="h-3.5 w-3.5" />
            <span>Next Step</span>
          </button>
          <button
            type="button"
            aria-label="Reset visualizer"
            onClick={resetVisual}
            className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className={`grid gap-3 ${isEventLoop ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
          <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
            {isEventLoop ? 'Call Stack' : 'Stack Frame (Fast LIFO)'}
          </div>
          <div className="space-y-1.5">
            {stage.stack.map((item, idx) => (
              <div
                key={idx}
                className="rounded-md bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-emerald-300 dark:bg-slate-800"
              >
                {item}
              </div>
            ))}
          </div>
        </div>

        {isEventLoop && 'webApi' in stage ? (
          <>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Web APIs / Threads
              </div>
              <div className="space-y-1.5">
                {stage.webApi.length === 0 ? (
                  <div className="text-xs text-slate-400">Empty</div>
                ) : (
                  stage.webApi.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-md bg-sky-700 px-2.5 py-1.5 font-mono text-xs text-white"
                    >
                      {item}
                    </div>
                  ))
                )}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                Task Queue
              </div>
              <div className="space-y-1.5">
                {stage.queue.length === 0 ? (
                  <div className="text-xs text-slate-400">Empty</div>
                ) : (
                  stage.queue.map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-md bg-amber-600 px-2.5 py-1.5 font-mono text-xs text-white"
                    >
                      {item}
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              Heap (Dynamic Allocation)
            </div>
            <div className="space-y-1.5">
              {'heap' in stage &&
                stage.heap.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-md bg-sky-700 px-2.5 py-1.5 font-mono text-xs text-white"
                  >
                    {item}
                  </div>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
