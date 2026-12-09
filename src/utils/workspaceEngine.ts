import type { PlatformLocale } from '../types/proschool';

export type WorkspaceMode = 'beginner' | 'professional' | 'research' | 'minimal' | 'full';

export type DashboardWidgetId =
  | 'projects'
  | 'recent-files'
  | 'learning'
  | 'notes-tasks'
  | 'saved-items'
  | 'skills'
  | 'timer'
  | 'health';

export interface DashboardWidgetConfig {
  id: DashboardWidgetId;
  titleEn: string;
  titleHy: string;
  visible: boolean;
  order: number;
}

export interface WorkspaceProjectFile {
  path: string;
  content: string;
  updatedAt: number;
}

export interface UnifiedProject {
  id: string;
  name: string;
  description: string;
  stack: string;
  langId: string;
  files: WorkspaceProjectFile[];
  notes: string;
  updatedAt: number;
}

export interface WorkspaceNote {
  id: string;
  title: string;
  body: string;
  updatedAt: number;
}

export interface WorkspaceTask {
  id: string;
  text: string;
  done: boolean;
  priority: 'low' | 'medium' | 'high';
  createdAt: number;
}

export interface WorkspaceGoal {
  id: string;
  title: string;
  progressPercent: number;
  targetHours: number;
  loggedMinutes: number;
}

export interface SavedBookmarkItem {
  id: string;
  kind: 'tool' | 'sql' | 'api' | 'snippet';
  title: string;
  payload: string;
  createdAt: number;
}

export interface WorkspaceProfile {
  id: string;
  name: string;
  mode: WorkspaceMode;
  activeProjectId: string;
  createdAt: number;
}

export interface ExternalConnectionProfile {
  id: string;
  service:
    | 'github'
    | 'gitlab'
    | 'huggingface'
    | 'ollama'
    | 'supabase'
    | 'postgres'
    | 'sqlite'
    | 'localhost-ws'
    | 'mcp-external';
  label: string;
  endpoint: string;
  authMode: 'none' | 'token' | 'connection-string';
  notes: string;
  enabled: boolean;
  dataSharedSummary: string;
  limitationSummary: string;
}

export interface UnifiedWorkspaceState {
  schemaVersion: 1;
  activeWorkspaceId: string;
  workspaces: WorkspaceProfile[];
  widgets: DashboardWidgetConfig[];
  projects: UnifiedProject[];
  notes: WorkspaceNote[];
  tasks: WorkspaceTask[];
  goals: WorkspaceGoal[];
  savedItems: SavedBookmarkItem[];
  recentFiles: { projectId: string; projectName: string; path: string; openedAt: number }[];
  studyMinutesTotal: number;
  completedCourseIds: string[];
  externalConnections: ExternalConnectionProfile[];
}

export const WORKSPACE_MODE_META: Record<
  WorkspaceMode,
  { labelEn: string; labelHy: string; descEn: string; descHy: string; visibleWidgets: DashboardWidgetId[] }
> = {
  beginner: {
    labelEn: 'Beginner Mode',
    labelHy: 'Սկսնակի Ռեժիմ',
    descEn: 'Focused Academy tracks, clear notes/tasks, and starter projects without clutter.',
    descHy: 'Պարզ ուսումնական ուղի, նշումներ/առաջադրանքներ և սկսնակ նախագծեր։',
    visibleWidgets: ['projects', 'learning', 'notes-tasks', 'skills', 'timer'],
  },
  professional: {
    labelEn: 'Professional Mode',
    labelHy: 'Պրոֆեսիոնալ Ռեժիմ',
    descEn: 'Full IDE project pipeline, saved SQL/API assets, recent files, and health checks.',
    descHy: 'Ամբողջական IDE հոսք, պահպանված SQL/API հարցումներ, վերջին ֆայլեր և ախտորոշում։',
    visibleWidgets: ['projects', 'recent-files', 'saved-items', 'notes-tasks', 'health', 'skills'],
  },
  research: {
    labelEn: 'Research Mode',
    labelHy: 'Հետազոտական Ռեժիմ',
    descEn: 'Experiments, neural labs, notes, skill analytics, and environment diagnostics.',
    descHy: 'Փորձարկումներ, նեյրոնային լաբորատորիա, նշումներ և համակարգային չափումներ։',
    visibleWidgets: ['projects', 'learning', 'notes-tasks', 'skills', 'health', 'timer'],
  },
  minimal: {
    labelEn: 'Minimal Mode',
    labelHy: 'Մինիմալ Ռեժիմ',
    descEn: 'Distraction-free view showing only active projects and recent buffers.',
    descHy: 'Մաքուր միջավայր՝ միայն ակտիվ նախագծերով և նշումներով։',
    visibleWidgets: ['projects', 'recent-files', 'notes-tasks'],
  },
  full: {
    labelEn: 'Full Workspace',
    labelHy: 'Ամբողջական Միջավայր',
    descEn: 'Every PROSCHOOL engineering, learning, analytics, and diagnostic panel enabled.',
    descHy: 'PROSCHOOL-ի բոլոր ինժեներական, ուսումնական և վերլուծական վահանակները։',
    visibleWidgets: ['projects', 'recent-files', 'learning', 'notes-tasks', 'saved-items', 'skills', 'timer', 'health'],
  },
};

