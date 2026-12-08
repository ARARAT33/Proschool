import { ArrowRight, Search, X } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import type { PlatformLocale, SearchHit } from '../types/proschool';
import { searchPlatform, type SearchCorpus } from '../utils/searchEngine';

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  corpus: SearchCorpus;
  onSelectHit: (hit: SearchHit) => void;
  locale?: PlatformLocale;
}

const SUGGESTED_QUERIES = ['Python', 'Rust', 'Two Sum', 'LRU Cache', 'AweConnect', 'Base64', 'Bootstrap', 'SQL Injection'];

export function SearchModal({
  isOpen,
  onClose,
  corpus,
  onSelectHit,
  locale = 'en',
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const results = useMemo(() => {
    if (!deferredQuery.trim()) return [];
    return searchPlatform(deferredQuery, corpus, 24);
  }, [deferredQuery, corpus]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'hy' ? 'Գլոբալ որոնում PROSCHOOL-ում' : 'Global Search in PROSCHOOL'}
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/60 px-4 pt-16 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-5 w-5 text-slate-400 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'hy'
                ? `Որոնել ${corpus.languages.length.toLocaleString('en-US')}+ լեզու, ${corpus.tools.length.toLocaleString('en-US')}+ գործիք, տառատեսակ կամ անվտանգություն...`
                : `Search ${corpus.languages.length.toLocaleString('en-US')}+ languages, ${corpus.tools.length.toLocaleString('en-US')}+ tools, fonts, or security...`
            }
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <button
            type="button"
            aria-label={locale === 'hy' ? 'Փակել որոնումը' : 'Close search'}
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-3">
          {!query.trim() ? (
            <div className="p-2">
              <p className="mb-3 text-xs font-medium text-slate-500 dark:text-slate-400">
                {locale === 'hy' ? 'Հաճախ փնտրվող ուղղություններ' : 'Popular Searches'}
              </p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-emerald-500"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              {locale === 'hy'
                ? `«${query}» հարցումով արդյունք չի գտնվել։ Փորձեք այլ բանալի բառ (օր.՝ Python, Base64, Bootstrap, AweConnect)։`
                : `No matches found for "${query}". Try Python, Base64, Bootstrap, or AweConnect.`}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {results.map((hit) => (
                <li key={hit.id}>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectHit(hit);
                      onClose();
                    }}
                    className="flex w-full items-center justify-between gap-4 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/70"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {hit.title}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {hit.subtitle}
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
