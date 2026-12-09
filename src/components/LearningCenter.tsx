import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Award,
  BookOpen,
  BrainCircuit,
  Check,
  CheckCircle2,
  Cloud,
  Code2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FolderGit2,
  Moon,
  Network,
  Play,
  Search,
  StickyNote,
  Sun,
  Terminal as TerminalIcon,
  Trophy,
  Webhook,
  Layers,
  LibraryBig,
} from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { LANGUAGE_CATEGORIES } from '../data/languagesCatalog';
import type {
  LanguageCategory,
  PlatformLocale,
  PlatformSection,
  ProgrammingLanguage,
} from '../types/proschool';
import {
  buildWebPreviewDocument,
  runMultiLanguageScript,
  verifyClassroomChallenge,
} from '../utils/codeRunner';
import { UI_TRANSLATIONS } from '../utils/i18n';
import { AnimatedVideoLesson } from './AnimatedVideoLesson';
import { CertificateModal } from './CertificateModal';
import { ConceptVisualizer } from './ConceptVisualizer';
import type { LabTab } from './InnovationLab';
import { LanguageCompareModal } from './LanguageCompareModal';
import { LearningRoadmaps } from './LearningRoadmaps';

interface LearningCenterProps {
  languages: ProgrammingLanguage[];
  selectedLanguageId: string | null;
  onSelectLanguage: (id: string | null) => void;
  onOpenInPlayground: (code: string, languageId: string) => void;
  onOpenSearch: () => void;
  onNavigateSection: (section: PlatformSection) => void;
  onOpenTerminal: () => void;
  onOpenLabTab: (tab: LabTab) => void;
  onOpenMcp?: () => void;
  isDark: boolean;
  onToggleTheme: () => void;
  locale?: PlatformLocale;
}

const LANG_PAGE_SIZE = 36;

