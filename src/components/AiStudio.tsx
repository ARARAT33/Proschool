import {
  Bot,
  BookOpen,
  BrainCircuit,
  Code2,
  Cpu,
  KeyRound,
  Network,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  StepForward,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlatformLocale } from '../types/proschool';
import {
  AI_CURRICULUM_MODULES,
  type ActivationKind,
  type AiDatasetId,
  computeSelfAttentionMatrix,
  cosineSimilarity,
  createMlpNetwork,
  evaluateMlpGrid,
  exportMlpCode,
  generateAiDataset,
  trainMlpBatch,
} from '../utils/aiStudioEngine';
import {
  AI_ENGINEERING_MODES,
  AI_SPECIALIST_ROLES,
  type AiEngineeringMode,
  buildProjectContextSnippet,
  BYOK_PROVIDERS,
  BYOK_STORAGE_KEY,
  type ByokAssistantResponse,
  type ByokConfigState,
  type ByokProviderId,
  invokeExternalByokProvider,
  runLocalDeterministicEngineeringAssistant,
} from '../utils/byokAiEngine';
import { runMultiLanguageScript } from '../utils/codeRunner';
import type { UnifiedProject } from '../utils/workspaceEngine';

interface AiStudioProps {
  locale?: PlatformLocale;
  onOpenInPlayground: (code: string, languageId: string) => void;
  activeProject?: UnifiedProject;
  onApplyProjectFilePatch?: (projectId: string, filePath: string, nextContent: string) => void;
}

type AiStudioTab = 'playground' | 'attention' | 'curriculum' | 'byok';

