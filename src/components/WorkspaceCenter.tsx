import {
  Activity,
  ArrowDown,
  ArrowUp,
  Bookmark,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  Download,
  Eye,
  EyeOff,
  FileArchive,
  FileCode2,
  FolderOpen,
  Globe,
  HardDrive,
  Layers,
  Link2,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { PlatformLocale, PlatformSection } from '../types/proschool';
import {
  CAPABILITY_TIERS,
  type CapabilityTier,
  EXECUTION_PROFILES,
  PLATFORM_CAPABILITY_MATRIX,
  probeBrowserCapabilities,
} from '../utils/healthAndRegistryEngine';
import {
  applyWorkspaceModePreset,
  buildZipArchive,
  computeSkillProfile,
  createInitialUnifiedWorkspace,
  type DashboardWidgetId,
  inspectBrowserStorage,
  parseZipArchive,
  reorderDashboardWidget,
  type StorageUsageReport,
  syncProjectToOpfs,
  toggleDashboardWidget,
  type UnifiedProject,
  type UnifiedWorkspaceState,
  WORKSPACE_MODE_META,
  WORKSPACE_PROJECT_TEMPLATES,
  type WorkspaceMode,
} from '../utils/workspaceEngine';

export type WorkspaceSubTab = 'dashboard' | 'health' | 'storage' | 'connections';

interface WorkspaceCenterProps {
  locale: PlatformLocale;
  workspaceState: UnifiedWorkspaceState;
  onChangeWorkspaceState: (
    updater: UnifiedWorkspaceState | ((prev: UnifiedWorkspaceState) => UnifiedWorkspaceState)
  ) => void;
  onOpenProjectInIde: (project: UnifiedProject, filePath?: string) => void;
  onNavigateSection: (section: PlatformSection) => void;
  initialSubTab?: WorkspaceSubTab;
}

function formatBytes(bytes: number | null): string {
  if (bytes === null || Number.isNaN(bytes)) return 'N/A';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const TIER_TEXT_TONE: Record<CapabilityTier, string> = {
  1: 'text-emerald-700 dark:text-emerald-400',
  2: 'text-sky-700 dark:text-sky-400',
  3: 'text-amber-700 dark:text-amber-400',
  4: 'text-violet-700 dark:text-violet-400',
  5: 'text-slate-500 dark:text-slate-400',
};

export function WorkspaceCenter({
  locale,
  workspaceState,
  onChangeWorkspaceState,
  onOpenProjectInIde,
  onNavigateSection,
  initialSubTab = 'dashboard',
}: WorkspaceCenterProps) {
  const isHy = locale === 'hy';
  const [subTab, setSubTab] = useState<WorkspaceSubTab>(initialSubTab);

  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);

  const activeWorkspace = useMemo(
    () =>
      workspaceState.workspaces.find((w) => w.id === workspaceState.activeWorkspaceId) ??
      workspaceState.workspaces[0],
    [workspaceState.workspaces, workspaceState.activeWorkspaceId]
  );

  const activeProject = useMemo(
    () =>
      workspaceState.projects.find((p) => p.id === activeWorkspace?.activeProjectId) ??
      workspaceState.projects[0],
    [workspaceState.projects, activeWorkspace?.activeProjectId]
  );

  // Workspace creation + Widget manager controls
  const [newWsName, setNewWsName] = useState('');
  const [newWsOpen, setNewWsOpen] = useState(false);
  const [widgetEditorOpen, setWidgetEditorOpen] = useState(false);

  // Project creation & file addition
  const [newProjName, setNewProjName] = useState('');
  const [selectedTplId, setSelectedTplId] = useState(WORKSPACE_PROJECT_TEMPLATES[0].id);
  const [newFilePath, setNewFilePath] = useState('');
  const [zipStatus, setZipStatus] = useState<string | null>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  // Notes, Tasks, Bookmarks state
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [taskText, setTaskText] = useState('');
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [savedTitle, setSavedTitle] = useState('');
  const [savedKind, setSavedKind] = useState<'sql' | 'api' | 'snippet' | 'tool'>('snippet');
  const [savedPayload, setSavedPayload] = useState('');

  // Study Focus Timer
  const [timerSeconds, setTimerSeconds] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          onChangeWorkspaceState((s) => ({
            ...s,
            studyMinutesTotal: s.studyMinutesTotal + 25,
          }));
          return 25 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning, onChangeWorkspaceState]);

  // Health & Capability filter
  const [tierFilter, setTierFilter] = useState<CapabilityTier | 'all'>('all');
  const [capSearch, setCapSearch] = useState('');
  const [browserProbe, setBrowserProbe] = useState(() => probeBrowserCapabilities());

  // Storage & OPFS inspector
  const [storageReport, setStorageReport] = useState<StorageUsageReport | null>(null);
  const [opfsStatus, setOpfsStatus] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [storageNotice, setStorageNotice] = useState<string | null>(null);

  // Connections live probe
  const [githubRepoInput, setGithubRepoInput] = useState('vercel/next.js');
  const [connTestStatus, setConnTestStatus] = useState<Record<string, string>>({});

  useEffect(() => {
    if (subTab === 'storage' || subTab === 'health') {
      void inspectBrowserStorage(workspaceState).then(setStorageReport);
    }
  }, [subTab, workspaceState]);

  const sortedWidgets = useMemo(
    () => [...workspaceState.widgets].sort((a, b) => a.order - b.order),
    [workspaceState.widgets]
  );

  const skillProfile = useMemo(
    () => computeSkillProfile(workspaceState, locale),
    [workspaceState, locale]
  );

  const filteredCapabilities = useMemo(() => {
    const q = capSearch.trim().toLowerCase();
    return PLATFORM_CAPABILITY_MATRIX.filter((c) => {
      if (tierFilter !== 'all' && c.tier !== tierFilter) return false;
      if (!q) return true;
      return (
        c.nameEn.toLowerCase().includes(q) ||
        c.nameHy.toLowerCase().includes(q) ||
        c.runtimeType.toLowerCase().includes(q) ||
        c.limitationNote.toLowerCase().includes(q)
      );
    });
  }, [tierFilter, capSearch]);

  const handleCreateWorkspace = () => {
    const clean = newWsName.trim();
    if (!clean) return;
    const id = `ws-${Date.now()}`;
    onChangeWorkspaceState((prev) => ({
      ...prev,
      activeWorkspaceId: id,
      workspaces: [
        ...prev.workspaces,
        {
          id,
          name: clean,
          mode: activeWorkspace?.mode ?? 'professional',
          activeProjectId: activeProject?.id ?? prev.projects[0]?.id ?? '',
          createdAt: Date.now(),
        },
      ],
    }));
    setNewWsName('');
    setNewWsOpen(false);
  };

  const handleCreateProject = () => {
    const tpl =
      WORKSPACE_PROJECT_TEMPLATES.find((t) => t.id === selectedTplId) ??
      WORKSPACE_PROJECT_TEMPLATES[0];
    const name = newProjName.trim() || `${tpl.name} (${workspaceState.projects.length + 1})`;
    const now = Date.now();
    const newProj: UnifiedProject = {
      id: `proj-${now}`,
      name,
      description: tpl.description,
      stack: tpl.stack,
      langId: tpl.langId,
      files: tpl.files.map((f) => ({ ...f, updatedAt: now })),
      notes: `Created from ${tpl.name} starter template.`,
      updatedAt: now,
    };
    onChangeWorkspaceState((prev) => ({
      ...prev,
      projects: [newProj, ...prev.projects],
      workspaces: prev.workspaces.map((w) =>
        w.id === prev.activeWorkspaceId ? { ...w, activeProjectId: newProj.id } : w
      ),
    }));
    setNewProjName('');
  };

  const handleAddFileToProject = () => {
    const clean = newFilePath.trim().replace(/^\/+/, '');
    if (!clean || !activeProject) return;
    const now = Date.now();
    onChangeWorkspaceState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== activeProject.id) return p;
        if (p.files.some((f) => f.path === clean)) return p;
        return {
          ...p,
          updatedAt: now,
          files: [
            ...p.files,
            { path: clean, content: `// ${clean} — Created in PROSCHOOL Workspace\n`, updatedAt: now },
          ],
        };
      }),
    }));
    setNewFilePath('');
  };

  const handleDownloadProjectZip = () => {
    if (!activeProject) return;
    const bytes = buildZipArchive(activeProject.files);
    const ab = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const blob = new Blob([ab], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'project'}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setZipStatus(`Exported ${activeProject.files.length} files to .zip archive.`);
  };

  const handleImportZipFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const entries = parseZipArchive(new Uint8Array(buf));
      if (entries.length === 0) {
        setZipStatus('No readable files found in ZIP archive.');
        return;
      }
      const now = Date.now();
      const imported: UnifiedProject = {
        id: `proj-zip-${now}`,
        name: file.name.replace(/\.zip$/i, ''),
        description: `Imported locally from ${file.name} (${entries.length} files).`,
        stack: 'Imported ZIP Archive',
        langId: entries.some((f) => f.path.endsWith('.py'))
          ? 'python'
          : entries.some((f) => f.path.endsWith('.sql'))
            ? 'sql'
            : 'html',
        files: entries.map((f) => ({ path: f.path, content: f.content, updatedAt: now })),
        notes: 'Imported directly in browser using pure-TS PKZIP parser.',
        updatedAt: now,
      };
      onChangeWorkspaceState((prev) => ({
        ...prev,
        projects: [imported, ...prev.projects],
        workspaces: prev.workspaces.map((w) =>
          w.id === prev.activeWorkspaceId ? { ...w, activeProjectId: imported.id } : w
        ),
      }));
      setZipStatus(`Imported "${imported.name}" (${entries.length} files).`);
    } catch {
      setZipStatus('Failed to parse ZIP file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportFullBackup = () => {
    const json = JSON.stringify(workspaceState, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `proschool-workspace-backup-${new Date().toISOString().slice(0, 10)}.proschool.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStorageNotice('Exported full .proschool.json workspace backup.');
  };

  const handleImportFullBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as UnifiedWorkspaceState;
      if (!parsed || parsed.schemaVersion !== 1 || !Array.isArray(parsed.projects)) {
        setStorageNotice('Invalid .proschool.json schema. Restore aborted without overwriting state.');
        return;
      }
      onChangeWorkspaceState(parsed);
      setStorageNotice(`Restored ${parsed.projects.length} projects and workspace settings.`);
    } catch {
      setStorageNotice('Malformed JSON backup file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleClearCaches = async () => {
    try {
      if (typeof caches !== 'undefined') {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      const freshReport = await inspectBrowserStorage(workspaceState);
      setStorageReport(freshReport);
      setStorageNotice('Cleared Service Worker HTTP caches. Your IndexedDB projects were preserved.');
    } catch {
      setStorageNotice('Cache cleanup unavailable in current browser context.');
    }
  };

  const handleSyncOpfs = async () => {
    if (!activeProject) return;
    const res = await syncProjectToOpfs(activeProject);
    setOpfsStatus(
      res.ok
        ? `Synced ${res.filesWritten} file(s) of "${activeProject.name}" into browser OPFS directory.`
        : `OPFS note: ${res.error}`
    );
  };

  const testExternalConnection = async (connId: string, service: string, endpoint: string) => {
    setConnTestStatus((prev) => ({ ...prev, [connId]: 'Testing endpoint...' }));
    try {
      if (service === 'github') {
        const cleanRepo = githubRepoInput.trim().replace(/^\/+|\/+$/g, '') || 'vercel/next.js';
        const res = await fetch(`https://api.github.com/repos/${cleanRepo}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          full_name: string;
          stargazers_count: number;
          language: string;
        };
        setConnTestStatus((prev) => ({
          ...prev,
          [connId]: `Connected: ${data.full_name} · ${data.language ?? 'Mixed'} · ${data.stargazers_count.toLocaleString()} stars`,
        }));
      } else if (service === 'ollama') {
        const url = `${endpoint.replace(/\/+$/, '')}/api/tags`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as { models?: { name: string }[] };
        const names = data.models?.map((m) => m.name).slice(0, 4).join(', ') || 'No models pulled yet';
        setConnTestStatus((prev) => ({
          ...prev,
          [connId]: `Ollama online · Models: ${names}`,
        }));
      } else {
        setConnTestStatus((prev) => ({
          ...prev,
          [connId]: `Saved profile endpoint (${endpoint}). Invoke explicitly inside BYOK Copilot or AweShell Localhost mode.`,
        }));
      }
    } catch (err) {
      setConnTestStatus((prev) => ({
        ...prev,
        [connId]: `Unreachable (${err instanceof Error ? err.message : 'CORS / offline'}). Verify local service or CORS headers.`,
      }));
    }
  };

  const renderWidget = (id: DashboardWidgetId) => {
    switch (id) {
      case 'projects':
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {isHy ? 'Միասնական Նախագծեր' : 'Unified Workspace Projects'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {workspaceState.projects.length} local projects · Synced with IDE Studio, BYOK Copilot &amp; ZIP Archive
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip"
                  onChange={(e) => void handleImportZipFile(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => zipInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import ZIP</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadProjectZip}
                  disabled={!activeProject}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                >
                  <FileArchive className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Export ZIP</span>
                </button>
                {activeProject && (
                  <button
                    type="button"
                    data-testid="workspace-open-ide-btn"
                    onClick={() => onOpenProjectInIde(activeProject)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open in IDE</span>
                  </button>
                )}
              </div>
            </div>

            {zipStatus && (
              <div className="mb-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 font-mono text-xs text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                {zipStatus}
              </div>
            )}

            {/* Create new project from template */}
            <div className="mb-4 grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-950">
              <input
                type="text"
                aria-label="New project name"
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                placeholder={isHy ? 'Նոր նախագծի անուն...' : 'New project name...'}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-5 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <select
                aria-label="Starter template"
                value={selectedTplId}
                onChange={(e) => setSelectedTplId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 sm:col-span-5 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              >
                {WORKSPACE_PROJECT_TEMPLATES.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.name} ({tpl.stack})
                  </option>
                ))}
              </select>
              <button
                type="button"
                data-testid="workspace-create-project-btn"
                onClick={handleCreateProject}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-2 dark:bg-emerald-700"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Create</span>
              </button>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {workspaceState.projects.map((proj) => {
                const isSelected = proj.id === activeProject?.id;
                return (
                  <div
                    key={proj.id}
                    className={`rounded-lg border p-3.5 transition-colors ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50/40 dark:border-emerald-600 dark:bg-emerald-950/30'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onChangeWorkspaceState((prev) => ({
                            ...prev,
                            workspaces: prev.workspaces.map((w) =>
                              w.id === prev.activeWorkspaceId ? { ...w, activeProjectId: proj.id } : w
                            ),
                          }))
                        }
                        className="text-left"
                      >
                        <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                          {proj.name}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {proj.stack} · {proj.files.length} files
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenProjectInIde(proj)}
                        className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                      >
                        IDE →
                      </button>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{proj.description}</p>
                  </div>
                );
              })}
            </div>

            {/* Active project files + quick add file */}
            {activeProject && (
              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Active Files in &ldquo;{activeProject.name}&rdquo;
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      aria-label="New project file path"
                      value={newFilePath}
                      onChange={(e) => setNewFilePath(e.target.value)}
                      placeholder="src/utils.ts"
                      className="w-36 rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={handleAddFileToProject}
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      + File
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {activeProject.files.map((f) => (
                    <button
                      key={f.path}
                      type="button"
                      onClick={() => onOpenProjectInIde(activeProject, f.path)}
                      className="inline-flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                    >
                      <FolderOpen className="h-3 w-3 text-amber-500" aria-hidden="true" />
                      <span>{f.path}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );

      case 'recent-files':
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isHy ? 'Վերջին Ֆայլեր' : 'Recent Files'}
            </h2>
            <div className="mt-3 space-y-2">
              {workspaceState.recentFiles.slice(0, 6).map((rf, idx) => (
                <button
                  key={`${rf.projectId}-${rf.path}-${idx}`}
                  type="button"
                  onClick={() => {
                    const targetProj =
                      workspaceState.projects.find((p) => p.id === rf.projectId) ?? activeProject;
                    if (targetProj) onOpenProjectInIde(targetProj, rf.path);
                  }}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-left text-xs hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-950"
                >
                  <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                    {rf.projectName} · {rf.path}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {new Date(rf.openedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );

      case 'learning':
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {isHy ? 'Ակտիվ Կուրսեր և Նպատակներ' : 'Active Courses & Learning Goals'}
              </h2>
              <button
                type="button"
                onClick={() => onNavigateSection('learn')}
                className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Academy →
              </button>
            </div>
            <div className="mt-3 space-y-3">
              {workspaceState.goals.map((g) => (
                <div
                  key={g.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-900 dark:text-white">
                    <span>{g.title}</span>
                    <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                      {g.progressPercent}% · {(g.loggedMinutes / 60).toFixed(1)}/{g.targetHours}h
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{ width: `${Math.min(100, g.progressPercent)}%` }}
                    />
                  </div>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeWorkspaceState((prev) => ({
                          ...prev,
                          studyMinutesTotal: prev.studyMinutesTotal + 15,
                          goals: prev.goals.map((item) =>
                            item.id === g.id
                              ? {
                                  ...item,
                                  loggedMinutes: item.loggedMinutes + 15,
                                  progressPercent: Math.min(100, item.progressPercent + 5),
                                }
                              : item
                          ),
                        }))
                      }
                      className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    >
                      +15m Progress
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'notes-tasks':
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isHy ? 'Նշումներ և Առաջադրանքներ' : 'Engineering Notes & Tasks'}
            </h2>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {/* Notes */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Notes</div>
                <div className="flex flex-col gap-1.5">
                  <input
                    type="text"
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder="Note title..."
                    className="rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={noteBody}
                      onChange={(e) => setNoteBody(e.target.value)}
                      placeholder="Technical note detail..."
                      className="flex-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!noteTitle.trim() && !noteBody.trim()) return;
                        onChangeWorkspaceState((prev) => ({
                          ...prev,
                          notes: [
                            {
                              id: `note-${Date.now()}`,
                              title: noteTitle.trim() || 'Untitled Note',
                              body: noteBody.trim(),
                              updatedAt: Date.now(),
                            },
                            ...prev.notes,
                          ],
                        }));
                        setNoteTitle('');
                        setNoteBody('');
                      }}
                      className="rounded bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white dark:bg-emerald-700"
                    >
                      Save
                    </button>
                  </div>
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {workspaceState.notes.map((n) => (
                    <div
                      key={n.id}
                      className="flex items-start justify-between gap-2 rounded border border-slate-200 bg-slate-50 p-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-400">{n.body}</div>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete note"
                        onClick={() =>
                          onChangeWorkspaceState((prev) => ({
                            ...prev,
                            notes: prev.notes.filter((x) => x.id !== n.id),
                          }))
                        }
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tasks */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">Tasks</div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={taskText}
                    onChange={(e) => setTaskText(e.target.value)}
                    placeholder="Add action item..."
                    className="flex-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <select
                    aria-label="Task priority"
                    value={taskPriority}
                    onChange={(e) => setTaskPriority(e.target.value as 'low' | 'medium' | 'high')}
                    className="rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="high">High</option>
                    <option value="medium">Med</option>
                    <option value="low">Low</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!taskText.trim()) return;
                      onChangeWorkspaceState((prev) => ({
                        ...prev,
                        tasks: [
                          {
                            id: `task-${Date.now()}`,
                            text: taskText.trim(),
                            done: false,
                            priority: taskPriority,
                            createdAt: Date.now(),
                          },
                          ...prev.tasks,
                        ],
                      }));
                      setTaskText('');
                    }}
                    className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Add
                  </button>
                </div>
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {workspaceState.tasks.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <label className="flex flex-1 cursor-pointer items-center gap-2">
                        <input
                          type="checkbox"
                          checked={t.done}
                          onChange={() =>
                            onChangeWorkspaceState((prev) => ({
                              ...prev,
                              tasks: prev.tasks.map((x) =>
                                x.id === t.id ? { ...x, done: !x.done } : x
                              ),
                            }))
                          }
                          className="accent-emerald-600"
                        />
                        <span className={t.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'}>
                          {t.text}
                        </span>
                      </label>
                      <span className="font-mono text-[10px] uppercase text-slate-500">
                        {t.priority}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        );

      case 'saved-items':
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isHy ? 'Պահպանված SQL, API և Կոդեր' : 'Saved SQL Queries, API Requests & Snippets'}
            </h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-12">
              <select
                aria-label="Bookmark category"
                value={savedKind}
                onChange={(e) => setSavedKind(e.target.value as 'sql' | 'api' | 'snippet' | 'tool')}
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs sm:col-span-3 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              >
                <option value="sql">SQL</option>
                <option value="api">API</option>
                <option value="snippet">Snippet</option>
                <option value="tool">Tool</option>
              </select>
              <input
                type="text"
                value={savedTitle}
                onChange={(e) => setSavedTitle(e.target.value)}
                placeholder="Bookmark title..."
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 text-xs sm:col-span-4 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <input
                type="text"
                value={savedPayload}
                onChange={(e) => setSavedPayload(e.target.value)}
                placeholder="Payload / Query / URL..."
                className="rounded border border-slate-300 bg-slate-50 px-2 py-1 font-mono text-xs sm:col-span-3 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
              <button
                type="button"
                onClick={() => {
                  if (!savedTitle.trim() || !savedPayload.trim()) return;
                  onChangeWorkspaceState((prev) => ({
                    ...prev,
                    savedItems: [
                      {
                        id: `saved-${Date.now()}`,
                        kind: savedKind,
                        title: savedTitle.trim(),
                        payload: savedPayload.trim(),
                        createdAt: Date.now(),
                      },
                      ...prev.savedItems,
                    ],
                  }));
                  setSavedTitle('');
                  setSavedPayload('');
                }}
                className="rounded bg-slate-900 px-2 py-1 text-xs font-semibold text-white sm:col-span-2 dark:bg-emerald-700"
              >
                Save
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {workspaceState.savedItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                      <Bookmark className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                      <span>{item.title}</span>
                      <span className="font-mono text-[10px] uppercase text-slate-500">· {item.kind}</span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {item.payload}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(item.payload)}
                    className="rounded border border-slate-300 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
                  >
                    Copy
                  </button>
                </div>
              ))}
            </div>
          </div>
        );

      case 'skills':
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isHy ? 'Հմտությունների Պրոֆիլ և Քայլեր' : 'Skill Profile & Recommended Next Steps'}
            </h2>
            <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[10px] text-slate-500 uppercase">Tracks Active</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {skillProfile.languagesKnown.length}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[10px] text-slate-500 uppercase">Projects</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-slate-900 dark:text-white">
                  {skillProfile.projectsCount}
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950">
                <div className="text-[10px] text-slate-500 uppercase">Study Hours</div>
                <div className="mt-0.5 text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  {skillProfile.studyHours}h
                </div>
              </div>
            </div>
            <div className="mt-3 text-xs text-slate-600 dark:text-slate-300">
              <strong>Strengths:</strong> {skillProfile.languagesKnown.join(', ').toUpperCase()}
            </div>
            <ul className="mt-2 space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {skillProfile.nextSteps.map((step, i) => (
                <li key={i} className="flex items-center gap-1.5">
                  <Sparkles className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
          </div>
        );

      case 'timer': {
        const mins = Math.floor(timerSeconds / 60);
        const secs = timerSeconds % 60;
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isHy ? 'Ուսուցման Ժամանակաչափ' : 'Focus Time Tracker'}
            </h2>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950">
              <div>
                <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </div>
                <div className="text-[11px] text-slate-500 tabular-nums">
                  Total logged: {workspaceState.studyMinutesTotal} mins
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTimerRunning((r) => !r)}
                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{timerRunning ? 'Pause' : 'Start Focus'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setTimerSeconds(25 * 60);
                  }}
                  aria-label="Reset timer"
                  className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      }

      case 'health':
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {isHy ? 'Միջավայրի Առողջության Ամփոփում' : 'Environment Health Summary'}
              </h2>
              <button
                type="button"
                onClick={() => setSubTab('health')}
                className="text-xs font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                Full Diagnostics →
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-xs sm:grid-cols-4">
              <div className="rounded border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-slate-500">IndexedDB:</span>{' '}
                <strong className={browserProbe.indexedDB ? 'text-emerald-600' : 'text-rose-500'}>
                  {browserProbe.indexedDB ? 'READY' : 'OFF'}
                </strong>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-slate-500">Web Worker:</span>{' '}
                <strong className={browserProbe.webWorker ? 'text-emerald-600' : 'text-rose-500'}>
                  {browserProbe.webWorker ? 'READY' : 'OFF'}
                </strong>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-slate-500">WebCrypto:</span>{' '}
                <strong className={browserProbe.webCrypto ? 'text-emerald-600' : 'text-rose-500'}>
                  {browserProbe.webCrypto ? 'READY' : 'OFF'}
                </strong>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2 dark:border-slate-800 dark:bg-slate-950">
                <span className="text-slate-500">OPFS:</span>{' '}
                <strong className={browserProbe.opfs ? 'text-emerald-600' : 'text-amber-600'}>
                  {browserProbe.opfs ? 'READY' : 'FALLBACK'}
                </strong>
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      {/* Header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
        <div className="max-w-2xl">
          <div className="font-mono text-xs font-medium text-emerald-700 dark:text-emerald-400">
            LOCAL-FIRST ENGINEERING OS · INDEXEDDB + OPFS + HONEST CAPABILITY MATRIX
          </div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isHy ? 'Միասնական Աշխատատեղ և Առողջության Կենտրոն' : 'Unified Workspace & Diagnostics Center'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
            {isHy
              ? 'Միավորված նախագծեր, 5 աշխատանքային ռեժիմ, ZIP/OPFS պահուստավորում, ֆունկցիոնալության իրական 5 մակարդակ և արտաքին կապեր՝ առանց սերվերի։'
              : 'Synced browser-first engineering workspace, 5 adaptive modes, pure-TS ZIP & JSON backup, transparent 5-tier capability honesty, and external BYOK/API connectors.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Workspace tabs">
          {(
            [
              ['dashboard', isHy ? 'Աշխատատեղ' : 'Dashboard & Projects', Layers],
              ['health', isHy ? 'Առողջություն' : 'Health & Capabilities', Activity],
              ['storage', isHy ? 'Պահեստ և PWA' : 'Storage & Offline', HardDrive],
              ['connections', isHy ? 'Արտաքին Կապեր' : 'External Connections', Link2],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={subTab === id}
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === id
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

      {/* SUBTAB 1: DASHBOARD & UNIFIED PROJECTS */}
      {subTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Workspace Profile + Mode Selector Strip */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300" htmlFor="ws-select">
                  Workspace:
                </label>
                <select
                  id="ws-select"
                  value={workspaceState.activeWorkspaceId}
                  onChange={(e) =>
                    onChangeWorkspaceState((prev) => ({
                      ...prev,
                      activeWorkspaceId: e.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {workspaceState.workspaces.map((ws) => (
                    <option key={ws.id} value={ws.id}>
                      {ws.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setNewWsOpen((v) => !v)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
                >
                  + New Workspace
                </button>
              </div>

              <button
                type="button"
                onClick={() => setWidgetEditorOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
              >
                <Clock className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>{widgetEditorOpen ? 'Hide Layout Editor' : 'Customize Widgets'}</span>
              </button>
            </div>

            {newWsOpen && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <input
                  type="text"
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder="Workspace name (e.g. Security Audit Lab)..."
                  className="flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <button
                  type="button"
                  onClick={handleCreateWorkspace}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Create Workspace
                </button>
              </div>
            )}

            {/* 5 Workspace Mode Presets */}
            <div className="mt-4 grid gap-2 sm:grid-cols-5">
              {(Object.keys(WORKSPACE_MODE_META) as WorkspaceMode[]).map((modeId) => {
                const meta = WORKSPACE_MODE_META[modeId];
                const isSelected = activeWorkspace?.mode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    data-testid={`ws-mode-${modeId}`}
                    onClick={() =>
                      onChangeWorkspaceState((prev) => applyWorkspaceModePreset(prev, modeId))
                    }
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-200'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-bold">{isHy ? meta.labelHy : meta.labelEn}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">
                      {isHy ? meta.descHy : meta.descEn}
                    </div>
                  </button>
                );
              })}
            </div>

            {widgetEditorOpen && (
              <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Show, Hide &amp; Reorder Dashboard Widgets
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {sortedWidgets.map((w, idx) => (
                    <div
                      key={w.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs dark:border-slate-800 dark:bg-slate-950"
                    >
                      <span className={w.visible ? 'font-medium text-slate-900 dark:text-white' : 'text-slate-400'}>
                        {isHy ? w.titleHy : w.titleEn}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Move ${w.titleEn} up`}
                          disabled={idx === 0}
                          onClick={() =>
                            onChangeWorkspaceState((prev) => ({
                              ...prev,
                              widgets: reorderDashboardWidget(prev.widgets, w.id, 'up'),
                            }))
                          }
                          className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move ${w.titleEn} down`}
                          disabled={idx === sortedWidgets.length - 1}
                          onClick={() =>
                            onChangeWorkspaceState((prev) => ({
                              ...prev,
                              widgets: reorderDashboardWidget(prev.widgets, w.id, 'down'),
                            }))
                          }
                          className="rounded p-1 text-slate-500 hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Toggle ${w.titleEn}`}
                          onClick={() =>
                            onChangeWorkspaceState((prev) => ({
                              ...prev,
                              widgets: toggleDashboardWidget(prev.widgets, w.id),
                            }))
                          }
                          className="rounded p-1 text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          {w.visible ? <Eye className="h-3.5 w-3.5 text-emerald-600" /> : <EyeOff className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Visible Dashboard Widgets rendered in user's configured order */}
          <div className="space-y-5">
            {sortedWidgets
              .filter((w) => w.visible)
              .map((w) => (
                <div key={w.id}>{renderWidget(w.id)}</div>
              ))}
          </div>
        </div>
      )}

      {/* SUBTAB 2: ENVIRONMENT HEALTH & HONEST 5-TIER CAPABILITY MATRIX */}
      {subTab === 'health' && (
        <div className="space-y-6">
          {/* Live Browser Compatibility Check */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {isHy ? 'Բրաուզերի API Համատեղելիության Ստուգում' : 'Live Browser Compatibility Probe'}
                </h2>
                <p className="font-mono text-[11px] text-slate-500">
                  Checked at {new Date(browserProbe.checkedAt).toLocaleTimeString()}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBrowserProbe(probeBrowserCapabilities())}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Re-Probe Browser</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
              {(
                [
                  ['IndexedDB', browserProbe.indexedDB],
                  ['OPFS Storage', browserProbe.opfs],
                  ['File System Access', browserProbe.fileSystemAccess],
                  ['Service Worker', browserProbe.serviceWorker],
                  ['Web Worker', browserProbe.webWorker],
                  ['WebAssembly', browserProbe.webAssembly],
                  ['WebCrypto API', browserProbe.webCrypto],
                  ['WebRTC DataChannel', browserProbe.webRTC],
                  ['BroadcastChannel', browserProbe.broadcastChannel],
                  ['WebGL / 2D Canvas', browserProbe.webGL],
                  ['WebGPU', browserProbe.webGPU],
                  ['WebSerial / WebUSB', browserProbe.webSerial || browserProbe.webUSB],
                ] as const
              ).map(([label, supported]) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs dark:border-slate-800 dark:bg-slate-950"
                >
                  <span className="text-slate-700 dark:text-slate-300">{label}</span>
                  <span className={supported ? 'font-bold text-emerald-600' : 'text-amber-600'}>
                    {supported ? 'OK' : 'N/A'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* 5-Tier Capability Registry */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Honest 5-Tier Capability Registry (Zero Fake Marketing)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every tool and lab discloses whether it executes natively in browser, hits browser limits, needs BYOK, or models concepts as educational simulation.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  value={capSearch}
                  onChange={(e) => setCapSearch(e.target.value)}
                  placeholder="Filter capabilities..."
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                />
                <select
                  aria-label="Filter capability tier"
                  value={tierFilter}
                  onChange={(e) =>
                    setTierFilter(e.target.value === 'all' ? 'all' : (Number(e.target.value) as CapabilityTier))
                  }
                  className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value="all">All 5 Tiers</option>
                  {([1, 2, 3, 4, 5] as CapabilityTier[]).map((t) => (
                    <option key={t} value={t}>
                      Tier {t}: {CAPABILITY_TIERS[t].labelEn}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredCapabilities.map((entry) => {
                const info = CAPABILITY_TIERS[entry.tier];
                return (
                  <div
                    key={entry.id}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {isHy ? entry.nameHy : entry.nameEn}
                      </div>
                      <span className={`font-mono text-xs font-semibold ${TIER_TEXT_TONE[entry.tier]}`}>
                        Tier {entry.tier} · {isHy ? info.labelHy : info.labelEn}
                      </span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-500">
                      Runtime: {entry.runtimeType} · Section: {entry.section}
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{entry.limitationNote}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Execution Profiles */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-3 font-display text-sm font-bold text-slate-900 dark:text-white">
              Multi-Mode Execution Profiles
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {EXECUTION_PROFILES.map((prof) => (
                <div
                  key={prof.id}
                  className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-xs font-bold text-slate-900 dark:text-white">
                      {prof.name}
                    </span>
                    <span className={`font-mono text-[11px] font-semibold ${TIER_TEXT_TONE[prof.tier]}`}>
                      Tier {prof.tier}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{prof.description}</p>
                  <div className="mt-1.5 font-mono text-[11px] text-slate-500">Limits: {prof.limits}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: STORAGE, BACKUP & OFFLINE CACHE MANAGER */}
      {subTab === 'storage' && (
        <div className="space-y-6">
          {storageNotice && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200">
              {storageNotice}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Database className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Unified Projects Payload</span>
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatBytes(storageReport?.projectsBytes ?? 0)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <HardDrive className="h-4 w-4 text-sky-600" aria-hidden="true" />
                <span>LocalStorage Used</span>
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatBytes(storageReport?.localStorageBytes ?? 0)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Cpu className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                <span>Origin Storage Estimate</span>
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {formatBytes(storageReport?.usageBytes ?? null)} / {formatBytes(storageReport?.quotaBytes ?? null)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Globe className="h-4 w-4 text-violet-600" aria-hidden="true" />
                <span>Offline SW Caches</span>
              </div>
              <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white">
                {storageReport?.cacheNames.length ?? 0} caches
              </div>
            </div>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Full Workspace Backup & Restore */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                Full Workspace Backup &amp; Portability (.proschool.json)
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                Export all projects, notes, tasks, learning goals, saved queries, and external connection configs as one portable JSON archive. Restoring validates schema integrity first.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportFullBackup}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Export .proschool.json</span>
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept=".json,.proschool.json"
                  onChange={(e) => void handleImportFullBackup(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Restore Backup</span>
                </button>
              </div>
            </div>

            {/* OPFS & Manual Cache Control */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                OPFS File Sync &amp; Manual Cache Controls
              </h2>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                User data is never deleted silently. Sync active project files to Origin Private File System or manually clear offline HTTP caches.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleSyncOpfs()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sync Active Project to OPFS</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleClearCaches()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-amber-500 dark:border-slate-700 dark:text-slate-200"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear SW Offline Cache</span>
                </button>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-300"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Workspace</span>
                  </button>
                ) : (
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeWorkspaceState(createInitialUnifiedWorkspace());
                        setConfirmReset(false);
                        setStorageNotice('Workspace reset cleanly to default initial state.');
                      }}
                      className="rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white"
                    >
                      Confirm Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs text-slate-600 dark:border-slate-700 dark:text-slate-300"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              {opfsStatus && (
                <div className="mt-3 rounded bg-slate-100 px-3 py-2 font-mono text-[11px] text-slate-800 dark:bg-slate-950 dark:text-emerald-300">
                  {opfsStatus}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 4: EXTERNAL CONNECTIONS CENTER */}
      {subTab === 'connections' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <strong>Security &amp; Static Browser Reality:</strong> Connections below communicate directly from your browser or talk to a daemon running on your own machine (`localhost`). Credentials entered are never sent to PROSCHOOL telemetry servers, and raw TCP databases (like Postgres port 5432) require a local HTTP/WebSocket bridge.
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {workspaceState.externalConnections.map((conn) => (
              <div
                key={conn.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                      {conn.label}
                    </h2>
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                      <input
                        type="checkbox"
                        checked={conn.enabled}
                        onChange={() =>
                          onChangeWorkspaceState((prev) => ({
                            ...prev,
                            externalConnections: prev.externalConnections.map((item) =>
                              item.id === conn.id ? { ...item, enabled: !item.enabled } : item
                            ),
                          }))
                        }
                        className="accent-emerald-600"
                      />
                      <span>{conn.enabled ? 'Enabled' : 'Disabled'}</span>
                    </label>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{conn.notes}</p>

                  <label className="mt-3 block text-[11px] font-medium text-slate-500">
                    Endpoint URL
                    <input
                      type="text"
                      value={conn.endpoint}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChangeWorkspaceState((prev) => ({
                          ...prev,
                          externalConnections: prev.externalConnections.map((item) =>
                            item.id === conn.id ? { ...item, endpoint: val } : item
                          ),
                        }));
                      }}
                      className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </label>

                  {conn.service === 'github' && (
                    <label className="mt-2 block text-[11px] font-medium text-slate-500">
                      Test Public GitHub Repo (owner/repo)
                      <input
                        type="text"
                        value={githubRepoInput}
                        onChange={(e) => setGithubRepoInput(e.target.value)}
                        className="mt-1 w-full rounded border border-slate-300 bg-slate-50 px-2.5 py-1 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </label>
                  )}

                  <div className="mt-3 space-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <div>
                      <strong>Data shared:</strong> {conn.dataSharedSummary}
                    </div>
                    <div>
                      <strong>Limitation:</strong> {conn.limitationSummary}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => void testExternalConnection(conn.id, conn.service, conn.endpoint)}
                    className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                  >
                    Test / Verify
                  </button>
                  {connTestStatus[conn.id] && (
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                      {connTestStatus[conn.id]}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
