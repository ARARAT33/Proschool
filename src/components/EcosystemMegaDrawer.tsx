import { ArrowRight, Compass, Layers, Search, X } from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ECOSYSTEM_MENUS } from '../data/ecosystemData';
import type { EcosystemMenuItem, PlatformLocale } from '../types/proschool';

interface EcosystemMegaDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMenuItem: (item: EcosystemMenuItem) => void;
  locale: PlatformLocale;
}

export function EcosystemMegaDrawer({
  isOpen,
  onClose,
  onSelectMenuItem,
  locale = 'en',
}: EcosystemMegaDrawerProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 30);
    } else {
      setQuery('');
      setSelectedGroup('all');
    }
  }, [isOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const groups = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const item of ECOSYSTEM_MENUS) {
      if (!seen.has(item.group)) {
        seen.add(item.group);
        list.push(item.group);
      }
    }
    return list;
  }, []);

  const filteredItems = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return ECOSYSTEM_MENUS.filter((item) => {
      if (selectedGroup !== 'all' && item.group !== selectedGroup) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q)
      );
    });
  }, [deferredQuery, selectedGroup]);

  const groupedResults = useMemo(() => {
    const map = new Map<string, EcosystemMenuItem[]>();
    for (const item of filteredItems) {
      const existing = map.get(item.group);
      if (existing) {
        existing.push(item);
      } else {
        map.set(item.group, [item]);
      }
    }
    return Array.from(map.entries());
  }, [filteredItems]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={locale === 'hy' ? 'PROSCHOOL 120+ Մենյու և Ֆունկցիաներ' : 'PROSCHOOL 120+ Menus & Modules'}
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 p-3 pt-8 backdrop-blur-xs sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full max-w-[1220px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {locale === 'hy'
                  ? `PROSCHOOL Միասնական Մենյու (${ECOSYSTEM_MENUS.length} Ֆունկցիա)`
                  : `PROSCHOOL Unified Command Menu (${ECOSYSTEM_MENUS.length} Modules)`}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {locale === 'hy'
                  ? 'Ընտրեք ցանկացած ուղղություն՝ ուսուցում, կայքի կառուցիչ, AweUI, տվյալների բազա, API, Git կամ DevOps'
                  : 'Jump directly to any academy path, site builder, AweUI component, DB designer, API, Git, or DevOps tool'}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label={locale === 'hy' ? 'Փակել մեգա մենյուն' : 'Close mega menu'}
            onClick={onClose}
            className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:hover:bg-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Group Filter Strip */}
        <div className="space-y-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="relative">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === 'hy'
                  ? `Որոնել ${ECOSYSTEM_MENUS.length} մենյուների և ֆունկցիաների մեջ (օր.՝ SQL, AweUI, Embed, Git, Docker, React)...`
                  : `Filter across ${ECOSYSTEM_MENUS.length} menu capabilities...`
              }
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pr-4 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedGroup('all')}
              className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                selectedGroup === 'all'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              {locale === 'hy' ? `Բոլորը (${ECOSYSTEM_MENUS.length})` : `All (${ECOSYSTEM_MENUS.length})`}
            </button>
            {groups.map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setSelectedGroup(grp)}
                className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  selectedGroup === grp
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                {grp}
              </button>
            ))}
          </div>
        </div>

        {/* Categorized Action Grid */}
        <div className="flex-1 overflow-y-auto p-5">
          {groupedResults.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              {locale === 'hy'
                ? `«${query}» հարցումով մենյու չի գտնվել։`
                : `No menu actions matched "${query}".`}
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2">
              {groupedResults.map(([groupName, items]) => (
                <section
                  key={groupName}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200 pb-2 dark:border-slate-800">
                    <h3 className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-slate-900 dark:text-white">
                      <Layers className="h-3.5 w-3.5 text-emerald-600" />
                      <span>{groupName}</span>
                    </h3>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500">
                      {items.length}
                    </span>
                  </div>

                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          onSelectMenuItem(item);
                          onClose();
                        }}
                        className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-left text-xs font-medium text-slate-800 transition-colors hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-emerald-500 dark:hover:text-emerald-400"
                      >
                        <span className="line-clamp-1">{item.title}</span>
                        <ArrowRight className="h-3 w-3 shrink-0 text-slate-400" />
                      </button>
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
