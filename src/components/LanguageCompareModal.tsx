import { ArrowLeftRight, BookOpen, Check, Code2, Copy, Download, ExternalLink, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ProgrammingLanguage } from '../types/proschool';

interface LanguageCompareModalProps {
  isOpen: boolean;
  onClose: () => void;
  languages: ProgrammingLanguage[];
  onSelectLanguage: (id: string) => void;
  onOpenInPlayground: (code: string, languageId: string) => void;
}

export function LanguageCompareModal({
  isOpen,
  onClose,
  languages,
  onSelectLanguage,
  onOpenInPlayground,
}: LanguageCompareModalProps) {
  const [langAId, setLangAId] = useState('python');
  const [langBId, setLangBId] = useState('rust');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const langA = useMemo(
    () => languages.find((l) => l.id === langAId) ?? languages[0],
    [languages, langAId]
  );
  const langB = useMemo(
    () => languages.find((l) => l.id === langBId) ?? languages[1] ?? languages[0],
    [languages, langBId]
  );

  if (!isOpen || !langA || !langB) return null;

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  const handleSwap = () => {
    setLangAId(langB.id);
    setLangBId(langA.id);
  };

  const rows: { label: string; a: string; b: string; mono?: boolean }[] = [
    { label: 'Category', a: langA.categoryLabel, b: langB.categoryLabel },
    { label: 'Release Year', a: String(langA.year), b: String(langB.year), mono: true },
    { label: 'Paradigm', a: langA.paradigm, b: langB.paradigm },
    { label: 'Difficulty', a: langA.difficulty, b: langB.difficulty },
    { label: 'Extension', a: `.${langA.fileExtension}`, b: `.${langB.fileExtension}`, mono: true },
    { label: 'Package Manager', a: langA.packageManager, b: langB.packageManager },
    {
      label: 'Curriculum',
      a: `${langA.lessons.length} steps`,
      b: `${langB.lessons.length} steps`,
    },
  ];

  const codeRows: { label: string; a: string; b: string }[] = [
    {
      label: 'Install CLI Command',
      a: langA.installCommand,
      b: langB.installCommand,
    },
    {
      label: 'First Program (Hello World)',
      a: langA.lessons[0]?.starterCode ?? '',
      b: langB.lessons[0]?.starterCode ?? '',
    },
    {
      label: 'Loops & Iteration',
      a: langA.lessons[2]?.starterCode ?? '',
      b: langB.lessons[2]?.starterCode ?? '',
    },
    {
      label: 'Functions & Architecture',
      a: langA.lessons[3]?.starterCode ?? '',
      b: langB.lessons[3]?.starterCode ?? '',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-xs"
      role="presentation"
      onClick={onClose}
    >
      <dialog
        open
        aria-modal="true"
        aria-label="Programming language comparison"
        onClick={(e) => e.stopPropagation()}
        className="relative m-0 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Language Comparison Studio ({languages.length} languages)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Select any two technologies to compare syntax, tooling, and architecture side by side
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison"
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Language Selectors */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-slate-200 bg-slate-50 px-6 py-3.5 dark:border-slate-800 dark:bg-slate-950">
          <div>
            <label htmlFor="compare-lang-a" className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Language A
            </label>
            <select
              id="compare-lang-a"
              value={langA.id}
              onChange={(e) => setLangAId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {languages.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} (.{l.fileExtension})
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleSwap}
            aria-label="Swap languages"
            className="mt-4 inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>

          <div>
            <label htmlFor="compare-lang-b" className="mb-1 block text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Language B
            </label>
            <select
              id="compare-lang-b"
              value={langB.id}
              onChange={(e) => setLangBId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {languages.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} (.{l.fileExtension})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Scrollable Comparison Matrix */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Action Strip */}
          <div className="grid gap-4 md:grid-cols-2">
            {[langA, langB].map((lang) => (
              <div
                key={lang.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="min-w-0">
                  <div className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {lang.name}
                  </div>
                  <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {lang.tagline}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <a
                    href={lang.officialDownloadUrl}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`Download ${lang.name}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <Download className="h-3 w-3" />
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectLanguage(lang.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    <BookOpen className="h-3 w-3 text-emerald-600" />
                    <span>Lessons</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenInPlayground(lang.lessons[0]?.starterCode ?? '', lang.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-500"
                  >
                    <Code2 className="h-3 w-3" />
                    <span>Studio</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Spec Table */}
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                <tr>
                  <th className="w-40 px-4 py-2.5 font-semibold">Property</th>
                  <th className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                    {langA.name}
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">
                    {langB.name}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {rows.map((r) => (
                  <tr key={r.label} className="bg-white dark:bg-slate-900">
                    <td className="px-4 py-2.5 font-medium text-slate-500 dark:text-slate-400">
                      {r.label}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-slate-800 dark:text-slate-200 ${
                        r.mono ? 'font-mono tabular-nums' : ''
                      }`}
                    >
                      {r.a}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-slate-800 dark:text-slate-200 ${
                        r.mono ? 'font-mono tabular-nums' : ''
                      }`}
                    >
                      {r.b}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Side-by-side Code Blocks */}
          <div className="space-y-4">
            {codeRows.map((block) => (
              <div
                key={block.label}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950/60"
              >
                <div className="mb-2.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {block.label}
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {[
                    { key: `${block.label}-a`, name: langA.name, code: block.a },
                    { key: `${block.label}-b`, name: langB.name, code: block.b },
                  ].map((item) => (
                    <div
                      key={item.key}
                      className="overflow-hidden rounded-lg border border-slate-800 bg-slate-950"
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900 px-3 py-1.5 text-[11px] text-slate-400">
                        <span className="font-medium text-slate-200">{item.name}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.key, item.code)}
                          aria-label={`Copy ${item.name} code`}
                          className="inline-flex items-center gap-1 text-slate-400 hover:text-white"
                        >
                          {copiedId === item.key ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3" />
                          )}
                        </button>
                      </div>
                      <pre className="max-h-40 overflow-auto p-3 font-mono text-[11px] leading-relaxed text-emerald-200">
                        {item.code}
                      </pre>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </dialog>
    </div>
  );
}