export const DEFAULT_WIDGETS: DashboardWidgetConfig[] = [
  { id: 'projects', titleEn: 'Projects & Unified Workspace', titleHy: 'Նախագծեր և Աշխատատեղ', visible: true, order: 0 },
  { id: 'recent-files', titleEn: 'Recent Files', titleHy: 'Վերջին Ֆայլեր', visible: true, order: 1 },
  { id: 'learning', titleEn: 'Active Courses & Goals', titleHy: 'Ակտիվ Կուրսեր և Նպատակներ', visible: true, order: 2 },
  { id: 'notes-tasks', titleEn: 'Engineering Notes & Tasks', titleHy: 'Նշումներ և Առաջադրանքներ', visible: true, order: 3 },
  { id: 'saved-items', titleEn: 'Saved SQL, APIs & Snippets', titleHy: 'Պահպանված SQL, API և Կոդեր', visible: true, order: 4 },
  { id: 'skills', titleEn: 'Skill Profile & Next Steps', titleHy: 'Հմտությունների Պրոֆիլ', visible: true, order: 5 },
  { id: 'timer', titleEn: 'Focus Time Tracker', titleHy: 'Ժամանակի Հաշվիչ', visible: true, order: 6 },
  { id: 'health', titleEn: 'Environment Health Summary', titleHy: 'Միջավայրի Առողջություն', visible: true, order: 7 },
];

export interface StarterProjectTemplate {
  id: string;
  name: string;
  stack: string;
  langId: string;
  description: string;
  files: { path: string; content: string }[];
}

export const WORKSPACE_PROJECT_TEMPLATES: StarterProjectTemplate[] = [
  {
    id: 'starter-web-app',
    name: 'Responsive Web Dashboard',
    stack: 'HTML5 + CSS3 + Vanilla JS',
    langId: 'html',
    description: 'Clean static multi-file web dashboard with responsive CSS grid and live DOM telemetry.',
    files: [
      {
        path: 'src/index.html',
        content: `<main class="app">\n  <h1>PROSCHOOL Engineering Dashboard</h1>\n  <p id="status">Zero-server workspace initialized.</p>\n  <button id="ping-btn">Run Local Check</button>\n</main>`,
      },
      {
        path: 'src/styles.css',
        content: `.app { max-width: 560px; margin: 24px auto; padding: 24px; border: 1px solid #cbd5e1; border-radius: 12px; font-family: system-ui, sans-serif; }\nbutton { background: #059669; color: #fff; border: 0; border-radius: 8px; padding: 10px 16px; cursor: pointer; font-weight: 600; }`,
      },
      {
        path: 'src/app.js',
        content: `let count = 0;\ndocument.getElementById('ping-btn')?.addEventListener('click', () => {\n  count += 1;\n  const el = document.getElementById('status');\n  if (el) el.textContent = 'Check #' + count + ' passed offline.';\n  console.log('Dashboard check', count);\n});`,
      },
      {
        path: 'README.md',
        content: '# Responsive Web Dashboard\n\nRuns 100% in the browser sandbox with zero external backend required.',
      },
    ],
  },
  {
    id: 'starter-python-algo',
    name: 'Python Algorithms & Data Lab',
    stack: 'Python Deterministic Runtime',
    langId: 'python',
    description: 'Algorithmic workbook with deterministic loop analysis and structured assertions.',
    files: [
      {
        path: 'src/main.py',
        content: `scores = [84, 92, 97, 88, 95]\ntotal = 0\nfor s in scores:\n  total += s\nprint("Count:", len(scores))\nprint("Total:", total)`,
      },
      {
        path: 'README.md',
        content: '# Python Algorithms & Data Lab\n\nEdit src/main.py and run directly in IDE Studio or AweShell.',
      },
    ],
  },
  {
    id: 'starter-sql-analytics',
    name: 'SQL Relational Schema & Queries',
    stack: 'Relational SQL Workbench',
    langId: 'sql',
    description: 'Analytical SQL query workbench operating over indexed engineering tables.',
    files: [
      {
        path: 'src/main.sql',
        content: `SELECT id, name, track, score FROM students WHERE score >= 90 ORDER BY score DESC LIMIT 5;`,
      },
      {
        path: 'schema.sql',
        content: `CREATE TABLE students (\n  id INTEGER PRIMARY KEY,\n  name TEXT NOT NULL,\n  track TEXT NOT NULL,\n  score INTEGER NOT NULL\n);`,
      },
    ],
  },
  {
    id: 'starter-ts-service',
    name: 'TypeScript Pure Domain Module',
    stack: 'TypeScript Strict Module',
    langId: 'typescript',
    description: 'Pure, testable TypeScript business logic pipeline with zero framework lock-in.',
    files: [
      {
        path: 'src/main.ts',
        content: `interface Metric { name: string; value: number; }\nconst metrics: Metric[] = [{ name: 'latency', value: 14 }, { name: 'throughput', value: 420 }];\nfor (const m of metrics) {\n  console.log(m.name + ':', m.value);\n}`,
      },
      {
        path: 'README.md',
        content: '# TypeScript Pure Domain Module\n\nDesigned for unit testing with node:test and Web Worker isolation.',
      },
    ],
  },
];

