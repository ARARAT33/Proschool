import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  Code2,
  Copy,
  Database,
  Download,
  FlaskConical,
  GitBranch,
  GitCommit,
  GitMerge,
  Globe,
  Layers,
  Plus,
  Puzzle,
  Send,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  DATABASES_CATALOG,
  FRAMEWORKS_CATALOG,
  INITIAL_BUILDER_BLOCKS,
  INITIAL_PLUGINS,
  PLATFORM_ROADMAP,
  PROJECT_TEMPLATES,
  WEB_COMPAT_MATRIX,
} from '../data/ecosystemData';
import type { BuilderBlock, PlatformLocale, PluginManifest } from '../types/proschool';
import {
  createInitialGitRepo,
  executeUnitAssertions,
  exportBuilderToHtml,
  exportBuilderToReact,
  exportBuilderToVue,
  generateDatabaseArtifacts,
  gitCommit,
  gitCreateBranch,
  gitMergeInto,
  runDeterministicCodeAssistant,
  validatePluginManifest,
  type AssistantMode,
  type DbColumn,
} from '../utils/ecosystemEngine';
import {
  COMBO_ARCHITECTURES,
  COMBO_DATABASES,
  COMBO_DEPLOYS,
  COMBO_FRAMEWORKS,
  COMBO_LANGUAGES,
  COMBO_OBSERVABILITY,
  COMBO_SECURITY,
  COMBO_UI_KITS,
  synthesizeCombinatorialProject,
  TOTAL_COMBINATORIAL_TEMPLATES,
} from '../utils/combinatorialEngine';
import { TECHNICAL_GLOSSARY } from '../utils/i18n';
import { generateApiClientSnippets } from '../utils/toolEngine';
import { McpStudio } from './McpStudio';

export type EcosystemSubTab =
  | 'builder'
  | 'frameworks'
  | 'databases'
  | 'api-studio'
  | 'git-templates'
  | 'analyzer-tests'
  | 'plugins'
  | 'mcp';

interface EcosystemHubProps {
  initialSubTab?: EcosystemSubTab;
  onOpenInPlayground: (code: string, langId?: string) => void;
  onRegisterCustomLanguage?: (lang: { name: string; ext: string; paradigm: string; sample: string }) => void;
  locale?: PlatformLocale;
}

