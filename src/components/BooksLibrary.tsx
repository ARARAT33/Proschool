import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Bookmark,
  Check,
  CheckCircle2,
  Code2,
  Download,
  Play,
  Search,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ENGINEERING_BOOKS_CATALOG, type EngineeringBook } from '../data/booksCatalog';
import type { PlatformLocale } from '../types/proschool';
import {
  computeBookCompletionStats,
  exportBookToMarkdown,
  searchEngineeringBooks,
} from '../utils/booksEngine';
import { buildWebPreviewDocument, runMultiLanguageScript } from '../utils/codeRunner';
import { ResearchStudio } from './ResearchStudio';

interface BooksLibraryProps {
  locale?: PlatformLocale;
  initialBookId?: string | null;
  onOpenInPlayground: (code: string, langId?: string) => void;
}

const BOOKS_STORAGE_KEY = 'proschool_books_progress_v1';

interface StoredBooksState {
  readChapters: Record<string, boolean>;
  bookmarks: Record<string, boolean>;
  notes: Record<string, string>;
}

export function BooksLibrary({ locale = 'en', initialBookId = null, onOpenInPlayground }: BooksLibraryProps) {
  const isHy = locale === 'hy';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [selectedBookId, setSelectedBookId] = useState<string | null>(initialBookId);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [fontSizePx, setFontSizePx] = useState<15 | 17 | 19>(15);
  const [quizAnswer, setQuizAnswer] = useState<number | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const [sandboxOut, setSandboxOut] = useState<string[]>([]);
  const [sandboxErr, setSandboxErr] = useState<string | null>(null);
  const [sandboxHtml, setSandboxHtml] = useState<string | null>(null);

  const [progress, setProgress] = useState<StoredBooksState>(() => {
    try {
      const raw = localStorage.getItem(BOOKS_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as StoredBooksState;
    } catch {
      // ignore invalid storage
    }
    return { readChapters: {}, bookmarks: {}, notes: {} };
  });

  useEffect(() => {
    if (initialBookId) {
      setSelectedBookId(initialBookId);
      setActiveChapterIdx(0);
    }
  }, [initialBookId]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKS_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage failure
    }
  }, [progress]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const filteredBooks = useMemo(
    () => searchEngineeringBooks(query, category),
    [query, category]
  );

  const selectedBook: EngineeringBook | null = useMemo(
    () => ENGINEERING_BOOKS_CATALOG.find((b) => b.id === selectedBookId) ?? null,
    [selectedBookId]
  );

  const activeChapter = selectedBook
    ? selectedBook.chapters[Math.min(activeChapterIdx, selectedBook.chapters.length - 1)]
    : null;

  const totalChaptersCount = useMemo(
    () => ENGINEERING_BOOKS_CATALOG.reduce((sum, b) => sum + b.chapters.length, 0),
    []
  );
  const totalReadCount = useMemo(
    () => Object.values(progress.readChapters).filter(Boolean).length,
    [progress.readChapters]
  );

  const openBook = (bookId: string, chapterIndex = 0) => {
    setSelectedBookId(bookId);
    setActiveChapterIdx(chapterIndex);
    setQuizAnswer(null);
    setSandboxOut([]);
    setSandboxErr(null);
    setSandboxHtml(null);
    stopSpeaking();
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  const toggleReadAloud = () => {
    if (!activeChapter) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speaking) {
      stopSpeaking();
      return;
    }
    const text = [
      activeChapter.title,
      activeChapter.summary,
      ...activeChapter.sections.flatMap((s) => [s.heading, ...s.body]),
    ].join('. ');
    const utt = new SpeechSynthesisUtterance(text);
    utt.rate = 1.0;
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utt);
    setSpeaking(true);
  };

  const handleRunChapterCode = () => {
    if (!activeChapter) return;
    const { languageId, code } = activeChapter.codeSample;
    setSandboxErr(null);
    setSandboxOut([]);
    setSandboxHtml(null);

    if (languageId === 'html') {
      setSandboxHtml(buildWebPreviewDocument(code, '', ''));
      return;
    }
    const res = runMultiLanguageScript(code, languageId);
    if (res.success) {
      setSandboxOut(res.stdout.length ? res.stdout : ['Execution succeeded (0 output lines).']);
    } else {
      setSandboxErr(res.stderr.join('\n') || 'Execution failed');
    }
  };

  const handleDownloadBookMd = (book: EngineeringBook) => {
    const md = exportBookToMarkdown(book);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${book.id}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const toggleChapterRead = (chId: string) => {
    setProgress((prev) => ({
      ...prev,
      readChapters: { ...prev.readChapters, [chId]: !prev.readChapters[chId] },
    }));
  };

  const toggleBookmark = (chId: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarks: { ...prev.bookmarks, [chId]: !prev.bookmarks[chId] },
    }));
  };

  const updateNote = (chId: string, text: string) => {
    setProgress((prev) => ({
      ...prev,
      notes: { ...prev.notes, [chId]: text },
    }));
  };

  if (selectedBook && activeChapter) {
    const stats = computeBookCompletionStats(selectedBook, progress.readChapters);
    const isRead = !!progress.readChapters[activeChapter.id];
    const isBookmarked = !!progress.bookmarks[activeChapter.id];

    return (
      <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
        {/* Top Reader Toolbar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                stopSpeaking();
                setSelectedBookId(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isHy ? 'Բոլոր Գրքերը' : 'All Books'}</span>
            </button>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {selectedBook.category} · {selectedBook.isbnRef} · {stats.readCount}/{stats.totalChapters} Chapters ({stats.percent}%)
              </div>
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {isHy ? selectedBook.titleHy : selectedBook.title}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
              {([15, 17, 19] as const).map((sz, i) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setFontSizePx(sz)}
                  className={`rounded px-2 py-1 font-mono text-xs ${
                    fontSizePx === sz ? 'bg-white font-bold text-emerald-700 shadow-xs dark:bg-slate-800 dark:text-emerald-300' : 'text-slate-500'
                  }`}
                >
                  {i === 0 ? 'A-' : i === 1 ? 'A' : 'A+'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={toggleReadAloud}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                speaking
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
              }`}
            >
              {speaking ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{speaking ? 'Stop Voice' : 'Listen'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadBookMd(selectedBook)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export .md</span>
            </button>
          </div>
        </div>

        {/* Two-Pane E-Reader Split */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Chapter Index Sidebar */}
          <aside className="min-w-0 space-y-4 lg:col-span-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {isHy ? 'Բովանդակություն' : 'Table of Contents'}
                </h2>
                <span className="font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
                  {stats.percent}%
                </span>
              </div>

              <div className="space-y-1.5">
                {selectedBook.chapters.map((ch, idx) => {
                  const active = idx === activeChapterIdx;
                  const chDone = !!progress.readChapters[ch.id];
                  const chMarked = !!progress.bookmarks[ch.id];
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => openBook(selectedBook.id, idx)}
                      className={`flex w-full items-start justify-between gap-2 rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                        active
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/40 dark:text-emerald-100'
                          : 'border-slate-100 bg-slate-50/70 text-slate-700 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold">
                          {ch.chapterNumber}. {ch.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {ch.readingMinutes} min read{chMarked ? ' · Bookmarked' : ''}
                        </div>
                      </div>
                      {chDone && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Study Margin Note */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <label
                htmlFor="book-chapter-note"
                className="mb-1.5 block font-display text-xs font-bold text-slate-800 dark:text-slate-200"
              >
                {isHy ? 'Գրքի Իմ Նշումները (Պահվում է Լոկալ)' : 'Chapter Margin Notes (Saved Locally)'}
              </label>
              <textarea
                id="book-chapter-note"
                rows={4}
                value={progress.notes[activeChapter.id] ?? ''}
                onChange={(e) => updateNote(activeChapter.id, e.target.value)}
                placeholder="Write key invariants, proof steps, or ideas..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>
          </aside>

          {/* Main Chapter Canvas */}
          <article className="min-w-0 space-y-6 rounded-xl border border-slate-200 bg-white p-6 lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  Chapter {activeChapter.chapterNumber} · {activeChapter.readingMinutes} min study
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {activeChapter.title}
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{activeChapter.summary}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleBookmark(activeChapter.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                    isBookmarked
                      ? 'border-amber-500 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                      : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isBookmarked ? 'Bookmarked' : 'Bookmark'}</span>
                </button>
                <button
                  type="button"
                  data-testid="book-mark-read-btn"
                  onClick={() => toggleChapterRead(activeChapter.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                    isRead
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-800'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{isRead ? 'Completed' : 'Mark Completed'}</span>
                </button>
              </div>
            </div>

            {activeChapter.formula && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 font-mono text-xs text-slate-900 dark:border-slate-800 dark:bg-slate-950 dark:text-emerald-300">
                <span className="mr-2 font-sans text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  Formal Invariant:
                </span>
                {activeChapter.formula}
              </div>
            )}

            {/* Prose Sections */}
            <div className="space-y-6" style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.7 }}>
              {activeChapter.sections.map((sec) => (
                <div key={sec.heading} className="space-y-2.5">
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                    {sec.heading}
                  </h3>
                  {sec.body.map((para, pIdx) => (
                    <p key={pIdx} className="max-w-[70ch] text-slate-700 dark:text-slate-300">
                      {para}
                    </p>
                  ))}
                  {sec.callout && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs font-medium text-emerald-950 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                      {sec.callout}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Live Chapter Code Proof Lab */}
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {activeChapter.codeSample.label}
                  </div>
                  <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    Runtime: {activeChapter.codeSample.languageId}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    data-testid="book-run-code-btn"
                    onClick={handleRunChapterCode}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Run Proof Code</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenInPlayground(
                        activeChapter.codeSample.code,
                        activeChapter.codeSample.languageId
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Open in IDE</span>
                  </button>
                </div>
              </div>

              <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-emerald-300">
                {activeChapter.codeSample.code}
              </pre>

              {sandboxOut.length > 0 && (
                <div
                  data-testid="book-code-output"
                  className="rounded-lg border border-slate-800 bg-black p-3 font-mono text-xs text-emerald-400"
                >
                  {sandboxOut.map((line, i) => (
                    <div key={i}>{line}</div>
                  ))}
                </div>
              )}
              {sandboxErr && (
                <div className="rounded-lg border border-rose-300 bg-rose-50 p-3 font-mono text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
                  {sandboxErr}
                </div>
              )}
              {sandboxHtml && (
                <iframe
                  title="Book HTML Proof Preview"
                  srcDoc={sandboxHtml}
                  sandbox="allow-scripts"
                  className="h-44 w-full rounded-lg border border-slate-200 bg-white dark:border-slate-700"
                />
              )}
            </div>

            {/* Checkpoint Quiz */}
            <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                Chapter Checkpoint Verification
              </div>
              <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">
                {activeChapter.checkpointQuiz.question}
              </p>
              <div className="mt-3 space-y-2">
                {activeChapter.checkpointQuiz.options.map((opt, idx) => {
                  const chosen = quizAnswer === idx;
                  const isCorrect = idx === activeChapter.checkpointQuiz.correctIndex;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setQuizAnswer(idx)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                        chosen
                          ? isCorrect
                            ? 'border-emerald-600 bg-emerald-50 font-semibold text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200'
                            : 'border-rose-500 bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                          : 'border-slate-200 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span>{opt}</span>
                      {chosen && <span>{isCorrect ? 'Verified Correct' : 'Review Chapter'}</span>}
                    </button>
                  );
                })}
              </div>
            </div>
          </article>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1360px] px-4 py-8 sm:px-6">
      <ResearchStudio locale={locale} />
      {/* Library Hero */}
      <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {ENGINEERING_BOOKS_CATALOG.length} Full Monographs · {totalChaptersCount} Interactive Chapters · Offline &amp; Zero-Server
            </div>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              {isHy
                ? 'PROSCHOOL Ինժեներական Գրքեր և Դասագրքեր'
                : 'Engineering Books, Textbooks & Systems Monographs'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {isHy
                ? 'Խորացված տեխնիկական գրքեր՝ CellKernel OS միկրոկեռնել, GitOps DNS և Edge CDN, ալգորիթմներ, խորը ուսուցում, կոմպիլյատորներ, բազաներ և WebRTC CRDT ցանցեր՝ կենդանի կոդով, բանաձևերով և աուդիո ընթերցմամբ։'
                : 'Read deep computer science textbooks on CellKernel OS, GitOps Edge CDNs, Algorithms, Neural Math, Compilers, Databases, and Rust—complete with live runnable code proofs, speech read-aloud, and Markdown export.'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-right dark:border-slate-800 dark:bg-slate-950">
            <div className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-white">
              {totalReadCount} / {totalChaptersCount}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Chapters Completed
            </div>
          </div>
        </div>

        {/* Search & Category Controls */}
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search engineering books and chapters"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isHy ? 'Որոնել գրքեր, գլուխներ, CellKernel, Attention...' : 'Search monographs, chapters, formulas (CellKernel, B-Tree, Attention)...'}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {['all', 'Systems & Kernels', 'AI & Algorithms', 'Security & Distributed', 'Web & UI Systems'].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  category === cat
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {cat === 'all' ? (isHy ? 'Բոլորը (12)' : 'All Books (12)') : cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Books Grid */}
      {filteredBooks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900">
          No books matched &quot;{query}&quot;. Try clearing your search filter.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredBooks.map(({ book, matchedChapters }) => {
            const stats = computeBookCompletionStats(book, progress.readChapters);
            return (
              <article
                key={book.id}
                className="flex min-w-0 flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-500/60 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="min-w-0">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {book.category} · {book.difficulty}
                    </span>
                    <span className="font-mono tabular-nums">{book.isbnRef}</span>
                  </div>

                  <h2 className="mt-2 font-display text-lg font-bold text-slate-900 dark:text-white">
                    {isHy ? book.titleHy : book.title}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    {book.subtitle}
                  </p>
                  <p className="mt-2.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {book.description}
                  </p>

                  <div className="mt-3 space-y-1 border-t border-slate-100 pt-3 dark:border-slate-800">
                    {matchedChapters.slice(0, 3).map((ch) => (
                      <div key={ch.id} className="truncate text-[11px] text-slate-600 dark:text-slate-400">
                        <BookMarked className="mr-1.5 inline h-3 w-3 text-emerald-600" aria-hidden="true" />
                        Ch {ch.chapterNumber}: {ch.title}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    {stats.readCount}/{stats.totalChapters} Ch · {stats.percent}%
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadBookMd(book)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      .md
                    </button>
                    <button
                      type="button"
                      onClick={() => openBook(book.id, 0)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                    >
                      <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isHy ? 'Կարդալ' : 'Read Book'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