export const DEFAULT_EXTERNAL_CONNECTIONS: ExternalConnectionProfile[] = [
  {
    id: 'conn-github',
    service: 'github',
    label: 'GitHub REST API',
    endpoint: 'https://api.github.com',
    authMode: 'token',
    notes: 'Read public repos or user-authorized private repos directly from browser CORS.',
    enabled: false,
    dataSharedSummary: 'Sends only your query path + optional Personal Access Token directly to api.github.com.',
    limitationSummary: 'Rate-limited to 60 req/hr unauthenticated; PAT unlocks 5,000 req/hr. Never store production secrets long-term.',
  },
  {
    id: 'conn-ollama',
    service: 'ollama',
    label: 'Local Ollama LLM',
    endpoint: 'http://127.0.0.1:11434',
    authMode: 'none',
    notes: 'Connect local open-weight models (Llama, Qwen, DeepSeek) with zero cloud cost.',
    enabled: false,
    dataSharedSummary: 'Prompts stay 100% on your own machine (localhost:11434).',
    limitationSummary: 'Requires Ollama running locally with OLLAMA_ORIGINS="*" enabled for browser CORS.',
  },
  {
    id: 'conn-localhost-ws',
    service: 'localhost-ws',
    label: 'Localhost Terminal Bridge (WebSocket)',
    endpoint: 'ws://127.0.0.1:7681',
    authMode: 'token',
    notes: 'Optional local shell daemon (e.g. ttyd / custom WebSocket PTY bridge) on your own OS.',
    enabled: false,
    dataSharedSummary: 'Executes commands on your own machine through user-started local WebSocket server.',
    limitationSummary: 'Requires explicit permission and a locally running bridge process. Static browsers cannot spawn OS shells alone.',
  },
  {
    id: 'conn-huggingface',
    service: 'huggingface',
    label: 'Hugging Face Hub / Inference',
    endpoint: 'https://huggingface.co/api',
    authMode: 'token',
    notes: 'Browse open models, datasets, or invoke serverless inference with your HF token.',
    enabled: false,
    dataSharedSummary: 'Queries public model cards or submits prompts to api-inference.huggingface.co with your token.',
    limitationSummary: 'Free tier rate limits apply; inference endpoints require user HF token.',
  },
  {
    id: 'conn-supabase',
    service: 'supabase',
    label: 'Supabase / PostgREST',
    endpoint: 'https://your-project.supabase.co/rest/v1',
    authMode: 'token',
    notes: 'Connect browser to your own Supabase anon/RLS endpoint directly.',
    enabled: false,
    dataSharedSummary: 'Only requests triggered by you are sent to your Supabase project URL with anon key.',
    limitationSummary: 'Requires strict Row-Level Security (RLS) on your Supabase tables; never expose service_role keys in browser.',
  },
  {
    id: 'conn-postgres',
    service: 'postgres',
    label: 'PostgreSQL / Neon (Local or HTTP Proxy)',
    endpoint: 'http://127.0.0.1:5433/sql',
    authMode: 'connection-string',
    notes: 'Raw TCP 5432 requires a local HTTP/WebSocket proxy; Neon provides serverless HTTP SQL fetch.',
    enabled: false,
    dataSharedSummary: 'SQL statements you explicitly run are sent to your configured SQL HTTP gateway.',
    limitationSummary: 'Static browsers cannot open raw TCP sockets to port 5432 directly without an HTTP/WS bridge.',
  },
];