export function EcosystemHub({
  initialSubTab,
  onOpenInPlayground,
  onRegisterCustomLanguage,
  locale = 'en',
}: EcosystemHubProps) {
  const [activeTab, setActiveTab] = useState<EcosystemSubTab>(initialSubTab ?? 'builder');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab) setActiveTab(initialSubTab);
  }, [initialSubTab]);

  const copyText = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  // 1. Visual Website Builder state
  const [blocks, setBlocks] = useState<BuilderBlock[]>(INITIAL_BUILDER_BLOCKS);
  const [selectedBlockId, setSelectedBlockId] = useState<string>(INITIAL_BUILDER_BLOCKS[0].id);
  const [builderPrimaryColor, setBuilderPrimaryColor] = useState('#059669');
  const [exportFormat, setExportFormat] = useState<'html' | 'react' | 'vue' | 'json'>('html');
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState('');

  // 2. Frameworks Explorer state
  const [fwSide, setFwSide] = useState<'all' | 'frontend' | 'backend'>('all');
  const [fwQuery, setFwQuery] = useState('');
  const [selectedFwId, setSelectedFwId] = useState(FRAMEWORKS_CATALOG[0].id);

  // 3. Databases & ER Schema state
  const [selectedDbId, setSelectedDbId] = useState(DATABASES_CATALOG[0].id);
  const [tableName, setTableName] = useState('proschool_students');
  const [columns, setColumns] = useState<DbColumn[]>([
    { name: 'id', type: 'INTEGER', primaryKey: true },
    { name: 'full_name', type: 'TEXT', notNull: true },
    { name: 'track', type: 'TEXT', notNull: true },
    { name: 'completed', type: 'BOOLEAN', notNull: true },
  ]);
  const [newColName, setNewColName] = useState('');
  const [newColType, setNewColType] = useState<DbColumn['type']>('TEXT');

  // 4. API Studio state
  const [apiMethod, setApiMethod] = useState('POST');
  const [apiUrl, setApiUrl] = useState('https://api.proschool.dev/v1/lessons');
  const [apiBody, setApiBody] = useState('{\n  "language": "typescript",\n  "step": 1\n}');

  // 5. Git DAG & Project Templates state
  const [gitRepo, setGitRepo] = useState(() => createInitialGitRepo());
  const [commitMsg, setCommitMsg] = useState('Add new UI component');
  const [newBranchName, setNewBranchName] = useState('feature/ui');
  const [mergeSource, setMergeSource] = useState('');
  const [selectedTemplateId, setSelectedTemplateId] = useState(PROJECT_TEMPLATES[0].id);
  const [selectedTplFileIdx, setSelectedTplFileIdx] = useState(0);

  // Combinatorial 4.45B+ Blueprint Matrix State
  const [comboSel, setComboSel] = useState({
    languageId: 'typescript',
    frameworkId: 'webrtc-mesh',
    databaseId: 'indexeddb',
    architectureId: 'local-first-crdt',
    securityId: 'webcrypto-e2ee',
    deployId: 'static-zero-cost',
    uiKitId: 'aweui-zero',
    observabilityId: 'otel-vitest',
    projectName: 'zero-server-os',
  });
  const [comboFileIdx, setComboFileIdx] = useState(0);

  const synthesizedBlueprint = useMemo(
    () => synthesizeCombinatorialProject(comboSel),
    [comboSel]
  );

  // 6. Static Code Analyzer & Unit Test Runner state
  const [assistantMode, setAssistantMode] = useState<AssistantMode>('explain');
  const [analyzerCode, setAnalyzerCode] = useState(
    'function sumScores(scores) {\n  let total = 0;\n  for (let i = 0; i < scores.length; i++) {\n    total += scores[i];\n  }\n  return total;\n}'
  );
  const [unitSpec, setUnitSpec] = useState(
    'expect(2 + 3) === 5\nexpect("PROSCHOOL".length) === 9\nexpect(Array.isArray([1, 2])) === true\nexpect(10 * 3) === 30'
  );

  // 7. Plugins, Dynamic Language Registration, Can I Use & Glossary state
  const [plugins, setPlugins] = useState<PluginManifest[]>(INITIAL_PLUGINS);
  const [pluginDraft, setPluginDraft] = useState(
    '{\n  "id": "custom-metrics-addon",\n  "name": "Metrics Extension",\n  "version": "1.0.0",\n  "entryPoint": "plugins/metrics.ts",\n  "permissions": ["ast:read"]\n}'
  );
  const [pluginFeedback, setPluginFeedback] = useState('');
  const [customLangName, setCustomLangName] = useState('');
  const [customLangExt, setCustomLangExt] = useState('dsl');
  const [customLangAddedMsg, setCustomLangAddedMsg] = useState('');
  const [compatSearch, setCompatSearch] = useState('');

  const TABS: { id: EcosystemSubTab; label: string }[] = [
    { id: 'builder', label: 'Visual Site Builder' },
    { id: 'frameworks', label: `Frameworks (${FRAMEWORKS_CATALOG.length})` },
    { id: 'databases', label: `Databases (${DATABASES_CATALOG.length}) & ER` },
    { id: 'api-studio', label: 'API Testing Studio' },
    { id: 'git-templates', label: `Git & 4.45B+ Templates` },
    { id: 'analyzer-tests', label: 'Static Analyzer & Unit Tests' },
    { id: 'plugins', label: 'Plugins · Can I Use · Glossary' },
    { id: 'mcp', label: locale === 'hy' ? 'AI MCP Կամուրջ (Չաթբոթ)' : 'AI MCP Server & Chatbot Bridge' },
  ];

  // Builder helpers
  const activeBlock = blocks.find((b) => b.id === selectedBlockId) ?? blocks[0];
  const exportedBuilderCode = useMemo(() => {
    if (exportFormat === 'react') return exportBuilderToReact(blocks);
    if (exportFormat === 'vue') return exportBuilderToVue(blocks);
    if (exportFormat === 'json') return JSON.stringify(blocks, null, 2);
    return exportBuilderToHtml(blocks, builderPrimaryColor);
  }, [blocks, builderPrimaryColor, exportFormat]);

  const builderHtmlPreview = useMemo(
    () => exportBuilderToHtml(blocks, builderPrimaryColor),
    [blocks, builderPrimaryColor]
  );

  const addBlock = (type: BuilderBlock['type']) => {
    const labels: Record<BuilderBlock['type'], [string, string, string]> = {
      header: ['PROSCHOOL Site', 'Primary Navigation Header', 'Sign In'],
      hero: ['Next-Generation Engineering', 'Assemble production-grade landing pages and dashboards in minutes.', 'Get Started'],
      features: ['Core Capabilities', 'High-throughput runtime, security defaults, and multi-language tooling.', 'Learn More'],
      pricing: ['Flexible Plans', 'Starter, Pro, and Enterprise engineering tiers.', 'Select Plan'],
      faq: ['Frequently Asked Questions', 'Clear technical answers to common architecture questions.', 'Read More'],
      testimonials: ['Engineer Testimonials', 'Verified feedback from production engineering teams.', 'View Stories'],
      contact: ['Contact Engineering', 'Send your technical inquiry directly to our team.', 'Send Message'],
      login: ['Account Sign In', 'Enter your workspace credentials to authenticate.', 'Sign In'],
      dashboard: ['Analytics Overview', 'Core telemetry metrics and live charts in one grid.', 'Open View'],
      footer: ['PROSCHOOL', '© 2026 Unified Engineering Ecosystem', 'Contact'],
    };
    const [title, subtitle, ctaText] = labels[type];
    const next: BuilderBlock = {
      id: `blk-${Date.now()}`,
      type,
      title,
      subtitle,
      ctaText,
      accentColor: builderPrimaryColor,
    };
    setBlocks((prev) => [...prev, next]);
    setSelectedBlockId(next.id);
  };

  const moveBlock = (id: string, dir: -1 | 1) => {
    setBlocks((prev) => {
      const idx = prev.findIndex((b) => b.id === id);
      if (idx < 0) return prev;
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
            Self-Evolving Unified Software Engineering Environment
          </div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            PROSCHOOL Ecosystem &amp; Engineering Studios
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Visual site builder, 42 framework benchmarks, 15 database engines, API client studio, interactive Git DAG, 4.45B+ combinatorial project scaffolds, static AST analyzer, and unit test lab.
          </p>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="mb-7 flex flex-wrap gap-1.5 border-b border-slate-200 pb-4 dark:border-slate-800" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeTab === t.id
                ? 'bg-slate-900 text-white dark:bg-emerald-600'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: VISUAL WEBSITE BUILDER */}
      {activeTab === 'builder' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Page Blocks ({blocks.length})
                </h2>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  <span>Primary Color</span>
                  <input
                    type="color"
                    value={builderPrimaryColor}
                    onChange={(e) => setBuilderPrimaryColor(e.target.value)}
                    className="h-6 w-8 cursor-pointer rounded"
                  />
                </label>
              </div>

              <div className="mb-3 flex flex-wrap gap-1.5">
                {(['hero', 'features', 'pricing', 'faq', 'contact', 'login', 'footer'] as const).map((tp) => (
                  <button
                    key={tp}
                    type="button"
                    onClick={() => addBlock(tp)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    <Plus className="h-3 w-3 text-emerald-600" />
                    <span>{tp}</span>
                  </button>
                ))}
              </div>

              <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {blocks.map((blk, i) => (
                  <div
                    key={blk.id}
                    className={`flex items-center justify-between rounded-lg border p-2.5 text-xs ${
                      blk.id === activeBlock?.id
                        ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedBlockId(blk.id)}
                      className="flex-1 text-left"
                    >
                      <span className="font-mono text-[10px] uppercase text-emerald-700 dark:text-emerald-400">
                        {i + 1}. {blk.type}
                      </span>
                      <div className="font-semibold text-slate-900 dark:text-white">{blk.title}</div>
                    </button>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`Move ${blk.title} up`}
                        onClick={() => moveBlock(blk.id, -1)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${blk.title} down`}
                        onClick={() => moveBlock(blk.id, 1)}
                        className="rounded p-1 text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${blk.title}`}
                        onClick={() => setBlocks((prev) => (prev.length > 1 ? prev.filter((x) => x.id !== blk.id) : prev))}
                        className="rounded p-1 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {activeBlock && (
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  Selected Block Properties ({activeBlock.type})
                </h3>
                <input
                  type="text"
                  aria-label="Block title"
                  value={activeBlock.title}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((b) => (b.id === activeBlock.id ? { ...b, title: e.target.value } : b))
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <input
                  type="text"
                  aria-label="Block subtitle"
                  value={activeBlock.subtitle}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((b) => (b.id === activeBlock.id ? { ...b, subtitle: e.target.value } : b))
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <input
                  type="text"
                  aria-label="Button CTA label"
                  value={activeBlock.ctaText}
                  onChange={(e) =>
                    setBlocks((prev) =>
                      prev.map((b) => (b.id === activeBlock.id ? { ...b, ctaText: e.target.value } : b))
                    )
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
            )}
          </div>

          <div className="space-y-4 lg:col-span-7">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Live Preview
                </span>
                <button
                  type="button"
                  onClick={() => onOpenInPlayground(builderHtmlPreview)}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1 text-xs font-medium text-white dark:bg-slate-700"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Open in Code Studio</span>
                </button>
              </div>
              <iframe
                title="Visual Site Builder Live Preview"
                sandbox="allow-scripts"
                srcDoc={builderHtmlPreview}
                className="h-72 w-full rounded-lg border border-slate-200 bg-white"
              />
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1.5">
                  {(['html', 'react', 'vue', 'json'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setExportFormat(fmt)}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase ${
                        exportFormat === fmt
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => copyText('builder-exp', exportedBuilderCode)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200"
                >
                  {copiedKey === 'builder-exp' ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>Copy {exportFormat.toUpperCase()}</span>
                </button>
              </div>
              <pre className="max-h-44 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                {exportedBuilderCode}
              </pre>
              <div className="mt-3 flex flex-wrap gap-2">
                <input
                  type="text"
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder="Paste exported JSON blocks to restore a layout..."
                  aria-label="Import JSON layout"
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    try {
                      const parsed = JSON.parse(importJsonText);
                      if (!Array.isArray(parsed) || parsed.length === 0) throw new Error('JSON array is empty');
                      setBlocks(parsed);
                      setImportError('');
                    } catch (e) {
                      setImportError(e instanceof Error ? e.message : 'Invalid JSON');
                    }
                  }}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Import JSON
                </button>
              </div>
              {importError && <div className="mt-1 text-xs text-rose-600">{importError}</div>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FRAMEWORKS EXPLORER (18 FE + 24 BE) */}
      {activeTab === 'frameworks' && (() => {
        const q = fwQuery.trim().toLowerCase();
        const list = FRAMEWORKS_CATALOG.filter(
          (f) =>
            (fwSide === 'all' || f.side === fwSide) &&
            (!q || f.name.toLowerCase().includes(q) || f.language.toLowerCase().includes(q))
        );
        const activeFw = FRAMEWORKS_CATALOG.find((f) => f.id === selectedFwId) ?? list[0] ?? FRAMEWORKS_CATALOG[0];
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="search"
                value={fwQuery}
                onChange={(e) => setFwQuery(e.target.value)}
                placeholder="Search frameworks (React, Next, Vue, FastAPI, Axum, Laravel)..."
                aria-label="Search frameworks"
                className="w-full max-w-md rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="flex gap-1.5">
                {[
                  ['all', `All (${FRAMEWORKS_CATALOG.length})`],
                  ['frontend', 'Frontend (18)'],
                  ['backend', 'Backend (24)'],
                ].map(([id, lbl]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setFwSide(id as typeof fwSide)}
                    className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      fwSide === id
                        ? 'bg-slate-900 text-white dark:bg-emerald-600'
                        : 'border border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1 lg:col-span-5">
                {list.map((fw) => (
                  <button
                    key={fw.id}
                    type="button"
                    onClick={() => setSelectedFwId(fw.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3.5 text-left transition-colors ${
                      fw.id === activeFw.id
                        ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                        : 'border-slate-200 bg-white hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">{fw.name}</div>
                      <div className="text-[11px] text-slate-500">{fw.language} · {fw.renderingOrRuntime}</div>
                    </div>
                    <span className="font-mono text-[10px] uppercase text-emerald-700 dark:text-emerald-400">
                      {fw.side}
                    </span>
                  </button>
                ))}
              </div>

              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold uppercase text-emerald-700 dark:text-emerald-400">
                      {activeFw.side === 'frontend' ? 'Frontend Framework' : 'Backend Framework'} · {activeFw.language}
                    </div>
                    <h3 className="font-display text-2xl font-bold text-slate-900 dark:text-white">{activeFw.name}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(`fw-${activeFw.id}`, activeFw.installCmd)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    {copiedKey === `fw-${activeFw.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === `fw-${activeFw.id}` ? 'Copied' : 'Copy Install Command'}</span>
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    ['Primary Use Case', activeFw.bestFor],
                    ['State / Middleware Model', activeFw.stateOrMiddleware],
                    ['Routing', activeFw.routingSpec],
                    ['Performance Benchmark', activeFw.performanceScore],
                  ].map(([k, v]) => (
                    <div key={k} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                      <div className="text-[11px] text-slate-500">{k}</div>
                      <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">{v}</div>
                    </div>
                  ))}
                </div>

                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-300">Install Command</div>
                  <pre className="rounded-lg bg-slate-950 p-3 font-mono text-xs text-sky-300">{activeFw.installCmd}</pre>
                </div>

                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-700 dark:text-slate-300">Sample Code</div>
                  <pre className="rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">{activeFw.sampleCode}</pre>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 3: DATABASES & ER DESIGNER */}
      {activeTab === 'databases' && (() => {
        const activeDb = DATABASES_CATALOG.find((d) => d.id === selectedDbId) ?? DATABASES_CATALOG[0];
        const artifacts = generateDatabaseArtifacts(tableName, columns);
        return (
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-4">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  15 Database Engines
                </h2>
                <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
                  {DATABASES_CATALOG.map((db) => (
                    <button
                      key={db.id}
                      type="button"
                      onClick={() => setSelectedDbId(db.id)}
                      className={`w-full rounded-xl border p-3 text-left text-xs transition-colors ${
                        db.id === activeDb.id
                          ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between font-bold text-slate-900 dark:text-white">
                        <span>{db.name}</span>
                        <Database className="h-3.5 w-3.5 text-emerald-600" />
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {db.model} · ACID: {db.supportsAcid ? 'Yes' : 'BASE'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-5 lg:col-span-8">
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {activeDb.name} — {activeDb.model}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{activeDb.description}</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <pre className="overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                      {activeDb.sampleDdl}
                    </pre>
                    <pre className="overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-sky-300">
                      {activeDb.sampleQuery}
                    </pre>
                  </div>
                </div>

                {/* Live ER Table & Drizzle Designer */}
                <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                  <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    SQL &amp; Drizzle Schema Designer
                  </h3>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <input
                      type="text"
                      aria-label="Table name"
                      value={tableName}
                      onChange={(e) => setTableName(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="text"
                      aria-label="New column name"
                      value={newColName}
                      onChange={(e) => setNewColName(e.target.value)}
                      placeholder="New column (e.g., email)"
                      className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <select
                      aria-label="Column data type"
                      value={newColType}
                      onChange={(e) => setNewColType(e.target.value as DbColumn['type'])}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {['TEXT', 'INTEGER', 'BOOLEAN', 'TIMESTAMP', 'JSONB'].map((tp) => (
                        <option key={tp} value={tp}>{tp}</option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const clean = newColName.trim().replace(/[^a-zA-Z0-9_]/g, '_');
                        if (!clean) return;
                        setColumns((prev) => [...prev, { name: clean, type: newColType, notNull: true }]);
                        setNewColName('');
                      }}
                      className="whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      + Column
                    </button>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div>
                      <div className="mb-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">SQL DDL</div>
                      <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-emerald-300">
                        {artifacts.ddl}
                      </pre>
                    </div>
                    <div>
                      <div className="mb-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">CRUD Queries</div>
                      <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-sky-300">
                        {artifacts.crudSql}
                      </pre>
                    </div>
                    <div>
                      <div className="mb-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300">Drizzle ORM TS</div>
                      <pre className="max-h-40 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-amber-300">
                        {artifacts.drizzleTs}
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 4: API STUDIO */}
      {activeTab === 'api-studio' && (() => {
        const snippets = generateApiClientSnippets(apiMethod, apiUrl, apiBody);
        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Send className="h-4 w-4" />
                <span>HTTP Request &amp; API Client Generator</span>
              </div>
              <div className="flex gap-2">
                <select
                  aria-label="HTTP method"
                  value={apiMethod}
                  onChange={(e) => setApiMethod(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs font-bold dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <input
                  type="url"
                  aria-label="API endpoint URL"
                  value={apiUrl}
                  onChange={(e) => setApiUrl(e.target.value)}
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                JSON Body
                <textarea
                  rows={6}
                  value={apiBody}
                  onChange={(e) => setApiBody(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
              </label>
            </div>

            <div className="space-y-4 lg:col-span-7">
              {[
                { key: 'curl', title: 'cURL Command', code: snippets.curl, color: 'text-emerald-300' },
                { key: 'fetch', title: 'JavaScript / TypeScript fetch()', code: snippets.fetchJs, color: 'text-sky-300' },
                { key: 'py', title: 'Python requests', code: snippets.pythonRequests, color: 'text-amber-300' },
              ].map((block) => (
                <div key={block.key} className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <span>{block.title}</span>
                    <button
                      type="button"
                      onClick={() => copyText(`api-${block.key}`, block.code)}
                      className="inline-flex items-center gap-1 text-emerald-700 hover:underline dark:text-emerald-400"
                    >
                      {copiedKey === `api-${block.key}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedKey === `api-${block.key}` ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                  <pre className={`overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-xs ${block.color}`}>
                    {block.code}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* TAB 5: GIT DAG & 24 TEMPLATES */}
      {activeTab === 'git-templates' && (() => {
        const branchNames = Object.keys(gitRepo.branches);
        const currentTpl = PROJECT_TEMPLATES.find((t) => t.id === selectedTemplateId) ?? PROJECT_TEMPLATES[0];
        const currentFile = currentTpl.files[selectedTplFileIdx] ?? currentTpl.files[0];
        return (
          <div className="space-y-8">
            {/* Git DAG Simulator */}
            <div className="grid gap-6 rounded-xl border border-slate-200 bg-white p-5 lg:grid-cols-12 dark:border-slate-800 dark:bg-slate-900">
              <div className="space-y-4 lg:col-span-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    Interactive Git Graph Simulator
                  </h2>
                  <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    HEAD → {gitRepo.headBranch}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {branchNames.map((br) => (
                    <button
                      key={br}
                      type="button"
                      onClick={() => setGitRepo((r) => ({ ...r, headBranch: br }))}
                      className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono text-xs ${
                        gitRepo.headBranch === br
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <GitBranch className="h-3 w-3" />
                      <span>{br}</span>
                    </button>
                  ))}
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="Commit message"
                    value={commitMsg}
                    onChange={(e) => setCommitMsg(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setGitRepo((r) => gitCommit(r, commitMsg))}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-emerald-600"
                  >
                    <GitCommit className="h-3.5 w-3.5" />
                    <span>Commit</span>
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    aria-label="New branch name"
                    value={newBranchName}
                    onChange={(e) => setNewBranchName(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => setGitRepo((r) => gitCreateBranch(r, newBranchName))}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    <span>New Branch</span>
                  </button>
                </div>

                {branchNames.length > 1 && (
                  <div className="flex gap-2">
                    <select
                      aria-label="Select source branch to merge"
                      value={mergeSource || branchNames.find((b) => b !== gitRepo.headBranch) || ''}
                      onChange={(e) => setMergeSource(e.target.value)}
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {branchNames
                        .filter((b) => b !== gitRepo.headBranch)
                        .map((b) => (
                          <option key={b} value={b}>{b}</option>
                        ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const src = mergeSource || branchNames.find((b) => b !== gitRepo.headBranch) || '';
                        if (src) setGitRepo((r) => gitMergeInto(r, src));
                      }}
                      className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <GitMerge className="h-3.5 w-3.5" />
                      <span>Merge into {gitRepo.headBranch}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="lg:col-span-7">
                <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Commit History &amp; DAG Tree ({gitRepo.commits.length})
                </div>
                <div className="max-h-60 space-y-2 overflow-y-auto rounded-lg bg-slate-950 p-3 font-mono text-xs">
                  {gitRepo.commits
                    .slice()
                    .reverse()
                    .map((c) => (
                      <div key={c.hash} className="flex items-center justify-between border-b border-slate-800 pb-2 text-slate-200">
                        <div>
                          <span className="text-emerald-400">[{c.hash}]</span>{' '}
                          <span className="text-sky-400">({c.branch})</span> {c.message}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          parents: {c.parentHashes.length ? c.parentHashes.join(', ') : 'root'}
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            </div>

            {/* 4.45B+ Combinatorial Blueprint Synthesizer Matrix */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    Combinatorial Project Blueprint Synthesizer ({TOTAL_COMBINATORIAL_TEMPLATES.toLocaleString('en-US')}+ Combinations)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    Combine 32 Languages × 24 Frameworks × 18 Databases × 16 Architectures × 14 Security × 12 Deploy × 10 UI Kits × 12 QA/Observability presets into instant multi-file scaffolds.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    data-testid="blueprint-hash-badge"
                    className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-bold tabular-nums ${
                      synthesizedBlueprint.zeroServerCompatible
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    {synthesizedBlueprint.blueprintCode} · {synthesizedBlueprint.zeroServerCompatible ? '$0 Zero-Server' : 'Container Spec'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const entryCode = synthesizedBlueprint.files[0]?.content ?? '';
                      const langMap: Record<string, string> = {
                        python: 'python',
                        rust: 'rust',
                        go: 'go',
                        javascript: 'javascript',
                        typescript: 'typescript',
                      };
                      onOpenInPlayground(entryCode, langMap[comboSel.languageId] ?? 'typescript');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                  >
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open Blueprint in IDE Studio</span>
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Language (32)', key: 'languageId' as const, opts: COMBO_LANGUAGES },
                  { label: 'Framework (24)', key: 'frameworkId' as const, opts: COMBO_FRAMEWORKS },
                  { label: 'Persistence / DB (18)', key: 'databaseId' as const, opts: COMBO_DATABASES },
                  { label: 'Architecture (16)', key: 'architectureId' as const, opts: COMBO_ARCHITECTURES },
                  { label: 'Security Profile (14)', key: 'securityId' as const, opts: COMBO_SECURITY },
                  { label: 'Deploy Target (12)', key: 'deployId' as const, opts: COMBO_DEPLOYS },
                  { label: 'UI System (10)', key: 'uiKitId' as const, opts: COMBO_UI_KITS },
                  { label: 'QA / Observability (12)', key: 'observabilityId' as const, opts: COMBO_OBSERVABILITY },
                ].map(({ label, key, opts }) => (
                  <label key={key} className="block text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">{label}</span>
                    <select
                      aria-label={label}
                      value={comboSel[key]}
                      onChange={(e) => setComboSel((prev) => ({ ...prev, [key]: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {opts.map((o) => (
                        <option key={o.id} value={o.id}>{o.label}</option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap gap-1.5">
                  {synthesizedBlueprint.files.map((f, idx) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => setComboFileIdx(idx)}
                      className={`rounded-md px-2.5 py-1 font-mono text-xs ${
                        idx === (comboFileIdx < synthesizedBlueprint.files.length ? comboFileIdx : 0)
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {f.path}
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  Run: {synthesizedBlueprint.runCommand}
                </span>
              </div>

              <pre className="max-h-56 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
                {(synthesizedBlueprint.files[comboFileIdx] ?? synthesizedBlueprint.files[0]).content}
              </pre>
            </div>

            {/* 24 Project Templates Library */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-2 lg:col-span-5">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  {PROJECT_TEMPLATES.length} Ready Project Templates
                </h2>
                <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
                  {PROJECT_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => {
                        setSelectedTemplateId(tpl.id);
                        setSelectedTplFileIdx(0);
                      }}
                      className={`w-full rounded-xl border p-3 text-left text-xs ${
                        tpl.id === currentTpl.id
                          ? 'border-emerald-600 bg-emerald-50/50 dark:bg-emerald-950/30'
                          : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                      }`}
                    >
                      <div className="font-bold text-slate-900 dark:text-white">{tpl.name}</div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{tpl.category} · {tpl.stack}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{currentTpl.stack}</div>
                    <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{currentTpl.name}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{currentTpl.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenInPlayground(currentTpl.files[1]?.content ?? currentFile.content)}
                    className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-emerald-600"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Open in Studio</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {currentTpl.files.map((f, idx) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => setSelectedTplFileIdx(idx)}
                      className={`rounded-md px-2.5 py-1 font-mono text-xs ${
                        idx === selectedTplFileIdx
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {f.path}
                    </button>
                  ))}
                </div>

                <pre className="max-h-52 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
                  {currentFile.content}
                </pre>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  Run commands: {currentTpl.runCommands.join('  &&  ')}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 6: STATIC CODE ANALYZER & REAL UNIT TEST LAB */}
      {activeTab === 'analyzer-tests' && (() => {
        const analysis = runDeterministicCodeAssistant(analyzerCode, assistantMode);
        const testSuite = executeUnitAssertions(unitSpec);
        return (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Sparkles className="h-4 w-4" />
                  <span>Static Code Analyzer (AST / Rules Engine)</span>
                </div>
                <span className="font-mono text-[11px] text-slate-500">Static Mode</span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['explain', 'Explain'],
                    ['debug', 'Check Bugs'],
                    ['security', 'Security'],
                    ['refactor', 'Refactor'],
                    ['optimize', 'Optimize'],
                    ['document', 'Document'],
                    ['test', 'Generate Tests'],
                    ['generate', 'Module Scaffold'],
                  ] as const
                ).map(([m, lbl]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setAssistantMode(m)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium ${
                      assistantMode === m
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              <textarea
                rows={7}
                aria-label="Code to analyze"
                value={analyzerCode}
                onChange={(e) => setAnalyzerCode(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                {analysis.summary}
              </div>

              <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs text-emerald-300">
                {analysis.output}
              </pre>
            </div>

            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <FlaskConical className="h-4 w-4" />
                  <span>Real Unit Assertions Lab</span>
                </div>
                <span className="font-mono text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                  Passed: {testSuite.passedCount} / Failed: {testSuite.failedCount}
                </span>
              </div>

              <textarea
                rows={6}
                aria-label="Unit test assertions specification"
                value={unitSpec}
                onChange={(e) => setUnitSpec(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />

              <div className="space-y-2">
                {testSuite.results.map((r, i) => (
                  <div
                    key={i}
                    className={`rounded-lg border p-2.5 font-mono text-xs ${
                      r.passed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
                    }`}
                  >
                    <div className="font-semibold">{r.name}</div>
                    <div className="text-[11px]">{r.detail}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 7: PLUGINS, SELF-EVOLVING EXTENSIONS, CAN I USE, GLOSSARY & ROADMAP */}
      {activeTab === 'plugins' && (
        <div className="space-y-8">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Plugin Registry */}
            <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Puzzle className="h-4 w-4" />
                <span>Self-Evolving Plugins &amp; Extensions Hub ({plugins.length})</span>
              </div>
              <div className="space-y-2">
                {plugins.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {p.name} <span className="font-mono text-[10px] text-slate-500">v{p.version}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400">{p.description}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPlugins((prev) =>
                          prev.map((x) => (x.id === p.id ? { ...x, enabled: !x.enabled } : x))
                        )
                      }
                      className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                        p.enabled ? 'bg-emerald-600 text-white' : 'bg-slate-300 text-slate-800'
                      }`}
                    >
                      {p.enabled ? 'Active' : 'Disabled'}
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Register New Plugin (JSON Manifest)
                </div>
                <textarea
                  rows={5}
                  aria-label="Plugin manifest JSON"
                  value={pluginDraft}
                  onChange={(e) => setPluginDraft(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 p-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={() => {
                    const res = validatePluginManifest(pluginDraft);
                    if (!res.valid || !res.manifest) {
                      setPluginFeedback(res.error ?? 'Invalid manifest');
                      return;
                    }
                    setPlugins((prev) => [res.manifest!, ...prev]);
                    setPluginFeedback(`Plugin "${res.manifest.name}" validated and activated.`);
                  }}
                  className="whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Validate &amp; Install Plugin
                </button>
                {pluginFeedback && <div className="text-xs text-emerald-700 dark:text-emerald-400">{pluginFeedback}</div>}
              </div>
            </div>

            {/* Dynamic Runtime Language Registration + Roadmap */}
            <div className="space-y-5 lg:col-span-6">
              <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Layers className="h-4 w-4" />
                  <span>Register New Language or Technology in Catalog</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    aria-label="New language name"
                    value={customLangName}
                    onChange={(e) => setCustomLangName(e.target.value)}
                    placeholder="e.g., Carbon DSL"
                    className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <input
                    type="text"
                    aria-label="File extension"
                    value={customLangExt}
                    onChange={(e) => setCustomLangExt(e.target.value)}
                    placeholder="dsl"
                    className="w-24 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const name = customLangName.trim();
                      if (!name) return;
                      onRegisterCustomLanguage?.({
                        name,
                        ext: customLangExt.trim() || 'code',
                        paradigm: 'Community Registered Language',
                        sample: `print("Hello ${name} — Registered in PROSCHOOL")`,
                      });
                      setCustomLangAddedMsg(`"${name}" added to the learning catalog with 10 structured lessons.`);
                      setCustomLangName('');
                    }}
                    className="whitespace-nowrap shrink-0 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white dark:bg-emerald-600"
                  >
                    Add Language
                  </button>
                </div>
                {customLangAddedMsg && (
                  <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{customLangAddedMsg}</div>
                )}
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <Globe className="h-4 w-4" />
                  <span>Platform Engineering Roadmap</span>
                </div>
                {PLATFORM_ROADMAP.map((r) => (
                  <div key={r.title} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                    <div className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400">{r.phase}</div>
                    <div className="font-bold text-slate-900 dark:text-white">{r.title}</div>
                    <div className="text-slate-600 dark:text-slate-400">{r.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Can I Use Compatibility Matrix */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Web Standards Compatibility Matrix (Can I Use)
              </h3>
              <input
                type="search"
                aria-label="Search Web API compatibility"
                value={compatSearch}
                onChange={(e) => setCompatSearch(e.target.value)}
                placeholder="Search CSS/Web API (:has, Grid, WebGPU, Dialog)..."
                className="w-72 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="py-2 pr-3">Standard / Feature</th>
                    <th className="py-2 pr-3">Chrome</th>
                    <th className="py-2 pr-3">Firefox</th>
                    <th className="py-2 pr-3">Safari</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {WEB_COMPAT_MATRIX.filter(
                    (row) =>
                      !compatSearch.trim() ||
                      row.feature.toLowerCase().includes(compatSearch.toLowerCase()) ||
                      row.category.toLowerCase().includes(compatSearch.toLowerCase())
                  ).map((row) => (
                    <tr key={row.id} className="border-b border-slate-100 dark:border-slate-800/60">
                      <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{row.feature}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{row.chrome}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{row.firefox}</td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums">{row.safari}</td>
                      <td className="py-2.5 pr-3 text-emerald-700 dark:text-emerald-400">{row.supportStatus}</td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-400">{row.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bilingual Technical Glossary */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
              <BookOpen className="h-4 w-4 text-emerald-600" />
              <span className="font-display">Bilingual Engineering Glossary (ENG · ՀԱՅ)</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {TECHNICAL_GLOSSARY.map((g) => (
                <div key={g.termEn} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <div className="font-mono font-bold text-emerald-700 dark:text-emerald-400">{g.termEn}</div>
                  <div className="mt-0.5 text-[11px] font-medium text-slate-800 dark:text-slate-200">{g.termHy}</div>
                  <div className="mt-1 text-slate-600 dark:text-slate-400">{g.explanation}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 8: UNIVERSAL AI MCP SERVER & CHATBOT BRIDGE */}
      {activeTab === 'mcp' && <McpStudio locale={locale} />}
    </section>
  );
}
