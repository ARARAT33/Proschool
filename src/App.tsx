import { useEffect, useMemo, useState } from 'react';
import { AiStudio } from './components/AiStudio';
import { AlgorithmArena } from './components/AlgorithmArena';
import { BooksLibrary } from './components/BooksLibrary';
import { CybersecurityLab } from './components/CybersecurityLab';
import { EcosystemHub, type EcosystemSubTab } from './components/EcosystemHub';
import { EcosystemMegaDrawer } from './components/EcosystemMegaDrawer';
import { EmbedVault } from './components/EmbedVault';
import { HeaderNav } from './components/HeaderNav';
import { InnovationLab, type LabTab } from './components/InnovationLab';
import { LearningCenter } from './components/LearningCenter';
import { MegaFooter } from './components/MegaFooter';
import { OfflineIndicator } from './components/OfflineIndicator';
import { P2PCollabStudio } from './components/P2PCollabStudio';
import { PlaygroundStudio } from './components/PlaygroundStudio';
import { SearchModal } from './components/SearchModal';
import { TerminalDrawer } from './components/TerminalDrawer';
import { ToolsHub } from './components/ToolsHub';
import { UiCustomizerDrawer } from './components/UiCustomizerDrawer';
import { WorkspaceCenter, type WorkspaceSubTab } from './components/WorkspaceCenter';
import { ENGINEERING_BOOKS_CATALOG } from './data/booksCatalog';
import { LANGUAGES_CATALOG } from './data/languagesCatalog';
import { EMBED_VAULT_PACKAGES, SECURITY_MODULES } from './data/securityAndEmbeds';
import { TOOLS_CATALOG } from './data/toolsCatalog';
import type {
  EcosystemMenuItem,
  PlatformLocale,
  PlatformSection,
  ProgrammingLanguage,
  SearchHit,
  UiPreferences,
} from './types/proschool';
import { AI_CURRICULUM_MODULES } from './utils/aiStudioEngine';
import { ARENA_PROBLEMS } from './utils/arenaEngine';
import {
  handleMcpJsonRpc,
  MCP_PROTOCOL_VERSION,
  PROSCHOOL_MCP_TOOLS,
} from './utils/mcpEngine';
import type { ShellSiteAction } from './utils/terminalEngine';
import {
  applyUiPreferencesToDocument,
  parseUiPreferences,
  togglePinnedMenuId,
  UI_PREFS_STORAGE_KEY,
} from './utils/uiPreferences';
import {
  loadWorkspaceFromIndexedDb,
  loadWorkspaceLocalSync,
  saveWorkspaceToIndexedDb,
  type UnifiedProject,
  type UnifiedWorkspaceState,
} from './utils/workspaceEngine';

declare global {
  interface Window {
    PROSCHOOL_MCP?: {
      protocolVersion: string;
      serverName: string;
      mcpUrl: string;
      tools: typeof PROSCHOOL_MCP_TOOLS;
      callRpc: (request: { jsonrpc?: '2.0'; id?: string | number; method: string; params?: Record<string, unknown> }) => ReturnType<typeof handleMcpJsonRpc>;
    };
    __PROSCHOOL_LAST_MCP_URL_RESULT?: unknown;
  }
}