export function createInitialUnifiedWorkspace(): UnifiedWorkspaceState {
  const now = Date.now();
  const tpl0 = WORKSPACE_PROJECT_TEMPLATES[0];
  const tpl1 = WORKSPACE_PROJECT_TEMPLATES[1];
  const proj0Id = 'proj-starter-web';
  const proj1Id = 'proj-python-algo';

  return {
    schemaVersion: 1,
    activeWorkspaceId: 'ws-default',
    workspaces: [
      {
        id: 'ws-default',
        name: 'Primary Engineering Workspace',
        mode: 'professional',
        activeProjectId: proj0Id,
        createdAt: now,
      },
    ],
    widgets: DEFAULT_WIDGETS.map((w) => ({ ...w })),
    projects: [
      {
        id: proj0Id,
        name: tpl0.name,
        description: tpl0.description,
        stack: tpl0.stack,
        langId: tpl0.langId,
        files: tpl0.files.map((f) => ({ ...f, updatedAt: now })),
        notes: 'Connected directly to VS IDE Studio, Local Snapshots, and ZIP Export.',
        updatedAt: now,
      },
      {
        id: proj1Id,
        name: tpl1.name,
        description: tpl1.description,
        stack: tpl1.stack,
        langId: tpl1.langId,
        files: tpl1.files.map((f) => ({ ...f, updatedAt: now })),
        notes: 'Deterministic Python runner example ready for tracing & unit tests.',
        updatedAt: now,
      },
    ],
    notes: [
      {
        id: 'note-1',
        title: 'Local-First Architecture Principle',
        body: 'All projects, notes, tasks, and snapshots are stored locally in IndexedDB + localStorage and never leave your device unless you explicitly call an external BYOK provider or sync tool.',
        updatedAt: now,
      },
    ],
    tasks: [
      {
        id: 'task-1',
        text: 'Review Environment Health Dashboard & Browser API capabilities',
        done: false,
        priority: 'high',
        createdAt: now,
      },
      {
        id: 'task-2',
        text: 'Export workspace backup or ZIP archive to verify offline portability',
        done: false,
        priority: 'medium',
        createdAt: now,
      },
    ],
    goals: [
      {
        id: 'goal-1',
        title: 'Systems & Browser Architecture Mastery',
        progressPercent: 35,
        targetHours: 20,
        loggedMinutes: 140,
      },
    ],
    savedItems: [
      {
        id: 'saved-sql-1',
        kind: 'sql',
        title: 'Top Honors Candidates Query',
        payload: 'SELECT id, name, track, score FROM students WHERE score >= 94 ORDER BY score DESC;',
        createdAt: now,
      },
      {
        id: 'saved-api-1',
        kind: 'api',
        title: 'Local MCP Tools List RPC',
        payload: '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}',
        createdAt: now,
      },
    ],
    recentFiles: [
      { projectId: proj0Id, projectName: tpl0.name, path: 'src/index.html', openedAt: now },
      { projectId: proj1Id, projectName: tpl1.name, path: 'src/main.py', openedAt: now - 60_000 },
    ],
    studyMinutesTotal: 140,
    completedCourseIds: ['python', 'typescript', 'sql'],
    externalConnections: DEFAULT_EXTERNAL_CONNECTIONS,
  };
}