export function AiStudio({
  locale = 'en',
  onOpenInPlayground,
  activeProject,
  onApplyProjectFilePatch,
}: AiStudioProps) {
  const isHy = locale === 'hy';
  const [activeTab, setActiveTab] = useState<AiStudioTab>('playground');

  // Neural Playground State
  const [datasetId, setDatasetId] = useState<AiDatasetId>('xor');
  const [hiddenNeurons1, setHiddenNeurons1] = useState(6);
  const [hiddenNeurons2, setHiddenNeurons2] = useState(4);
  const [activation, setActivation] = useState<ActivationKind>('tanh');
  const [learningRate, setLearningRate] = useState(0.18);
  const [isAutoTraining, setIsAutoTraining] = useState(false);
  const [exportTarget, setExportTarget] = useState<'pytorch' | 'keras' | 'vanilla-js'>('pytorch');

  const dataset = useMemo(() => generateAiDataset(datasetId, 120, 42), [datasetId]);
  const [network, setNetwork] = useState(() => createMlpNetwork([6, 4], 'tanh', 0.18, 1337));
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const resetModel = (
    h1 = hiddenNeurons1,
    h2 = hiddenNeurons2,
    act = activation,
    lr = learningRate
  ) => {
    setIsAutoTraining(false);
    const hidden = h2 > 0 ? [h1, h2] : [h1];
    setNetwork(createMlpNetwork(hidden, act, lr, 1337));
  };

  useEffect(() => {
    if (!isAutoTraining) return;
    const timer = setInterval(() => {
      setNetwork((prev) => trainMlpBatch(prev, dataset, 10));
    }, 120);
    return () => clearInterval(timer);
  }, [isAutoTraining, dataset]);

  // Draw 2D Neural Decision Boundary & Data Points on Canvas
  const grid = useMemo(() => evaluateMlpGrid(network, 32), [network]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || activeTab !== 'playground') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;
    const cellW = w / Math.max(1, cols);
    const cellH = h / Math.max(1, rows);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const p = grid[r][c];
        // Interpolate between sky-blue (0) and emerald-green (1)
        const red = Math.round(14 * p + 2 * (1 - p));
        const green = Math.round(165 * (1 - p) + 185 * p);
        const blue = Math.round(233 * (1 - p) + 129 * p);
        const alpha = 0.18 + Math.abs(p - 0.5) * 0.72;
        ctx.fillStyle = `rgba(${red}, ${green}, ${blue}, ${alpha.toFixed(2)})`;
        ctx.fillRect(c * cellW, r * cellH, Math.ceil(cellW), Math.ceil(cellH));
      }
    }

    // Subtle axes
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.stroke();

    // Draw training samples
    for (const pt of dataset) {
      const px = ((pt.x + 1) / 2) * w;
      const py = ((1 - pt.y) / 2) * h;
      ctx.beginPath();
      ctx.arc(px, py, 4.2, 0, Math.PI * 2);
      ctx.fillStyle = pt.label === 1 ? '#10b981' : '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = '#0f172a';
      ctx.stroke();
    }
  }, [grid, dataset, activeTab]);

  const exportedSource = useMemo(
    () =>
      exportMlpCode(
        {
          dataset: datasetId,
          hiddenSizes: hiddenNeurons2 > 0 ? [hiddenNeurons1, hiddenNeurons2] : [hiddenNeurons1],
          activation,
          learningRate,
        },
        exportTarget
      ),
    [datasetId, hiddenNeurons1, hiddenNeurons2, activation, learningRate, exportTarget]
  );

  // Attention & Transformer Lab State
  const [sentenceInput, setSentenceInput] = useState('Neural Attention Runs In Browser P2P');
  const attentionData = useMemo(
    () => computeSelfAttentionMatrix(sentenceInput.split(/\s+/)),
    [sentenceInput]
  );

  // AI Curriculum State
  const [selectedModuleId, setSelectedModuleId] = useState(AI_CURRICULUM_MODULES[0].id);
  const currentModule =
    AI_CURRICULUM_MODULES.find((m) => m.id === selectedModuleId) ?? AI_CURRICULUM_MODULES[0];
  const [moduleCode, setModuleCode] = useState(currentModule.starterCode);
  const [moduleOutput, setModuleOutput] = useState<string[]>([]);
  const [moduleQuizChoice, setModuleQuizChoice] = useState<number | null>(null);

  useEffect(() => {
    setModuleCode(currentModule.starterCode);
    setModuleOutput([]);
    setModuleQuizChoice(null);
  }, [currentModule.id]);

  // BYOK Engineering Copilot state
  const [byokConfig, setByokConfig] = useState<ByokConfigState>(() => {
    const defMeta = BYOK_PROVIDERS[0];
    try {
      const raw = localStorage.getItem(BYOK_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<ByokConfigState>;
        // Migrate older versions that may have stored a key: erase it immediately.
        localStorage.setItem(BYOK_STORAGE_KEY, JSON.stringify({
          provider: parsed.provider ?? defMeta.id,
          endpoint: parsed.endpoint ?? defMeta.defaultEndpoint,
          model: parsed.model ?? defMeta.defaultModel,
          apiKey: '',
          persistKeyInLocalStorage: false,
        }));
        return {
          provider: parsed.provider ?? defMeta.id,
          endpoint: parsed.endpoint ?? defMeta.defaultEndpoint,
          model: parsed.model ?? defMeta.defaultModel,
          apiKey: '',
          persistKeyInLocalStorage: false,
        };
      }
    } catch {
      // ignore storage errors
    }
    return {
      provider: defMeta.id,
      endpoint: defMeta.defaultEndpoint,
      model: defMeta.defaultModel,
      apiKey: '',
      persistKeyInLocalStorage: false,
    };
  });
  const [byokRoleId, setByokRoleId] = useState(AI_SPECIALIST_ROLES[0].id);
  const [byokMode, setByokMode] = useState<AiEngineeringMode>('security-audit');
  const [byokPrompt, setByokPrompt] = useState('Audit this file for security anti-patterns and propose minimal improvements.');
  const [personalInstructions, setPersonalInstructions] = useState(() => {
    try { return localStorage.getItem('proschool_ai_personal_instructions') ?? 'Explain in Armenian when the user writes Armenian. Be precise, practical, and beginner-friendly when teaching. Preserve existing project features; prefer free, no-card, static-first solutions. State limitations honestly and never invent completed work.'; } catch { return 'Explain in Armenian when the user writes Armenian. Be precise, practical, and beginner-friendly when teaching. Preserve existing project features; prefer free, no-card, static-first solutions. State limitations honestly and never invent completed work.'; }
  });
  const [selectedContextFile, setSelectedContextFile] = useState(
    activeProject?.files[0]?.path ?? 'src/app.js'
  );
  const [confirmExternalSend, setConfirmExternalSend] = useState(false);
  const [byokRunning, setByokRunning] = useState(false);
  const [byokResult, setByokResult] = useState<ByokAssistantResponse | null>(null);
  const [patchAppliedMsg, setPatchAppliedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (activeProject && !activeProject.files.some((f) => f.path === selectedContextFile)) {
      setSelectedContextFile(activeProject.files[0]?.path ?? '');
    }
  }, [activeProject, selectedContextFile]);

  const updateByokConfig = (updater: (prev: ByokConfigState) => ByokConfigState) => {
    setByokConfig((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(
          BYOK_STORAGE_KEY,
          JSON.stringify({
            ...next,
            apiKey: '',
            persistKeyInLocalStorage: false,
          })
        );
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  const activeFileObj = useMemo(() => {
    if (!activeProject) {
      return {
        path: 'src/sample.js',
        content: `const el = document.getElementById('status');\nvar msg = 'Ready';\nel.innerHTML = msg;`,
      };
    }
    return (
      activeProject.files.find((f) => f.path === selectedContextFile) ??
      activeProject.files[0] ?? { path: 'README.md', content: '' }
    );
  }, [activeProject, selectedContextFile]);

  const handleRunByokAssistant = async (useExternal: boolean) => {
    setPatchAppliedMsg(null);
    if (!useExternal) {
      const res = runLocalDeterministicEngineeringAssistant({
        roleId: byokRoleId,
        mode: byokMode,
        prompt: byokPrompt,
        filePath: activeFileObj.path,
        fileContent: activeFileObj.content,
      });
      setByokResult(res);
      return;
    }

    if (!confirmExternalSend) {
      setByokResult({
        source: 'local-offline-engine',
        providerLabel: 'Confirmation Required',
        analysisText: 'Please check the explicit data-transfer confirmation box before sending project snippets to an external AI provider.',
        patch: null,
        error: 'Explicit confirmation required before external network request.',
      });
      return;
    }

    setByokRunning(true);
    const contextSnippet = activeProject
      ? buildProjectContextSnippet(activeProject, activeFileObj.path)
      : `File: ${activeFileObj.path}\n\`\`\`\n${activeFileObj.content}\n\`\`\``;
    const res = await invokeExternalByokProvider({
      config: byokConfig,
      roleId: byokRoleId,
      mode: byokMode,
      prompt: byokPrompt,
      projectContext: contextSnippet,
      personalInstructions,
      activeFilePath: activeFileObj.path,
      activeFileContent: activeFileObj.content,
    });
    setByokRunning(false);
    setByokResult(res);
  };

  const latestLoss = network.lossHistory[network.lossHistory.length - 1] ?? 0.693;

  // Build Loss Curve polyline coordinates
  const lossPolyline = useMemo(() => {
    const pts = network.lossHistory.slice(-40);
    if (pts.length < 2) return '';
    const maxL = Math.max(0.8, ...pts);
    return pts
      .map((val, idx) => {
        const x = (idx / (pts.length - 1)) * 280;
        const y = 76 - Math.min(1, val / maxL) * 68;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [network.lossHistory]);

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6 dark:border-slate-800">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            {isHy
              ? 'Առանց Սերվերի ԱԲ և Նեյրոնային Ցանցերի Լաբորատորիա'
              : 'Zero-Server AI & Neural Engineering Studio'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            {isHy
              ? 'Ուսուցանեք իրական բազմաշերտ նեյրոնային ցանցեր, ուսումնասիրեք Transformer Self-Attention մատրիցան և սովորեք ԱԲ ճարտարապետություն 100% բրաուզերում՝ առանց սերվերի կամ վճարովի API-ի։'
              : 'Train real multi-layer neural networks via backpropagation, inspect Transformer Self-Attention matrices, and master AI systems 100% locally in the browser with zero servers or API cost.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="AI Studio workspaces">
          {[
            { id: 'playground' as const, label: isHy ? 'Նեյրոնային Ցանց' : 'Neural Network Trainer', Icon: BrainCircuit },
            { id: 'attention' as const, label: isHy ? 'Transformer Attention' : 'Transformer & Vectors', Icon: Network },
            { id: 'curriculum' as const, label: isHy ? 'ԱԲ Կրթական Ուղի (0→Pro)' : 'AI Engineering Track (0→Pro)', Icon: BookOpen },
            { id: 'byok' as const, label: isHy ? 'BYOK ԱԲ Կոպիլոտ' : 'BYOK Copilot & Diff', Icon: Bot },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={activeTab === id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === id
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: REAL BROWSER-NATIVE NEURAL NETWORK TRAINER */}
      {activeTab === 'playground' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Controls Column */}
          <div className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Model Architecture &amp; Training Controls
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Runs exact forward + backward passes in browser memory.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ['xor', 'XOR Quadrant'],
                  ['circle', 'Concentric Circle'],
                  ['spiral', 'Two Spirals'],
                  ['linear', 'Linear Split'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setDatasetId(id);
                    resetModel();
                  }}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition-colors ${
                    datasetId === id
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
              <label className="block">
                <span className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                  <span>Hidden Layer 1 Neurons</span>
                  <strong className="font-mono tabular-nums">{hiddenNeurons1}</strong>
                </span>
                <input
                  type="range"
                  min={2}
                  max={10}
                  value={hiddenNeurons1}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setHiddenNeurons1(val);
                    resetModel(val, hiddenNeurons2, activation, learningRate);
                  }}
                  className="mt-1 w-full accent-emerald-600"
                />
              </label>

              <label className="block">
                <span className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                  <span>Hidden Layer 2 Neurons (0 = off)</span>
                  <strong className="font-mono tabular-nums">{hiddenNeurons2}</strong>
                </span>
                <input
                  type="range"
                  min={0}
                  max={8}
                  value={hiddenNeurons2}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setHiddenNeurons2(val);
                    resetModel(hiddenNeurons1, val, activation, learningRate);
                  }}
                  className="mt-1 w-full accent-emerald-600"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Activation</span>
                  <select
                    aria-label="Activation function"
                    value={activation}
                    onChange={(e) => {
                      const act = e.target.value as ActivationKind;
                      setActivation(act);
                      resetModel(hiddenNeurons1, hiddenNeurons2, act, learningRate);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="tanh">Tanh</option>
                    <option value="relu">Leaky ReLU</option>
                    <option value="sigmoid">Sigmoid</option>
                  </select>
                </label>

                <label className="block">
                  <span className="font-medium text-slate-700 dark:text-slate-300">Learning Rate</span>
                  <select
                    aria-label="Learning rate"
                    value={learningRate}
                    onChange={(e) => {
                      const lr = Number(e.target.value);
                      setLearningRate(lr);
                      resetModel(hiddenNeurons1, hiddenNeurons2, activation, lr);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value={0.03}>0.03</option>
                    <option value={0.08}>0.08</option>
                    <option value={0.18}>0.18</option>
                    <option value={0.35}>0.35</option>
                  </select>
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setNetwork((n) => trainMlpBatch(n, dataset, 50))}
                data-testid="ai-train-50-btn"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Train +50 Epochs</span>
              </button>

              <button
                type="button"
                onClick={() => setNetwork((n) => trainMlpBatch(n, dataset, 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                <StepForward className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Step 1</span>
              </button>

              <button
                type="button"
                onClick={() => setIsAutoTraining((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                  isAutoTraining
                    ? 'bg-amber-600 text-white'
                    : 'bg-slate-900 text-white dark:bg-slate-800'
                }`}
              >
                {isAutoTraining ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isAutoTraining ? 'Pause' : 'Auto'}</span>
              </button>

              <button
                type="button"
                aria-label="Reset weights"
                onClick={() => resetModel()}
                className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            {/* Live Training Telemetry */}
            <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 font-mono text-xs dark:border-slate-800">
              <div className="rounded-lg bg-slate-950 p-2.5 text-slate-200">
                <div className="text-[10px] text-slate-400">EPOCHS</div>
                <div data-testid="ai-epoch-value" className="text-base font-bold tabular-nums text-white">
                  {network.epoch}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950 p-2.5 text-slate-200">
                <div className="text-[10px] text-slate-400">BCE LOSS</div>
                <div data-testid="ai-loss-value" className="text-base font-bold tabular-nums text-amber-400">
                  {latestLoss.toFixed(3)}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950 p-2.5 text-slate-200">
                <div className="text-[10px] text-slate-400">ACCURACY</div>
                <div data-testid="ai-acc-value" className="text-base font-bold tabular-nums text-emerald-400">
                  {Math.round(network.accuracy * 100)}%
                </div>
              </div>
            </div>
          </div>

          {/* Decision Boundary Canvas + Loss Chart + Code Export */}
          <div className="min-w-0 space-y-5 lg:col-span-8">
            <div className="grid gap-5 rounded-xl border border-slate-200 bg-white p-5 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
              <div className="min-w-0 space-y-2 md:col-span-7">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <span>Live 2D Decision Boundary Surface</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    2 → {hiddenNeurons1}{hiddenNeurons2 > 0 ? ` → ${hiddenNeurons2}` : ''} → 1
                  </span>
                </div>
                <canvas
                  ref={canvasRef}
                  width={360}
                  height={280}
                  aria-label="Neural network 2D decision boundary canvas"
                  className="h-[260px] w-full rounded-xl border border-slate-300 bg-slate-950 dark:border-slate-700"
                />
              </div>

              <div className="flex min-w-0 flex-col justify-between space-y-4 md:col-span-5">
                <div>
                  <div className="mb-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Loss Convergence Curve
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-950 p-3 dark:border-slate-800">
                    {lossPolyline ? (
                      <svg viewBox="0 0 280 84" className="h-20 w-full" aria-label="Training loss chart">
                        <polyline
                          fill="none"
                          stroke="#10b981"
                          strokeWidth="2.5"
                          points={lossPolyline}
                        />
                      </svg>
                    ) : (
                      <div className="flex h-20 items-center justify-center font-mono text-[11px] text-slate-400">
                        Click Train +50 Epochs to plot gradient descent
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Layer 1 Synaptic Weights Snapshot
                  </div>
                  <div className="max-h-32 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[10px] tabular-nums text-emerald-300">
                    {network.layers[0]?.weights.slice(0, 5).map((row, idx) => (
                      <div key={idx}>
                        N{idx + 1}: [{row.map((w) => w.toFixed(3)).join(', ')}] · b=
                        {network.layers[0].biases[idx].toFixed(3)}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Zero-Cost Framework Code Export */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                  <Cpu className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Deterministic Model Export (Zero Cloud API)</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ['pytorch', 'PyTorch'],
                      ['keras', 'Keras / TF'],
                      ['vanilla-js', 'Vanilla JS'],
                    ] as const
                  ).map(([id, lbl]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setExportTarget(id)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        exportTarget === id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onOpenInPlayground(
                        exportedSource,
                        exportTarget === 'vanilla-js' ? 'javascript' : 'python'
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-700"
                  >
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open in IDE Studio</span>
                  </button>
                </div>
              </div>
              <pre className="max-h-52 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
                {exportedSource}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SCALED DOT-PRODUCT TRANSFORMER ATTENTION & EMBEDDINGS */}
      {activeTab === 'attention' && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <label htmlFor="ai-attention-input" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
              Token Sequence Input (Up to 10 tokens — computes 8D embeddings + Q·K^T / √d_k + Softmax)
            </label>
            <input
              id="ai-attention-input"
              type="text"
              value={sentenceInput}
              onChange={(e) => setSentenceInput(e.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
                Self-Attention Probability Heatmap (Row Sum = 1.00)
              </h2>
              <table className="w-full border-collapse font-mono text-xs tabular-nums">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-slate-500">Query \ Key</th>
                    {attentionData.tokens.map((tok, cIdx) => (
                      <th key={`${tok}-${cIdx}`} className="p-2 text-center font-semibold text-slate-700 dark:text-slate-200">
                        {tok}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {attentionData.tokens.map((rowTok, rIdx) => (
                    <tr key={`${rowTok}-${rIdx}`} className="border-t border-slate-100 dark:border-slate-800">
                      <th className="p-2 text-left font-semibold text-slate-800 dark:text-slate-100">{rowTok}</th>
                      {attentionData.weights[rIdx].map((w, cIdx) => {
                        const alpha = Math.min(0.9, Math.max(0.08, w * 1.6));
                        return (
                          <td
                            key={cIdx}
                            className="p-2 text-center font-semibold text-slate-950 dark:text-white"
                            style={{ backgroundColor: `rgba(16, 185, 129, ${alpha.toFixed(2)})` }}
                          >
                            {(w * 100).toFixed(1)}%
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Token Vector Cosine Similarities (d_model = {attentionData.dModel})
              </h2>
              <div className="space-y-2 text-xs">
                {attentionData.tokens.map((tok, idx) => {
                  const baseSim = cosineSimilarity(attentionData.embeddings[0], attentionData.embeddings[idx]);
                  return (
                    <div
                      key={`${tok}-${idx}`}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono dark:border-slate-800 dark:bg-slate-950"
                    >
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {attentionData.tokens[0]} ↔ {tok}
                      </span>
                      <span className="tabular-nums text-emerald-700 dark:text-emerald-400">
                        cos = {baseSim.toFixed(4)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: INTERACTIVE AI ENGINEERING CURRICULUM (0 -> PRO) */}
      {activeTab === 'curriculum' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-2 lg:col-span-4">
            {AI_CURRICULUM_MODULES.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => setSelectedModuleId(mod.id)}
                className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                  mod.id === currentModule.id
                    ? 'border-emerald-600 bg-emerald-50/60 dark:bg-emerald-950/40'
                    : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-emerald-700 dark:text-emerald-400">
                  <span>STEP 0{mod.step} · {mod.track}</span>
                  <span>{mod.durationMinutes} min</span>
                </div>
                <div className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">
                  {mod.title}
                </div>
              </button>
            ))}
          </div>

          <div className="space-y-5 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <div className="font-mono text-xs text-emerald-700 dark:text-emerald-400">
                {currentModule.track} · {currentModule.starterLanguage.toUpperCase()}
              </div>
              <h2 className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                {currentModule.title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{currentModule.summary}</p>
              <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-emerald-300">
                {currentModule.mathCore}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Runnable Lab Kernel
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenInPlayground(moduleCode, currentModule.starterLanguage)}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    Open in IDE Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const res = runMultiLanguageScript(moduleCode, currentModule.starterLanguage);
                      setModuleOutput(res.stderr.length > 0 ? res.stderr : res.stdout);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Run In Browser</span>
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                aria-label="AI curriculum lab code"
                value={moduleCode}
                onChange={(e) => setModuleCode(e.target.value)}
                spellCheck={false}
                className="w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:border-emerald-500 focus:outline-none dark:border-slate-700"
              />
              {moduleOutput.length > 0 && (
                <pre className="rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
                  {moduleOutput.join('\n')}
                </pre>
              )}
            </div>

            <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Knowledge Check: {currentModule.quizQuestion}
              </div>
              <div className="mt-2 grid gap-2">
                {currentModule.quizOptions.map((opt, idx) => {
                  const chosen = moduleQuizChoice === idx;
                  const isCorrect = idx === currentModule.quizCorrectIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setModuleQuizChoice(idx)}
                      className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        chosen
                          ? isCorrect
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: BYOK UNIVERSAL AI COPILOT & SAFE DIFF APPLY */}
      {activeTab === 'byok' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Provider & Security Config Column */}
          <div className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Universal BYOK Provider &amp; Local Fallback
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Works free offline with Local Deterministic Analyzer, or connect Gemini, OpenAI, Claude, OpenRouter, Groq, Mistral, DeepSeek, or Local Ollama using your own key.
              </p>
            </div>

            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200">
              <strong>Privacy-first BYOK:</strong> No Proschool account or registration is required. API keys stay in memory for this tab only and are never saved to browser storage or Proschool servers. Your chosen provider receives prompts and any project snippets only after you approve sending them.
            </div>

            <div className="space-y-3 text-xs">
              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Provider
                <select
                  value={byokConfig.provider}
                  onChange={(e) => {
                    const pid = e.target.value as ByokProviderId;
                    const meta = BYOK_PROVIDERS.find((p) => p.id === pid) ?? BYOK_PROVIDERS[0];
                    updateByokConfig((prev) => ({
                      ...prev,
                      provider: pid,
                      endpoint: meta.defaultEndpoint,
                      model: meta.defaultModel,
                    }));
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {BYOK_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Endpoint URL
                <input
                  type="text"
                  value={byokConfig.endpoint}
                  onChange={(e) => updateByokConfig((prev) => ({ ...prev, endpoint: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>

              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Model ID
                <input
                  type="text"
                  value={byokConfig.model}
                  onChange={(e) => updateByokConfig((prev) => ({ ...prev, model: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>

              <div className="space-y-1.5">
                <label className="block font-medium text-slate-700 dark:text-slate-300">
                  API Key (Optional for Local Ollama / Custom)
                  <div className="mt-1 flex gap-1.5">
                    <input
                      type="password"
                      value={byokConfig.apiKey}
                      onChange={(e) => updateByokConfig((prev) => ({ ...prev, apiKey: e.target.value }))}
                      placeholder="Paste personal API key..."
                      className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => updateByokConfig((prev) => ({ ...prev, apiKey: '' }))}
                      title="Clear API Key"
                      aria-label="Clear API Key"
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-300 px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Clear</span>
                    </button>
                  </div>
                </label>

                <p className="text-[11px] text-slate-500 dark:text-slate-400">For security, the key is cleared when this page session ends. Provider, model, and endpoint preferences are stored without the key.</p>
              </div>
            </div>
          </div>

          {/* Copilot Prompt + Context + Preview & Diff Apply Column */}
          <div className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Personal AI instructions (saved on this device, no account)
              <textarea
                rows={3}
                value={personalInstructions}
                onChange={(e) => {
                  setPersonalInstructions(e.target.value);
                  try { localStorage.setItem('proschool_ai_personal_instructions', e.target.value.slice(0, 4000)); } catch { /* storage unavailable */ }
                }}
                maxLength={4000}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                placeholder="Language, explanation style, project rules, constraints..."
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Specialist Role ({AI_SPECIALIST_ROLES.length})
                <select
                  value={byokRoleId}
                  onChange={(e) => setByokRoleId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {AI_SPECIALIST_ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Engineering Mode
                <select
                  value={byokMode}
                  onChange={(e) => setByokMode(e.target.value as AiEngineeringMode)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {AI_ENGINEERING_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block font-medium text-slate-700 dark:text-slate-300">
                Active Project File
                <select
                  value={activeFileObj.path}
                  onChange={(e) => setSelectedContextFile(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {activeProject ? (
                    activeProject.files.map((f) => (
                      <option key={f.path} value={f.path}>
                        {f.path}
                      </option>
                    ))
                  ) : (
                    <option value="src/sample.js">src/sample.js</option>
                  )}
                </select>
              </label>
            </div>

            <textarea
              rows={3}
              aria-label="BYOK Copilot engineering prompt"
              value={byokPrompt}
              onChange={(e) => setByokPrompt(e.target.value)}
              placeholder="Describe the engineering audit, refactor, test generation, or fix..."
              className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />

            <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={confirmExternalSend}
                onChange={(e) => setConfirmExternalSend(e.target.checked)}
                className="accent-emerald-600"
              />
              <span>
                I explicitly approve sending snippets from &ldquo;{activeFileObj.path}&rdquo; to the selected external AI endpoint when clicking &ldquo;Send to BYOK Provider&rdquo;.
              </span>
            </label>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="byok-run-local-btn"
                onClick={() => void handleRunByokAssistant(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-700"
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Run Offline Analyzer (Free · Zero Key)</span>
              </button>
              <button
                type="button"
                disabled={byokRunning}
                onClick={() => void handleRunByokAssistant(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50 disabled:opacity-50 dark:text-emerald-300 dark:hover:bg-emerald-950/50"
              >
                <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{byokRunning ? 'Calling Provider...' : 'Send to BYOK Provider'}</span>
              </button>
            </div>

            {byokResult && (
              <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="flex items-center justify-between font-mono text-[11px] text-slate-500">
                  <span>Source: {byokResult.providerLabel}</span>
                  <span>Mode: {byokMode}</span>
                </div>
                <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-950 p-3 font-mono text-xs text-slate-200">
                  {byokResult.analysisText}
                </pre>

                {byokResult.patch && (
                  <div className="space-y-2 rounded-lg border border-emerald-500/40 bg-slate-950 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-emerald-300">
                        Preview &amp; Diff · {byokResult.patch.filePath}
                      </span>
                      {activeProject && onApplyProjectFilePatch && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyProjectFilePatch(
                              activeProject.id,
                              byokResult.patch!.filePath,
                              byokResult.patch!.proposedContent
                            );
                            setPatchAppliedMsg(
                              `Applied patch to ${byokResult.patch!.filePath} inside "${activeProject.name}".`
                            );
                          }}
                          className="rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          Approve &amp; Apply Patch
                        </button>
                      )}
                    </div>
                    <div className="max-h-40 overflow-auto font-mono text-[11px] leading-5">
                      {byokResult.patch.diff.map((row, idx) => (
                        <div
                          key={idx}
                          className={
                            row.type === 'added'
                              ? 'bg-emerald-950/70 text-emerald-300'
                              : row.type === 'removed'
                                ? 'bg-rose-950/70 text-rose-300'
                                : 'text-slate-400'
                          }
                        >
                          {row.type === 'added' ? '+ ' : row.type === 'removed' ? '- ' : '  '}
                          {row.line}
                        </div>
                      ))}
                    </div>
                    {patchAppliedMsg && (
                      <div className="font-mono text-xs text-emerald-400">{patchAppliedMsg}</div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