export function LearningCenter({
  languages,
  selectedLanguageId,
  onSelectLanguage,
  onOpenInPlayground,
  onOpenSearch,
  onNavigateSection,
  onOpenTerminal,
  onOpenLabTab,
  onOpenMcp,
  isDark,
  onToggleTheme,
  locale = 'en',
}: LearningCenterProps) {
  const t = UI_TRANSLATIONS[locale];
  const [categoryFilter, setCategoryFilter] = useState<LanguageCategory | 'all'>('all');
  const [directoryTab, setDirectoryTab] = useState<'catalog' | 'roadmaps'>('catalog');
  const [localFilter, setLocalFilter] = useState('');
  const deferredLocalFilter = useDeferredValue(localFilter);
  const [visibleLangCount, setVisibleLangCount] = useState(LANG_PAGE_SIZE);
  const [activeLessonIdx, setActiveLessonIdx] = useState(0);
  const [classroomViewMode, setClassroomViewMode] = useState<'lessons' | 'all-codes'>('lessons');
  const [completedLessons, setCompletedLessons] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem('proschool_completed_lessons');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [copiedAllCodeId, setCopiedAllCodeId] = useState<string | null>(null);
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);
  const [inlineCode, setInlineCode] = useState('');
  const [inlineOutput, setInlineOutput] = useState<string[]>([]);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [inlinePreviewHtml, setInlinePreviewHtml] = useState<string | null>(null);
  const [verifyFeedback, setVerifyFeedback] = useState<{ passed: boolean; message: string } | null>(
    null
  );
  const [certOpen, setCertOpen] = useState(false);
  const [certInitialTab, setCertInitialTab] = useState<'exam' | 'certificate' | 'verify'>('exam');
  const [compareOpen, setCompareOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [notesByLang, setNotesByLang] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('proschool_lang_notes');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  const [dossierStats, setDossierStats] = useState({
    arenaSolved: 0,
    ctfSolved: 0,
    shellCommands: 0,
  });

  useEffect(() => {
    const refreshDossier = () => {
      try {
        const arenaRaw = localStorage.getItem('proschool_arena_solved');
        const arenaCount = arenaRaw ? Object.keys(JSON.parse(arenaRaw)).length : 0;
        const ctfRaw = localStorage.getItem('proschool_solved_ctfs');
        const ctfObj = ctfRaw ? (JSON.parse(ctfRaw) as Record<string, boolean>) : {};
        const ctfCount = Object.values(ctfObj).filter(Boolean).length;
        const shellRaw = localStorage.getItem('proschool_shell_state');
        const shellCount = shellRaw ? Number(JSON.parse(shellRaw)?.commandsRun ?? 0) : 0;
        setDossierStats({
          arenaSolved: arenaCount,
          ctfSolved: ctfCount,
          shellCommands: shellCount,
        });
      } catch {
        // ignore storage read error
      }
    };
    refreshDossier();
    window.addEventListener('proschool-storage-update', refreshDossier);
    window.addEventListener('storage', refreshDossier);
    return () => {
      window.removeEventListener('proschool-storage-update', refreshDossier);
      window.removeEventListener('storage', refreshDossier);
    };
  }, []);

  const totalCompletedLessons = useMemo(
    () => Object.values(completedLessons).filter(Boolean).length,
    [completedLessons]
  );

  const totalLessons = useMemo(
    () => languages.reduce((acc, l) => acc + l.lessons.length, 0),
    [languages]
  );

  const selectedLang = useMemo(
    () => languages.find((l) => l.id === selectedLanguageId) ?? null,
    [languages, selectedLanguageId]
  );

  const currentLesson = selectedLang?.lessons[activeLessonIdx] ?? selectedLang?.lessons[0] ?? null;

  useEffect(() => {
    setActiveLessonIdx(0);
    setClassroomViewMode('lessons');
    setQuizAnswer(null);
    setInlineOutput([]);
    setInlineError(null);
    setInlinePreviewHtml(null);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [selectedLanguageId]);

  useEffect(() => {
    setVisibleLangCount(LANG_PAGE_SIZE);
  }, [categoryFilter, localFilter]);

  useEffect(() => {
    if (currentLesson) {
      setInlineCode(currentLesson.starterCode);
      setQuizAnswer(null);
      setInlineOutput([]);
      setInlineError(null);
      setInlinePreviewHtml(null);
      setVerifyFeedback(null);
    }
  }, [currentLesson?.id]);

  const toggleLessonComplete = (lessonId: string) => {
    setCompletedLessons((prev) => {
      const next = { ...prev, [lessonId]: !prev[lessonId] };
      try {
        localStorage.setItem('proschool_completed_lessons', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const filteredLanguages = useMemo(() => {
    const q = deferredLocalFilter.trim().toLowerCase();
    return languages.filter((lang) => {
      if (categoryFilter !== 'all' && lang.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        lang.name.toLowerCase().includes(q) ||
        lang.shortCode.toLowerCase().includes(q) ||
        lang.tagline.toLowerCase().includes(q) ||
        lang.categoryLabel.toLowerCase().includes(q)
      );
    });
  }, [languages, categoryFilter, deferredLocalFilter]);

  const handleRunInline = () => {
    if (!selectedLang) return;
    if (selectedLang.runnerMode === 'web') {
      setInlinePreviewHtml(buildWebPreviewDocument(inlineCode, '', ''));
      setInlineOutput(['Web preview updated']);
      setInlineError(null);
      return;
    }
    const res = runMultiLanguageScript(inlineCode, selectedLang.id);
    if (res.sqlTable) {
      const header = res.sqlTable.columns.join(' | ');
      const rows = res.sqlTable.rows.map((r) =>
        res.sqlTable!.columns.map((c) => String(r[c] ?? '')).join(' | ')
      );
      setInlineOutput([header, '—'.repeat(header.length), ...rows]);
    } else {
      setInlineOutput(res.stdout);
    }
    setInlineError(res.stderr.length ? res.stderr.join('\n') : null);
    setInlinePreviewHtml(null);
  };

  const handleVerifyInline = () => {
    if (!selectedLang || !currentLesson) return;
    handleRunInline();
    const verdict = verifyClassroomChallenge(
      inlineCode,
      selectedLang.id,
      selectedLang.runnerMode
    );
    setVerifyFeedback(verdict);
    if (verdict.passed && !completedLessons[currentLesson.id]) {
      toggleLessonComplete(currentLesson.id);
    }
  };

  const updateLanguageNote = (langId: string, text: string) => {
    setNotesByLang((prev) => {
      const next = { ...prev, [langId]: text };
      try {
        localStorage.setItem('proschool_lang_notes', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const handleDownloadCheatsheet = (lang: ProgrammingLanguage) => {
    const personalNote = (notesByLang[lang.id] ?? '').trim();
    const totalCredits = lang.lessons.reduce((sum, l) => sum + (l.ectsCredits ?? 0.6), 0).toFixed(1);
    const totalHours = lang.lessons.reduce((sum, l) => sum + (l.studyHours ?? 4), 0);
    const md = [
      `# ${lang.name} — PROSCHOOL Academic Syllabus & Engineering Guide (${totalCredits} ECTS · ${totalHours}h)`,
      '',
      `**Category:** ${lang.categoryLabel}`,
      `**Paradigm:** ${lang.paradigm}`,
      `**Official Download:** ${lang.officialDownloadUrl}`,
      `**Repository:** ${lang.repoUrl}`,
      `**Documentation:** ${lang.docsUrl}`,
      `**Install Command:** \`${lang.installCommand}\``,
      '',
      ...(personalNote
        ? ['## My Study Notes', personalNote, '']
        : []),
      ...lang.lessons.flatMap((l) => [
        `## ${l.title}`,
        `> **Bloom:** ${l.bloomLevel ?? 'Applied Engineering'} · **Credit Weight:** ${l.ectsCredits ?? 0.6} ECTS · **Time Complexity:** ${l.timeComplexity ?? 'O(1)'}`,
        '',
        l.explanation,
        ...(l.deepTheory?.length ? ['', '### Computer Science Theory', ...l.deepTheory.map((p) => `- ${p}`)] : []),
        ...(l.commonPitfalls?.length
          ? [
              '',
              '### Common Pitfalls & Fixes',
              ...l.commonPitfalls.map((p) => `- **Mistake:** ${p.mistake} — **Fix:** ${p.fix}`),
            ]
          : []),
        '',
        '```' + lang.fileExtension,
        l.starterCode,
        '```',
        '',
      ]),
    ].join('\n');

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${lang.id}-proschool-cheatsheet.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Classroom View when a language is selected
  if (selectedLang && currentLesson) {
    const completedCount = selectedLang.lessons.filter((l) => completedLessons[l.id]).length;
    return (
      <div className="mx-auto max-w-[1360px] overflow-x-hidden px-4 py-8 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectLanguage(null)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Languages</span>
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold text-slate-900 sm:text-2xl dark:text-white">
                {selectedLang.name} — Zero-to-Pro Engineering Course
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedLang.categoryLabel} · {selectedLang.paradigm} ·{' '}
                {selectedLang.executionSupport === 'static-analysis'
                  ? 'Static Analysis & Editor'
                  : 'Live Runtime'}{' '}
                · Completed:{' '}
                <span className="tabular-nums font-medium text-emerald-700 dark:text-emerald-400">
                  {completedCount}/{selectedLang.lessons.length}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setCertInitialTab('exam');
                setCertOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/40 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <Award className="h-3.5 w-3.5" />
              <span>Exam &amp; Sealed Certificate</span>
            </button>
            <button
              type="button"
              onClick={() => handleDownloadCheatsheet(selectedLang)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download Cheatsheet (.md)</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenInPlayground(inlineCode, selectedLang.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Open in Studio</span>
            </button>
          </div>
        </div>

        {/* Classroom Mode Switcher */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setClassroomViewMode('lessons')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                classroomViewMode === 'lessons'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              Step-by-Step Curriculum (01–10)
            </button>
            <button
              type="button"
              onClick={() => setClassroomViewMode('all-codes')}
              className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
                classroomViewMode === 'all-codes'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              All Code &amp; Technical Reference (10/10)
            </button>
          </div>
          <span className="px-2 text-xs text-slate-500 dark:text-slate-400">
            Extension: .{selectedLang.fileExtension} · {selectedLang.packageManager} ·{' '}
            <strong className="font-semibold text-slate-800 dark:text-slate-200">
              {selectedLang.lessons.reduce((s, l) => s + (l.ectsCredits ?? 0.6), 0).toFixed(1)} ECTS ({selectedLang.lessons.reduce((s, l) => s + (l.studyHours ?? 4), 0)}h)
            </strong>
          </span>
        </div>

        {classroomViewMode === 'all-codes' ? (
          <div className="space-y-6">
            {/* Official Reference Summary Card */}
            <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-3xl space-y-2">
                  <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {selectedLang.name} · Complete Academic Reference &amp; Code Vault
                  </h2>
                  <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {selectedLang.description}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <a
                    href={selectedLang.officialDownloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                    <span>Official Download</span>
                  </a>
                  <a
                    href={selectedLang.repoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
                  >
                    <FolderGit2 className="h-3.5 w-3.5 text-sky-600" />
                    <span>Repo</span>
                  </a>
                  <a
                    href={selectedLang.docsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:text-slate-200"
                  >
                    <BookOpen className="h-3.5 w-3.5 text-amber-600" />
                    <span>Documentation</span>
                  </a>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-950 px-4 py-2.5 font-mono text-xs text-emerald-300">
                <span>$ {selectedLang.installCommand}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(selectedLang.installCommand)?.catch(() => {});
                    setCopiedCmd(true);
                    setTimeout(() => setCopiedCmd(false), 1500);
                  }}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                >
                  {copiedCmd ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCmd ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {/* All 10 Lessons Explanations & Code Blocks */}
            <div className="grid gap-5 lg:grid-cols-2">
              {selectedLang.lessons.map((lesson) => {
                const isCopied = copiedAllCodeId === lesson.id;
                return (
                  <article
                    key={lesson.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <span>
                          Step {String(lesson.stepNumber).padStart(2, '0')} · {lesson.ectsCredits ?? 0.6} ECTS · ~{lesson.durationMinutes} min
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {lesson.bloomLevel ?? 'Core Engineering'}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                        {lesson.title}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {lesson.explanation}
                      </p>
                      {(lesson.timeComplexity || lesson.memoryModel) && (
                        <div className="mt-2.5 grid gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                          {lesson.timeComplexity && (
                            <div>
                              <span className="font-bold text-sky-700 dark:text-sky-400">COMPLEXITY:</span> {lesson.timeComplexity}
                            </div>
                          )}
                          {lesson.memoryModel && (
                            <div>
                              <span className="font-bold text-amber-700 dark:text-amber-400">MEMORY:</span> {lesson.memoryModel}
                            </div>
                          )}
                        </div>
                      )}
                      <ul className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                        {lesson.keyPoints.map((pt, kIdx) => (
                          <li key={kIdx} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="mt-4">
                      <pre className="max-h-48 overflow-auto rounded-lg bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
                        {lesson.starterCode}
                      </pre>
                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(lesson.starterCode)?.catch(() => {});
                            setCopiedAllCodeId(lesson.id);
                            setTimeout(() => setCopiedAllCodeId(null), 1500);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          {isCopied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                          <span>{isCopied ? 'Copied' : 'Copy Code'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenInPlayground(lesson.starterCode, selectedLang.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                        >
                          <Play className="h-3.5 w-3.5" />
                          <span>Try in Studio</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          {/* Sidebar: Modules + Repositories & Download Links */}
          <aside className="min-w-0 space-y-5">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                Course Syllabus (Zero-to-Pro)
              </h2>
              <nav aria-label="Lesson list" className="space-y-1.5">
                {selectedLang.lessons.map((lesson, idx) => {
                  const isActive = idx === activeLessonIdx;
                  const isDone = Boolean(completedLessons[lesson.id]);
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setActiveLessonIdx(idx)}
                      className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs transition-colors ${
                        isActive
                          ? 'bg-emerald-50 font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] ${
                          isDone
                            ? 'border-emerald-600 bg-emerald-600 text-white'
                            : 'border-slate-300 text-slate-500 dark:border-slate-600'
                        }`}
                      >
                        {isDone ? <Check className="h-2.5 w-2.5" /> : lesson.stepNumber}
                      </span>
                      <span className="line-clamp-2">{lesson.title}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {/* Official Downloads, Repositories & CLI */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                Downloads &amp; Repositories
              </h3>
              <div className="space-y-2 text-xs">
                <a
                  href={selectedLang.officialDownloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-800 dark:text-slate-200"
                >
                  <span className="inline-flex items-center gap-2">
                    <Download className="h-3.5 w-3.5 text-emerald-600" />
                    Official Download
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </a>
                <a
                  href={selectedLang.repoUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-800 dark:text-slate-200"
                >
                  <span className="inline-flex items-center gap-2">
                    <FolderGit2 className="h-3.5 w-3.5 text-sky-600" />
                    Source Repository
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </a>
                <a
                  href={selectedLang.docsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-800 dark:text-slate-200"
                >
                  <span className="inline-flex items-center gap-2">
                    <BookOpen className="h-3.5 w-3.5 text-amber-600" />
                    Official Documentation
                  </span>
                  <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                </a>
              </div>

              <div className="mt-4">
                <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Install / Run Command ({selectedLang.packageManager})
                </div>
                <div className="flex items-center justify-between gap-2 rounded-lg bg-slate-950 px-3 py-2 font-mono text-[11px] text-emerald-300">
                  <span className="truncate">{selectedLang.installCommand}</span>
                  <button
                    type="button"
                    aria-label="Copy command"
                    onClick={() => {
                      navigator.clipboard?.writeText(selectedLang.installCommand)?.catch(() => {});
                      setCopiedCmd(true);
                      setTimeout(() => setCopiedCmd(false), 1500);
                    }}
                    className="shrink-0 text-slate-400 hover:text-white"
                  >
                    {copiedCmd ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Lesson Stage */}
          <div className="min-w-0 space-y-6">
            {/* Animated Video Lesson Player */}
            <AnimatedVideoLesson
              lessonTitle={currentLesson.title}
              chapters={currentLesson.videoChapters}
            />

            {/* Explanation + Deep CS Pedagogy + Pitfalls */}
            <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Step {currentLesson.stepNumber} / {selectedLang.lessons.length} · ~{currentLesson.durationMinutes} min · {currentLesson.studyHours ?? 4}h guided lab ·{' '}
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      {currentLesson.ectsCredits ?? 0.6} ECTS
                    </span>
                  </div>
                  <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                    {currentLesson.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={activeLessonIdx === 0}
                    onClick={() => setActiveLessonIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Previous Lesson</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeLessonIdx >= selectedLang.lessons.length - 1}
                    onClick={() =>
                      setActiveLessonIdx((i) => Math.min(selectedLang.lessons.length - 1, i + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <span>Next Lesson</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLessonComplete(currentLesson.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                      completedLessons[currentLesson.id]
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>
                      {completedLessons[currentLesson.id] ? 'Completed' : 'Mark Complete'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Academic Specification Grid */}
              <div className="grid gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800 dark:bg-slate-950">
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Bloom Mastery
                  </div>
                  <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                    {currentLesson.bloomLevel ?? 'Level 3 · Applied Synthesis'}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Prerequisites
                  </div>
                  <div className="mt-0.5 font-medium text-slate-800 dark:text-slate-200">
                    {currentLesson.prerequisites ?? 'Prior track modules'}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                    Asymptotic Cost
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                    {currentLesson.timeComplexity ?? 'O(1) – O(n)'}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                    Memory &amp; Runtime
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-800 dark:text-slate-200">
                    {currentLesson.memoryModel ?? `${selectedLang.paradigm} stack/heap frame`}
                  </div>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {currentLesson.explanation}
              </p>

              <ul className="space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-300">
                {currentLesson.keyPoints.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              {/* Deep Computer Science Theory + Execution Trace */}
              {(currentLesson.deepTheory?.length || currentLesson.workedWalkthrough?.length) && (
                <div className="grid gap-4 border-t border-slate-100 pt-4 lg:grid-cols-2 dark:border-slate-800">
                  {currentLesson.deepTheory && currentLesson.deepTheory.length > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                      <div className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                        ● Formal Semantics &amp; Engineering Theory
                      </div>
                      <div className="space-y-2.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {currentLesson.deepTheory.map((para, pIdx) => (
                          <p key={pIdx}>{para}</p>
                        ))}
                      </div>
                    </div>
                  )}

                  {currentLesson.workedWalkthrough && currentLesson.workedWalkthrough.length > 0 && (
                    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/60">
                      <div className="mb-2 font-mono text-[11px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-400">
                        ▸ Step-by-Step Execution Walkthrough
                      </div>
                      <ol className="space-y-2 font-mono text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {currentLesson.workedWalkthrough.map((stepText, wIdx) => (
                          <li key={wIdx} className="rounded bg-white px-2.5 py-1.5 border border-slate-200/80 dark:border-slate-800 dark:bg-slate-900">
                            {stepText}
                          </li>
                        ))}
                      </ol>
                    </div>
                  )}
                </div>
              )}

              {/* Common Pitfalls & Engineering Fixes */}
              {currentLesson.commonPitfalls && currentLesson.commonPitfalls.length > 0 && (
                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                  <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Production Pitfalls &amp; Engineering Fixes
                  </h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {currentLesson.commonPitfalls.map((pitfall, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-slate-200 bg-white p-3.5 text-xs dark:border-slate-800 dark:bg-slate-950"
                      >
                        <div className="font-mono text-[10px] font-bold text-rose-700 dark:text-rose-400">
                          ▲ PITFALL
                        </div>
                        <div className="mt-1 font-semibold text-slate-900 dark:text-white">
                          {pitfall.mistake}
                        </div>
                        <p className="mt-1 text-slate-500 dark:text-slate-400">{pitfall.why}</p>
                        <div className="mt-2.5 border-t border-slate-100 pt-2 dark:border-slate-800">
                          <span className="font-mono text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                            ● FIX:{' '}
                          </span>
                          <span className="text-slate-700 dark:text-slate-200">{pitfall.fix}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>

            {/* Interactive Visualizer */}
            <ConceptVisualizer
              kind={selectedLang.visualizerKind}
              languageName={selectedLang.name}
            />

            {/* Try It Yourself Inline Code Sandbox */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    Try It Yourself · Live Code Sandbox
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {currentLesson.expectedOutputHint}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleVerifyInline}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600 px-3.5 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Verify Solution</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRunInline}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-500"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Run Code</span>
                  </button>
                </div>
              </div>

              {currentLesson.practiceChallenge && (
                <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Lab Assignment: {currentLesson.practiceChallenge.objective}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                    {currentLesson.practiceChallenge.acceptanceCriteria.map((crit, cIdx) => (
                      <span key={cIdx}>✓ {crit}</span>
                    ))}
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                    Hint: {currentLesson.practiceChallenge.starterHint}
                  </div>
                </div>
              )}

              {verifyFeedback && (
                <div
                  className={`mb-3 rounded-lg border px-3.5 py-2 text-xs font-medium ${
                    verifyFeedback.passed
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                      : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  }`}
                >
                  {verifyFeedback.message}
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-2">
                <textarea
                  aria-label="Lesson code editor"
                  value={inlineCode}
                  onChange={(e) => setInlineCode(e.target.value)}
                  rows={7}
                  spellCheck={false}
                  className="w-full rounded-lg border border-slate-200 bg-slate-950 p-3.5 font-mono text-xs leading-relaxed text-emerald-200 focus:border-emerald-500 focus:outline-none dark:border-slate-700"
                />

                <div className="min-h-[168px] overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950">
                  {inlinePreviewHtml ? (
                    <iframe
                      title="Live web output"
                      sandbox="allow-scripts"
                      srcDoc={inlinePreviewHtml}
                      className="h-44 w-full rounded border border-slate-200 bg-white"
                    />
                  ) : inlineError ? (
                    <pre className="whitespace-pre-wrap font-mono text-xs text-rose-600 dark:text-rose-400">
                      {inlineError}
                    </pre>
                  ) : inlineOutput.length > 0 ? (
                    <pre className="whitespace-pre-wrap font-mono text-xs text-slate-800 dark:text-emerald-300">
                      {inlineOutput.join('\n')}
                    </pre>
                  ) : (
                    <div className="flex h-full items-center justify-center text-xs text-slate-400">
                      Click &ldquo;Run Code&rdquo; to execute and inspect output
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* Quick Knowledge Check Quiz */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="mb-2 text-base font-semibold text-slate-900 dark:text-white">
                Knowledge Check
              </h3>
              <p className="mb-4 text-sm text-slate-700 dark:text-slate-300">
                {currentLesson.quizQuestion}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {currentLesson.quizOptions.map((opt, idx) => {
                  const chosen = quizAnswer === idx;
                  const isCorrect = idx === currentLesson.quizCorrectIndex;
                  let style =
                    'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200';
                  if (quizAnswer !== null) {
                    if (isCorrect) {
                      style =
                        'border-emerald-600 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200';
                    } else if (chosen) {
                      style =
                        'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/60 dark:text-rose-200';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setQuizAnswer(idx)}
                      className={`rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${style}`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
              {quizAnswer !== null && (
                <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {quizAnswer === currentLesson.quizCorrectIndex
                    ? 'Correct answer. You can proceed to the next lesson.'
                    : 'Not quite — review the lesson explanation and try again.'}
                </p>
              )}
            </section>

            {/* Personal Study Notes */}
            <section className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                  <StickyNote className="h-4 w-4 text-emerald-600" />
                  <span>My Study Notes ({selectedLang.name})</span>
                </h3>
                <span className="text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                  Auto-saved locally · Included in Cheatsheet (.md) export
                </span>
              </div>
              <textarea
                aria-label={`${selectedLang.name} personal study notes`}
                value={notesByLang[selectedLang.id] ?? ''}
                onChange={(e) => updateLanguageNote(selectedLang.id, e.target.value)}
                rows={4}
                placeholder={`Write key commands, patterns, or questions about ${selectedLang.name}...`}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200"
              />
            </section>
          </div>
        </div>
        )}

        <CertificateModal
          isOpen={certOpen}
          onClose={() => setCertOpen(false)}
          language={selectedLang}
          completedCount={completedCount}
          allLanguages={languages}
          initialTab={certInitialTab}
        />
      </div>
    );
  }

  // Main Catalog & Hero View
  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:py-14">
          <div className="grid items-stretch gap-8 lg:grid-cols-12">
            <div className="flex flex-col justify-between space-y-6 lg:col-span-7">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {t.heroKicker}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    aria-label={isDark ? t.lightMode : t.darkMode}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
                  >
                    {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                    <span>{isDark ? t.lightMode : t.darkMode}</span>
                  </button>
                </div>

                <h1 className="text-balance font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl dark:text-white">
                  {t.heroTitle}
                </h1>

                <p className="max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                  {t.heroSubtitle}
                </p>
              </div>

              {/* Hero Search & Primary Actions */}
              <div className="space-y-3">
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <div className="relative flex-1">
                    <Search
                      className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={localFilter}
                      onChange={(e) => setLocalFilter(e.target.value)}
                      placeholder={t.heroSearchPlaceholder}
                      aria-label="Search programming languages catalog"
                      className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={onOpenSearch}
                    className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0"
                  >
                    {t.heroSearchBtn}
                  </button>
                </div>

                {/* 10-Tile Symmetric Workbench Command Grid */}
                <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-5">
                  {[
                    {
                      label: locale === 'hy' ? 'ԱԲ Նեյրոնային Լաբ' : 'Zero-Server AI Lab',
                      sub: 'MLP · Attention · 0→Pro',
                      Icon: BrainCircuit,
                      onClick: () => onNavigateSection('ai'),
                    },
                    {
                      label: locale === 'hy' ? 'VS Web IDE' : 'VS Code Web IDE',
                      sub: 'Breakpoints · Watch · Git',
                      Icon: Code2,
                      onClick: () => onNavigateSection('playground'),
                    },
                    {
                      label: locale === 'hy' ? 'P2P Թիմեր և Զանգ' : 'P2P Teams & PRs',
                      sub: 'PR Diff · Kanban · WebRTC',
                      Icon: Network,
                      onClick: () => onNavigateSection('p2p'),
                    },
                    {
                      label: locale === 'hy' ? 'AI MCP URL Սերվեր' : 'AI MCP URL Server',
                      sub: '/mcp · Cursor · ChatGPT',
                      Icon: Webhook,
                      onClick: () => (onOpenMcp ? onOpenMcp() : onNavigateSection('ecosystem')),
                    },
                    {
                      label: locale === 'hy' ? 'Ինժեներական Գրքեր' : 'CS Books Vault',
                      sub: '12 Textbooks · TTS · Code',
                      Icon: LibraryBig,
                      onClick: () => onNavigateSection('books'),
                    },
                    {
                      label: locale === 'hy' ? 'CellKernel OS Սիմ' : 'CellKernel OS Sim',
                      sub: 'Capability IPC · Rings',
                      Icon: Cpu,
                      onClick: () => onOpenLabTab('cellkernel'),
                    },
                    {
                      label: locale === 'hy' ? 'Արենա Խնդիրներ' : 'Algorithm Arena',
                      sub: '12 Live JS Challenges',
                      Icon: Trophy,
                      onClick: () => onNavigateSection('arena'),
                    },
                    {
                      label: locale === 'hy' ? 'Cloud & K8s Լաբ' : 'Cloud & K8s Mesh',
                      sub: 'TLS 1.3 · Pods · Chaos',
                      Icon: Cloud,
                      onClick: () => onOpenLabTab('cloud'),
                    },
                    {
                      label: locale === 'hy' ? 'Շաբլոններ' : 'Project Templates',
                      sub: 'Multi-File Stack Synth',
                      Icon: Layers,
                      onClick: () => onNavigateSection('ecosystem'),
                    },
                    {
                      label: locale === 'hy' ? 'AweShell Տերմինալ' : 'AweShell v4.2 ⌘J',
                      sub: 'Git · jq · sed · MCP CLI',
                      Icon: TerminalIcon,
                      onClick: onOpenTerminal,
                    },
                  ].map(({ label, sub, Icon, onClick }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={onClick}
                      className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 py-2 text-left transition-colors hover:border-emerald-500 hover:bg-white dark:border-slate-800 dark:bg-slate-900 dark:hover:border-emerald-500"
                    >
                      <Icon className="mt-0.5 h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                          {label}
                        </div>
                        <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                          {sub}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div data-proschool-hero-banner="true" className="lg:col-span-5">
              {!heroImgFailed ? (
                <img
                  src="/src/assets/images/proschool_hero_lab_1796505955479.jpg"
                  alt="PROSCHOOL software engineering laboratory isometric workstation"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-64 w-full rounded-xl border border-slate-200 object-cover lg:h-full dark:border-slate-800"
                />
              ) : (
                <div className="flex h-64 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-900 p-6 text-center text-white lg:h-full dark:border-slate-800">
                  <div>
                    <Code2 className="mx-auto mb-2 h-8 w-8 text-emerald-400" />
                    <div className="font-display text-lg font-semibold">PROSCHOOL Engineering Laboratory</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4-Column Catalog Scale + Real Persisted Engineering Dossier Strip */}
          <div className="mt-7 grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-slate-50 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:border-slate-800 dark:divide-slate-800 dark:bg-slate-900">
            <div className="p-4">
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {languages.length.toLocaleString('en-US')} · {totalLessons.toLocaleString('en-US')}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Languages · 0-to-Pro Lessons
              </div>
            </div>
            <div className="p-4">
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                Project Builder · Plugin Marketplace
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Reusable Project Scaffolds · Browser Plugins
              </div>
            </div>
            <div className="p-4">
              <div className="font-display text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {totalCompletedLessons} Lessons · {dossierStats.arenaSolved}/12 Arena
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Your Persisted Mastery Dossier
              </div>
            </div>
            <div className="p-4">
              <div className="font-display text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
                {dossierStats.ctfSolved}/4 CTF · {dossierStats.shellCommands} Shell
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Captured Flags &amp; POSIX Commands Run
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Complete Languages Directory + Career Roadmaps Switcher */}
      <section className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              <button
                type="button"
                onClick={() => setDirectoryTab('catalog')}
                className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  directoryTab === 'catalog'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Language Catalog ({languages.length})
              </button>
              <button
                type="button"
                onClick={() => setDirectoryTab('roadmaps')}
                className={`rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  directoryTab === 'roadmaps'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                Career Roadmaps
              </button>
            </div>
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-600" />
              <span>Compare Languages</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setCertInitialTab('exam');
                setCertOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/50 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 whitespace-nowrap shrink-0"
            >
              <Award className="h-3.5 w-3.5 text-emerald-600" />
              <span>Exam &amp; Sealed Certificate</span>
            </button>
          </div>

          {directoryTab === 'catalog' && (
            <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-900">
              {LANGUAGE_CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {directoryTab === 'roadmaps' ? (
          <LearningRoadmaps
            languages={languages}
            completedLessons={completedLessons}
            onSelectLanguage={onSelectLanguage}
          />
        ) : (
          <>

        {filteredLanguages.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
              No languages matched &ldquo;{localFilter}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setLocalFilter('');
                setCategoryFilter('all');
              }}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white dark:bg-emerald-600"
            >
              Show All Languages
            </button>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredLanguages.slice(0, visibleLangCount).map((lang) => {
                const doneCount = lang.lessons.filter((l) => completedLessons[l.id]).length;
                return (
                  <article
                    key={lang.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-500/70 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span>
                          {lang.categoryLabel} · {lang.year} · {lang.difficulty}
                        </span>
                        <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                          .{lang.fileExtension}
                        </span>
                      </div>

                      <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {lang.name}
                      </h3>

                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {lang.tagline}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                      <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                        {doneCount}/{lang.lessons.length} lessons ·{' '}
                        <span className={lang.executionSupport === 'static-analysis' ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'}>
                          {lang.executionSupport === 'static-analysis' ? 'Static' : 'Live'}
                        </span>
                      </span>
                      <div className="flex items-center gap-2">
                        <a
                          href={lang.officialDownloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Download ${lang.name}`}
                          className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Download
                        </a>
                        <button
                          type="button"
                          onClick={() => onSelectLanguage(lang.id)}
                          className="rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                        >
                          Learn 0-to-Pro
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {visibleLangCount < filteredLanguages.length && (
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                  Showing {Math.min(visibleLangCount, filteredLanguages.length)} / {filteredLanguages.length} languages
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleLangCount((c) => c + LANG_PAGE_SIZE)}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                >
                  Load {LANG_PAGE_SIZE} more
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLangCount((c) => c + 100)}
                  className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  Show +100
                </button>
              </div>
            )}
          </>
        )}
          </>
        )}
      </section>

      <LanguageCompareModal
        isOpen={compareOpen}
        onClose={() => setCompareOpen(false)}
        languages={languages}
        onSelectLanguage={(id) => onSelectLanguage(id)}
        onOpenInPlayground={onOpenInPlayground}
      />

      {languages[0] && (
        <CertificateModal
          isOpen={certOpen}
          onClose={() => setCertOpen(false)}
          language={selectedLang ?? languages[0]}
          completedCount={0}
          allLanguages={languages}
          initialTab={certInitialTab}
        />
      )}
    </div>
  );
}