export function applyWorkspaceModePreset(
  state: UnifiedWorkspaceState,
  mode: WorkspaceMode
): UnifiedWorkspaceState {
  const allowed = new Set(WORKSPACE_MODE_META[mode].visibleWidgets);
  return {
    ...state,
    workspaces: state.workspaces.map((ws) =>
      ws.id === state.activeWorkspaceId ? { ...ws, mode } : ws
    ),
    widgets: state.widgets.map((w) => ({
      ...w,
      visible: allowed.has(w.id),
    })),
  };
}

export function reorderDashboardWidget(
  widgets: DashboardWidgetConfig[],
  id: DashboardWidgetId,
  direction: 'up' | 'down'
): DashboardWidgetConfig[] {
  const sorted = [...widgets].sort((a, b) => a.order - b.order);
  const idx = sorted.findIndex((w) => w.id === id);
  if (idx < 0) return widgets;
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return widgets;
  const temp = sorted[idx];
  sorted[idx] = sorted[swapIdx];
  sorted[swapIdx] = temp;
  return sorted.map((w, i) => ({ ...w, order: i }));
}

export function toggleDashboardWidget(
  widgets: DashboardWidgetConfig[],
  id: DashboardWidgetId
): DashboardWidgetConfig[] {
  return widgets.map((w) => (w.id === id ? { ...w, visible: !w.visible } : w));
}

export function computeSkillProfile(state: UnifiedWorkspaceState, locale: PlatformLocale = 'en') {
  const completedSet = new Set(state.completedCourseIds);
  const activeProjectLangs = Array.from(new Set(state.projects.map((p) => p.langId)));
  const strengths = Array.from(new Set([...completedSet, ...activeProjectLangs]));
  const recommendedAll = ['rust', 'typescript', 'python', 'sql', 'security', 'algorithms'];
  const weakAreas = recommendedAll.filter((item) => !strengths.includes(item)).slice(0, 3);
  const nextSteps = weakAreas.map((id) =>
    locale === 'hy'
      ? `Ավարտեք ${id.toUpperCase()} գործնական մոդուլը և կատարեք թեստերը`
      : `Complete the ${id.toUpperCase()} hands-on track and verify in IDE Studio`
  );
  return {
    languagesKnown: strengths,
    completedCount: completedSet.size,
    projectsCount: state.projects.length,
    studyHours: Number((state.studyMinutesTotal / 60).toFixed(1)),
    weakAreas,
    nextSteps,
  };
}

/* ============================================================================
 * Pure TypeScript PKZIP (STORE method 0 + IEEE CRC32) Builder & Parser
 * 100% browser & Node.js compatible with zero external zip package needed.
 * ============================================================================ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32Bytes(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function buildZipArchive(files: { path: string; content: string }[]): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const file of files) {
    const cleanPath = file.path.replace(/^\/+/, '');
    const nameBytes = encoder.encode(cleanPath);
    const dataBytes = encoder.encode(file.content ?? '');
    const crc = crc32Bytes(dataBytes);

    // Local file header (30 bytes + name)
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: 0 = STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    localParts.push(local, dataBytes);

    // Central directory header (46 bytes + name)
    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);

    offset += local.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of localParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  for (const part of centralParts) {
    out.set(part, cursor);
    cursor += part.length;
  }
  out.set(eocd, cursor);
  return out;
}

export function parseZipArchive(bytes: Uint8Array): { path: string; content: string }[] {
  const decoder = new TextDecoder();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files: { path: string; content: string }[] = [];
  let pos = 0;

  while (pos + 30 <= bytes.length) {
    const sig = view.getUint32(pos, true);
    if (sig !== 0x04034b50) break;
    const method = view.getUint16(pos + 8, true);
    const compSize = view.getUint32(pos + 18, true);
    const nameLen = view.getUint16(pos + 26, true);
    const extraLen = view.getUint16(pos + 28, true);
    const nameStart = pos + 30;
    const dataStart = nameStart + nameLen + extraLen;
    const dataEnd = dataStart + compSize;
    if (dataEnd > bytes.length) break;

    const path = decoder.decode(bytes.subarray(nameStart, nameStart + nameLen));
    if (!path.endsWith('/')) {
      if (method !== 0) {
        files.push({
          path,
          content: `[Compressed ZIP entry method=${method}; re-export with uncompressed STORE or inspect binary (${compSize} bytes)]`,
        });
      } else {
        files.push({
          path,
          content: decoder.decode(bytes.subarray(dataStart, dataEnd)),
        });
      }
    }
    pos = dataEnd;
  }
  return files;
}

/* ============================================================================
 * IndexedDB + OPFS + Storage Manager Inspection Helpers (Browser Safe)
 * ============================================================================ */