export default function App() {
  const [activeSection, setActiveSection] = useState<PlatformSection>('learn');
  const [selectedLangId, setSelectedLangId] = useState<string | null>(null);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(null);
  const [selectedToolId, setSelectedToolId] = useState<string | null>(TOOLS_CATALOG[0]?.id ?? null);
  const [selectedSecId, setSelectedSecId] = useState<string | null>(null);
  const [selectedEmbedId, setSelectedEmbedId] = useState<string | null>('aweconnect-fonts');
  const [selectedArenaId, setSelectedArenaId] = useState<string | null>(null);
  const [vaultSubTab, setVaultSubTab] = useState<'vault' | 'site-embed' | 'aweui'>('vault');
  const [ecosystemSubTab, setEcosystemSubTab] = useState<EcosystemSubTab>('builder');
  const [workspaceSubTab, setWorkspaceSubTab] = useState<WorkspaceSubTab>('dashboard');
  const [labInitialTab, setLabInitialTab] = useState<LabTab>('cloud');

  const [playgroundLangId, setPlaygroundLangId] = useState<string>('html');
  const [playgroundCode, setPlaygroundCode] = useState<string | undefined>(undefined);

  const [workspaceState, setWorkspaceState] = useState<UnifiedWorkspaceState>(() =>
    loadWorkspaceLocalSync()
  );

  const [searchOpen, setSearchOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [queuedShellCmd, setQueuedShellCmd] = useState<string | null>(null);
  const [customLanguages, setCustomLanguages] = useState<ProgrammingLanguage[]>([]);

  const [uiPreferences, setUiPreferences] = useState<UiPreferences>(() => {
    try {
      return parseUiPreferences(localStorage.getItem(UI_PREFS_STORAGE_KEY));
    } catch {
      return parseUiPreferences(null);
    }
  });

  const [locale, setLocale] = useState<PlatformLocale>(() => {
    try {
      const saved = localStorage.getItem('proschool_locale');
      return saved === 'hy' ? 'hy' : 'en';
    } catch {
      return 'en';
    }
  });

  const [highContrast, setHighContrast] = useState<boolean>(() => {
    try {
      return localStorage.getItem('proschool_high_contrast') === 'true';
    } catch {
      return false;
    }
  });

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('proschool_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    applyUiPreferencesToDocument(uiPreferences);
    try {
      localStorage.setItem(UI_PREFS_STORAGE_KEY, JSON.stringify(uiPreferences));
    } catch {
      // ignore storage failure
    }
  }, [uiPreferences]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('proschool_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage failure
    }
  }, [isDark]);

  useEffect(() => {
    document.documentElement.classList.toggle('high-contrast', highContrast);
    try {
      localStorage.setItem('proschool_high_contrast', String(highContrast));
    } catch {
      // ignore storage failure
    }
  }, [highContrast]);

  useEffect(() => {
    document.documentElement.lang = locale;
    try {
      localStorage.setItem('proschool_locale', locale);
    } catch {
      // ignore storage failure
    }
  }, [locale]);

  // Hydrate Unified Workspace asynchronously from IndexedDB and persist changes
  useEffect(() => {
    let active = true;
    void loadWorkspaceFromIndexedDb().then((stored) => {
      if (active && stored) {
        setWorkspaceState(stored);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void saveWorkspaceToIndexedDb(workspaceState);
    }, 150);
    return () => clearTimeout(timer);
  }, [workspaceState]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setTerminalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // WebMCP Universal Browser Bridge + Static /mcp Service Worker HTTP Endpoint
  useEffect(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://proschool.app';
    window.PROSCHOOL_MCP = {
      protocolVersion: MCP_PROTOCOL_VERSION,
      serverName: 'proschool-ecosystem-mcp',
      mcpUrl: `${origin}/mcp`,
      tools: PROSCHOOL_MCP_TOOLS,
      callRpc: (req) => handleMcpJsonRpc({ jsonrpc: '2.0', id: req.id ?? 1, method: req.method, params: req.params }),
    };

    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/mcp-sw.js', { scope: '/' }).catch(() => {
        // ignore SW registration failure in restricted sandboxes
      });
    }

    const onSwMcpBridge = async (e: MessageEvent) => {
      const payload = e.data;
      if (
        payload &&
        typeof payload === 'object' &&
        payload.channel === 'proschool-mcp-sw' &&
        payload.request &&
        e.ports?.[0]
      ) {
        const res = await handleMcpJsonRpc(payload.request);
        e.ports[0].postMessage(res);
      }
    };

    const onWebMcpMessage = async (e: MessageEvent) => {
      const payload = e.data;
      if (
        payload &&
        typeof payload === 'object' &&
        payload.channel === 'proschool-mcp' &&
        typeof payload.method === 'string'
      ) {
        const response = await handleMcpJsonRpc({
          jsonrpc: '2.0',
          id: payload.id ?? null,
          method: payload.method,
          params: payload.params,
        });
        const target = e.source as Window | null;
        if (target && typeof target.postMessage === 'function') {
          target.postMessage({ channel: 'proschool-mcp-response', ...response }, '*');
        } else {
          window.postMessage({ channel: 'proschool-mcp-response', ...response }, '*');
        }
      }
    };

    // URL Query MCP Gateway (?mcp_method=tools/list&mcp_tool=...&mcp_args=...)
    const params = new URLSearchParams(window.location.search);
    const mcpMethod = params.get('mcp_method');
    const openParam = params.get('open');
    if (openParam === 'mcp') {
      setEcosystemSubTab('mcp');
      setActiveSection('ecosystem');
    } else if (openParam === 'books') {
      setActiveSection('books');
    } else if (openParam === 'workspace') {
      setWorkspaceSubTab('dashboard');
      setActiveSection('workspace');
    } else if (openParam === 'health') {
      setWorkspaceSubTab('health');
      setActiveSection('workspace');
    } else if (openParam === 'cellkernel') {
      setLabInitialTab('cellkernel');
      setActiveSection('labs');
    }

    if (mcpMethod) {
      const mcpTool = params.get('mcp_tool');
      let parsedArgs: Record<string, unknown> = {};
      const rawArgs = params.get('mcp_args');
      if (rawArgs) {
        try {
          parsedArgs = JSON.parse(rawArgs) as Record<string, unknown>;
        } catch {
          parsedArgs = {};
        }
      }
      handleMcpJsonRpc({
        jsonrpc: '2.0',
        id: 'url-gateway',
        method: mcpMethod,
        params: mcpTool ? { name: mcpTool, arguments: parsedArgs } : parsedArgs,
      }).then((result) => {
        window.__PROSCHOOL_LAST_MCP_URL_RESULT = result;
      });
    }

    window.addEventListener('message', onWebMcpMessage);
    navigator.serviceWorker?.addEventListener('message', onSwMcpBridge);
    return () => {
      window.removeEventListener('message', onWebMcpMessage);
      navigator.serviceWorker?.removeEventListener('message', onSwMcpBridge);
    };
  }, []);

  const allLanguages = useMemo(
    () => (customLanguages.length > 0 ? [...customLanguages, ...LANGUAGES_CATALOG] : LANGUAGES_CATALOG),
    [customLanguages]
  );

  const searchCorpus = useMemo(
    () => ({
      languages: allLanguages,
      tools: TOOLS_CATALOG,
      embeds: EMBED_VAULT_PACKAGES,
      securityModules: SECURITY_MODULES,
      arenaProblems: ARENA_PROBLEMS,
      aiModules: AI_CURRICULUM_MODULES,
      books: ENGINEERING_BOOKS_CATALOG,
    }),
    [allLanguages]
  );

  const activeWorkspaceProfile = useMemo(
    () =>
      workspaceState.workspaces.find((w) => w.id === workspaceState.activeWorkspaceId) ??
      workspaceState.workspaces[0],
    [workspaceState.workspaces, workspaceState.activeWorkspaceId]
  );

  const activeUnifiedProject = useMemo(
    () =>
      workspaceState.projects.find((p) => p.id === activeWorkspaceProfile?.activeProjectId) ??
      workspaceState.projects[0],
    [workspaceState.projects, activeWorkspaceProfile?.activeProjectId]
  );

  const navigateSection = (section: PlatformSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenInPlayground = (code: string, langId = 'html') => {
    setPlaygroundLangId(langId);
    setPlaygroundCode(code);
    navigateSection('playground');
  };

  const handleOpenProjectInIde = (project: UnifiedProject, filePath?: string) => {
    const targetFile =
      (filePath ? project.files.find((f) => f.path === filePath) : null) ?? project.files[0];
    setWorkspaceState((prev) => ({
      ...prev,
      workspaces: prev.workspaces.map((w) =>
        w.id === prev.activeWorkspaceId ? { ...w, activeProjectId: project.id } : w
      ),
      recentFiles: targetFile
        ? [
            {
              projectId: project.id,
              projectName: project.name,
              path: targetFile.path,
              openedAt: Date.now(),
            },
            ...prev.recentFiles.filter(
              (rf) => !(rf.projectId === project.id && rf.path === targetFile.path)
            ),
          ].slice(0, 12)
        : prev.recentFiles,
    }));
    setPlaygroundLangId(project.langId || 'html');
    if (targetFile) setPlaygroundCode(targetFile.content);
    navigateSection('playground');
  };

  const handleApplyProjectFilePatch = (projectId: string, filePath: string, nextContent: string) => {
    const now = Date.now();
    setWorkspaceState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) => {
        if (p.id !== projectId) return p;
        const exists = p.files.some((f) => f.path === filePath);
        return {
          ...p,
          updatedAt: now,
          files: exists
            ? p.files.map((f) =>
                f.path === filePath ? { ...f, content: nextContent, updatedAt: now } : f
              )
            : [...p.files, { path: filePath, content: nextContent, updatedAt: now }],
        };
      }),
    }));
  };

  const handleSyncUnifiedProjectFiles = (
    projectId: string,
    files: { path: string; content: string }[]
  ) => {
    const now = Date.now();
    setWorkspaceState((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              updatedAt: now,
              files: files.map((f) => ({ ...f, updatedAt: now })),
            }
          : p
      ),
    }));
  };

  const handleSelectSearchHit = (hit: SearchHit) => {
    if (hit.section === 'learn') {
      setSelectedLangId(hit.targetId);
      navigateSection('learn');
    } else if (hit.section === 'ai') {
      navigateSection('ai');
    } else if (hit.section === 'arena') {
      setSelectedArenaId(hit.targetId);
      navigateSection('arena');
    } else if (hit.section === 'tools') {
      setSelectedToolId(hit.targetId);
      navigateSection('tools');
    } else if (hit.section === 'security') {
      setSelectedSecId(hit.targetId);
      navigateSection('security');
    } else if (hit.section === 'vault') {
      setSelectedEmbedId(hit.targetId);
      setVaultSubTab('vault');
      navigateSection('vault');
    } else if (hit.section === 'books') {
      setSelectedBookId(hit.targetId);
      navigateSection('books');
    } else if (hit.section === 'labs') {
      navigateSection('labs');
    } else if (hit.section === 'p2p') {
      navigateSection('p2p');
    } else if (hit.section === 'ecosystem') {
      navigateSection('ecosystem');
    }
  };

  const handleSelectMegaMenuItem = (item: EcosystemMenuItem) => {
    if (item.section === 'vault') {
      if (item.subTab === 'site-embed' || item.subTab === 'aweui' || item.subTab === 'vault') {
        setVaultSubTab(item.subTab);
      } else {
        setVaultSubTab('vault');
      }
    } else if (item.section === 'ecosystem' && item.subTab) {
      setEcosystemSubTab(item.subTab as EcosystemSubTab);
    } else if (item.section === 'labs' && item.title.toLowerCase().includes('cellkernel')) {
      setLabInitialTab('cellkernel');
    }
    navigateSection(item.section);
  };

  const handleShellSiteActions = (actions: ShellSiteAction[]) => {
    for (const action of actions) {
      if (action.type === 'navigate') {
        if (action.languageId) {
          setSelectedLangId(action.languageId);
        }
        if (action.subTab && action.section === 'ecosystem') {
          setEcosystemSubTab(action.subTab as EcosystemSubTab);
        } else if (action.subTab && action.section === 'workspace') {
          setWorkspaceSubTab(action.subTab as WorkspaceSubTab);
        } else if (action.subTab === 'cellkernel' && action.section === 'labs') {
          setLabInitialTab('cellkernel');
        }
        navigateSection(action.section);
      } else if (action.type === 'open-playground') {
        handleOpenInPlayground(action.code, action.languageId);
      } else if (action.type === 'set-theme') {
        setIsDark(action.isDark);
      } else if (action.type === 'set-contrast') {
        setHighContrast(action.enabled);
      } else if (action.type === 'set-locale') {
        setLocale(action.locale);
      } else if (action.type === 'set-accent') {
        setUiPreferences((prev) => ({ ...prev, accent: action.accent }));
      } else if (action.type === 'set-density') {
        setUiPreferences((prev) => ({ ...prev, density: action.density }));
      } else if (action.type === 'open-search') {
        setSearchOpen(true);
      } else if (action.type === 'open-mega-menu') {
        setMegaMenuOpen(true);
      } else if (action.type === 'open-customizer') {
        setCustomizerOpen(true);
      }
    }
  };

  const handleRegisterCustomLanguage = (spec: {
    name: string;
    ext: string;
    paradigm: string;
    sample: string;
  }) => {
    const cleanId = `custom-${spec.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;
    const newLang: ProgrammingLanguage = {
      id: cleanId,
      name: spec.name,
      shortCode: spec.ext.toUpperCase().slice(0, 4),
      category: 'automation',
      categoryLabel: 'Custom Registered Language',
      year: 2026,
      paradigm: spec.paradigm,
      difficulty: 'Intermediate',
      tagline: `${spec.name} (.${spec.ext}) — Registered in the PROSCHOOL Extensible Ecosystem`,
      description: `Added via the PROSCHOOL Extensible Language Registry (${spec.paradigm}).`,
      officialDownloadUrl: 'https://proschool.dev',
      repoUrl: 'https://github.com',
      docsUrl: 'https://developer.mozilla.org',
      packageManager: `${spec.ext}-pkg`,
      installCommand: `proschool install ${spec.ext}`,
      fileExtension: spec.ext,
      visualizerKind: 'memory-stack',
      runnerMode: 'script',
      executionSupport: 'live-runtime',
      lessons: Array.from({ length: 10 }, (_, idx) => ({
        id: `${cleanId}-lesson-${idx + 1}`,
        stepNumber: idx + 1,
        title: `${spec.name} · Step ${idx + 1} — Core Syntax & Structure`,
        durationMinutes: 8 + idx,
        summary: `Lesson ${idx + 1} of ${spec.name} with an interactive runnable example.`,
        explanation: `Step-by-step ${spec.name} engineering curriculum from zero to production readiness.`,
        keyPoints: ['Clean syntax fundamentals', 'Verified runnable snippet', 'Ready for live Code Studio execution'],
        starterCode: spec.sample,
        expectedOutputHint: 'Click Run Code to inspect live runtime output.',
        quizQuestion: `What is the standard file extension for ${spec.name}?`,
        quizOptions: [`.${spec.ext}`, '.txt', '.bin', '.xml'],
        quizCorrectIndex: 0,
        videoChapters: [
          {
            timeLabel: '00:00',
            title: `${spec.name} Overview`,
            caption: 'Preparing the runtime workspace and toolchain',
            codeHighlight: spec.sample.split('\n')[0] ?? spec.sample,
            visualState: 'Active',
            diagramNodes: ['Input', 'Parser', 'Output'],
          },
        ],
      })),
    };
    setCustomLanguages((prev) => [newLang, ...prev]);
  };

  return (
    <div id="top" className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderNav
        activeSection={activeSection}
        onSelectSection={navigateSection}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenMegaMenu={() => setMegaMenuOpen(true)}
        onOpenCustomizer={() => setCustomizerOpen(true)}
        terminalOpen={terminalOpen}
        onToggleTerminal={() => setTerminalOpen((o) => !o)}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'hy' ? 'en' : 'hy'))}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((h) => !h)}
      />

      <OfflineIndicator locale={locale} />

      <main className="flex-1">
        {activeSection === 'workspace' && (
          <WorkspaceCenter
            locale={locale}
            workspaceState={workspaceState}
            onChangeWorkspaceState={setWorkspaceState}
            onOpenProjectInIde={handleOpenProjectInIde}
            onNavigateSection={navigateSection}
            initialSubTab={workspaceSubTab}
          />
        )}

        {activeSection === 'learn' && (
          <LearningCenter
            languages={allLanguages}
            selectedLanguageId={selectedLangId}
            onSelectLanguage={setSelectedLangId}
            onOpenInPlayground={handleOpenInPlayground}
            onOpenSearch={() => setSearchOpen(true)}
            onNavigateSection={navigateSection}
            onOpenTerminal={() => setTerminalOpen(true)}
            onOpenLabTab={(tab) => {
              setLabInitialTab(tab);
              navigateSection('labs');
            }}
            onOpenMcp={() => {
              setEcosystemSubTab('mcp');
              navigateSection('ecosystem');
            }}
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            locale={locale}
          />
        )}

        {activeSection === 'ai' && (
          <AiStudio
            locale={locale}
            onOpenInPlayground={handleOpenInPlayground}
            activeProject={activeUnifiedProject}
            onApplyProjectFilePatch={handleApplyProjectFilePatch}
          />
        )}

        {activeSection === 'arena' && (
          <AlgorithmArena
            selectedProblemId={selectedArenaId}
            onOpenInPlayground={handleOpenInPlayground}
            locale={locale}
          />
        )}

        {activeSection === 'playground' && (
          <PlaygroundStudio
            languages={allLanguages}
            initialLanguageId={playgroundLangId}
            initialCode={playgroundCode}
            unifiedProjects={workspaceState.projects}
            activeUnifiedProjectId={activeUnifiedProject?.id}
            onSelectUnifiedProject={(projectId) =>
              setWorkspaceState((prev) => ({
                ...prev,
                workspaces: prev.workspaces.map((w) =>
                  w.id === prev.activeWorkspaceId ? { ...w, activeProjectId: projectId } : w
                ),
              }))
            }
            onSyncUnifiedProjectFiles={handleSyncUnifiedProjectFiles}
          />
        )}

        {activeSection === 'tools' && (
          <ToolsHub
            tools={TOOLS_CATALOG}
            selectedToolId={selectedToolId}
            onSelectTool={setSelectedToolId}
          />
        )}

        {activeSection === 'security' && (
          <CybersecurityLab selectedModuleId={selectedSecId} />
        )}

        {activeSection === 'vault' && (
          <EmbedVault
            selectedEmbedId={selectedEmbedId}
            initialTab={vaultSubTab}
            onOpenInPlayground={(snippet) => handleOpenInPlayground(snippet, 'html')}
          />
        )}

        {activeSection === 'labs' && (
          <InnovationLab
            initialTab={labInitialTab}
            onOpenInPlayground={handleOpenInPlayground}
          />
        )}

        {activeSection === 'books' && (
          <BooksLibrary
            locale={locale}
            initialBookId={selectedBookId}
            onOpenInPlayground={handleOpenInPlayground}
          />
        )}

        {activeSection === 'p2p' && (
          <P2PCollabStudio locale={locale} />
        )}

        {activeSection === 'ecosystem' && (
          <EcosystemHub
            initialSubTab={ecosystemSubTab}
            onOpenInPlayground={(code, langId) => handleOpenInPlayground(code, langId ?? 'html')}
            onRegisterCustomLanguage={handleRegisterCustomLanguage}
            locale={locale}
          />
        )}
      </main>

      <MegaFooter
        locale={locale}
        onNavigateSection={navigateSection}
        onSelectLanguage={(id) => {
          setSelectedLangId(id);
          navigateSection('learn');
        }}
        onSelectTool={(id) => {
          setSelectedToolId(id);
          navigateSection('tools');
        }}
        onSelectEmbed={(id) => {
          setSelectedEmbedId(id);
          setVaultSubTab('vault');
          navigateSection('vault');
        }}
        onOpenVaultSubTab={(tab) => {
          setVaultSubTab(tab);
          navigateSection('vault');
        }}
        onOpenEcosystemSubTab={(tab) => {
          setEcosystemSubTab(tab);
          navigateSection('ecosystem');
        }}
        onOpenTerminal={() => setTerminalOpen(true)}
        onOpenCloudLab={() => {
          setLabInitialTab('cloud');
          navigateSection('labs');
        }}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <SearchModal
        isOpen={searchOpen}
        onClose={() => setSearchOpen(false)}
        corpus={searchCorpus}
        onSelectHit={handleSelectSearchHit}
        locale={locale}
      />

      <EcosystemMegaDrawer
        isOpen={megaMenuOpen}
        onClose={() => setMegaMenuOpen(false)}
        onSelectMenuItem={handleSelectMegaMenuItem}
        locale={locale}
        pinnedMenuIds={uiPreferences.pinnedMenuIds}
        onTogglePin={(menuId) => setUiPreferences((prev) => togglePinnedMenuId(prev, menuId))}
        onRunQuickShellCommand={(cmd) => {
          setQueuedShellCmd(cmd);
          setTerminalOpen(true);
        }}
        onOpenUiCustomizer={() => setCustomizerOpen(true)}
      />

      <UiCustomizerDrawer
        isOpen={customizerOpen}
        onClose={() => setCustomizerOpen(false)}
        preferences={uiPreferences}
        onChangePreferences={setUiPreferences}
        isDark={isDark}
        onToggleTheme={() => setIsDark((d) => !d)}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((h) => !h)}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'hy' ? 'en' : 'hy'))}
        onOpenAweShell={() => setTerminalOpen(true)}
      />

      <TerminalDrawer
        isOpen={terminalOpen}
        onClose={() => setTerminalOpen(false)}
        onNavigateSection={navigateSection}
        onSiteActions={handleShellSiteActions}
        dockMode={uiPreferences.shellDock}
        onChangeDockMode={(mode) => setUiPreferences((prev) => ({ ...prev, shellDock: mode }))}
        pendingCommand={queuedShellCmd}
        onConsumePendingCommand={() => setQueuedShellCmd(null)}
      />
    </div>
  );
}
