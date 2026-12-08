import { useEffect, useMemo, useState } from 'react';
import { AiStudio } from './components/AiStudio';
import { AlgorithmArena } from './components/AlgorithmArena';
import { CybersecurityLab } from './components/CybersecurityLab';
import { EcosystemHub, type EcosystemSubTab } from './components/EcosystemHub';
import { EcosystemMegaDrawer } from './components/EcosystemMegaDrawer';
import { EmbedVault } from './components/EmbedVault';
import { HeaderNav } from './components/HeaderNav';
import { InnovationLab, type LabTab } from './components/InnovationLab';
import { LearningCenter } from './components/LearningCenter';
import { MegaFooter } from './components/MegaFooter';
import { P2PCollabStudio } from './components/P2PCollabStudio';
import { PlaygroundStudio } from './components/PlaygroundStudio';
import { SearchModal } from './components/SearchModal';
import { TerminalDrawer } from './components/TerminalDrawer';
import { ToolsHub } from './components/ToolsHub';
import { LANGUAGES_CATALOG } from './data/languagesCatalog';
import { EMBED_VAULT_PACKAGES, SECURITY_MODULES } from './data/securityAndEmbeds';
import { TOOLS_CATALOG } from './data/toolsCatalog';
import type {
  EcosystemMenuItem,
  PlatformLocale,
  PlatformSection,
  ProgrammingLanguage,
  SearchHit,
} from './types/proschool';
import { AI_CURRICULUM_MODULES } from './utils/aiStudioEngine';
import { ARENA_PROBLEMS } from './utils/arenaEngine';

export default function App() {
  const [activeSection, setActiveSection] = useState<PlatformSection>('learn');
  const [selectedLangId, setSelectedLangId] = useState<string | null>(null);
  const [selectedToolId, setSelectedToolId] = useState<string | null>(TOOLS_CATALOG[0]?.id ?? null);
  const [selectedSecId, setSelectedSecId] = useState<string | null>(null);
  const [selectedEmbedId, setSelectedEmbedId] = useState<string | null>('aweconnect-fonts');
  const [selectedArenaId, setSelectedArenaId] = useState<string | null>(null);
  const [vaultSubTab, setVaultSubTab] = useState<'vault' | 'site-embed' | 'aweui'>('vault');
  const [ecosystemSubTab, setEcosystemSubTab] = useState<EcosystemSubTab>('builder');
  const [labInitialTab, setLabInitialTab] = useState<LabTab>('cloud');

  const [playgroundLangId, setPlaygroundLangId] = useState<string>('html');
  const [playgroundCode, setPlaygroundCode] = useState<string | undefined>(undefined);

  const [searchOpen, setSearchOpen] = useState(false);
  const [megaMenuOpen, setMegaMenuOpen] = useState(false);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [customLanguages, setCustomLanguages] = useState<ProgrammingLanguage[]>([]);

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
    }),
    [allLanguages]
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
    }
    navigateSection(item.section);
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
        terminalOpen={terminalOpen}
        onToggleTerminal={() => setTerminalOpen((o) => !o)}
        locale={locale}
        onToggleLocale={() => setLocale((l) => (l === 'hy' ? 'en' : 'hy'))}
        highContrast={highContrast}
        onToggleHighContrast={() => setHighContrast((h) => !h)}
      />

      <main className="flex-1">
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
            isDark={isDark}
            onToggleTheme={() => setIsDark((d) => !d)}
            locale={locale}
          />
        )}

        {activeSection === 'ai' && (
          <AiStudio
            locale={locale}
            onOpenInPlayground={handleOpenInPlayground}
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

        {activeSection === 'p2p' && (
          <P2PCollabStudio locale={locale} />
        )}

        {activeSection === 'ecosystem' && (
          <EcosystemHub
            initialSubTab={ecosystemSubTab}
            onOpenInPlayground={(code, langId) => handleOpenInPlayground(code, langId ?? 'html')}
            onRegisterCustomLanguage={handleRegisterCustomLanguage}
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
      />

      <TerminalDrawer
        isOpen={terminalOpen}
        onClose={() => setTerminalOpen(false)}
        onNavigateSection={navigateSection}
      />
    </div>
  );
}