const IDB_NAME = 'proschool_workspace_db';
const IDB_STORE = 'workspace_state';
const IDB_KEY = 'unified_v1';
const LS_BACKUP_KEY = 'proschool_unified_workspace_v1';

export function saveWorkspaceLocalSync(state: UnifiedWorkspaceState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LS_BACKUP_KEY, JSON.stringify(state));
    }
  } catch {
    // ignore quota limits in localStorage; IndexedDB handles larger payloads
  }
}

export function loadWorkspaceLocalSync(): UnifiedWorkspaceState {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(LS_BACKUP_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as UnifiedWorkspaceState;
        if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.projects)) {
          return parsed;
        }
      }
    }
  } catch {
    // fall back to fresh default workspace
  }
  return createInitialUnifiedWorkspace();
}

export async function saveWorkspaceToIndexedDb(state: UnifiedWorkspaceState): Promise<boolean> {
  saveWorkspaceLocalSync(state);
  if (typeof indexedDB === 'undefined') return false;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put(state, IDB_KEY);
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      };
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadWorkspaceFromIndexedDb(): Promise<UnifiedWorkspaceState | null> {
  if (typeof indexedDB === 'undefined') return null;
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(IDB_STORE, 'readonly');
        const getReq = tx.objectStore(IDB_STORE).get(IDB_KEY);
        getReq.onsuccess = () => {
          const val = getReq.result as UnifiedWorkspaceState | undefined;
          db.close();
          resolve(val && val.schemaVersion === 1 ? val : null);
        };
        getReq.onerror = () => {
          db.close();
          resolve(null);
        };
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function syncProjectToOpfs(project: UnifiedProject): Promise<{ ok: boolean; filesWritten: number; error?: string }> {
  try {
    const storageAny = navigator?.storage as unknown as { getDirectory?: () => Promise<FileSystemDirectoryHandle> };
    if (!storageAny || typeof storageAny.getDirectory !== 'function') {
      return { ok: false, filesWritten: 0, error: 'OPFS not supported in this browser context.' };
    }
    const root = await storageAny.getDirectory();
    const projDir = await root.getDirectoryHandle(`proschool-${project.id}`, { create: true });
    let count = 0;
    for (const f of project.files) {
      const clean = f.path.replace(/[^a-zA-Z0-9._-]/g, '_');
      const fh = await projDir.getFileHandle(clean, { create: true });
      const writable = await fh.createWritable();
      await writable.write(f.content);
      await writable.close();
      count++;
    }
    return { ok: true, filesWritten: count };
  } catch (err) {
    return {
      ok: false,
      filesWritten: 0,
      error: err instanceof Error ? err.message : 'OPFS write failed',
    };
  }
}

export interface StorageUsageReport {
  localStorageBytes: number;
  projectsBytes: number;
  quotaBytes: number | null;
  usageBytes: number | null;
  cacheNames: string[];
  indexedDbSupported: boolean;
  opfsSupported: boolean;
}

export async function inspectBrowserStorage(state: UnifiedWorkspaceState): Promise<StorageUsageReport> {
  let localStorageBytes = 0;
  try {
    if (typeof localStorage !== 'undefined') {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) ?? '';
        const v = localStorage.getItem(k) ?? '';
        localStorageBytes += k.length + v.length;
      }
    }
  } catch {
    localStorageBytes = 0;
  }

  const projectsBytes = new TextEncoder().encode(JSON.stringify(state.projects)).length;

  let quotaBytes: number | null = null;
  let usageBytes: number | null = null;
  let opfsSupported = false;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage) {
      if (typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        quotaBytes = est.quota ?? null;
        usageBytes = est.usage ?? null;
      }
      opfsSupported = typeof (navigator.storage as unknown as { getDirectory?: unknown }).getDirectory === 'function';
    }
  } catch {
    // ignore estimate failures
  }

  let cacheNames: string[] = [];
  try {
    if (typeof caches !== 'undefined' && typeof caches.keys === 'function') {
      cacheNames = await caches.keys();
    }
  } catch {
    cacheNames = [];
  }

  return {
    localStorageBytes,
    projectsBytes,
    quotaBytes,
    usageBytes,
    cacheNames,
    indexedDbSupported: typeof indexedDB !== 'undefined',
    opfsSupported,
  };
}
