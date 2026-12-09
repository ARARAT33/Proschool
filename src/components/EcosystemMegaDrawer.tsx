import {
  ArrowRight,
  Compass,
  Layers,
  Pin,
  PinOff,
  Search,
  SlidersHorizontal,
  Terminal,
  X,
} from 'lucide-react';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ECOSYSTEM_MENUS } from '../data/ecosystemData';
import type { EcosystemMenuItem, PlatformLocale } from '../types/proschool';

interface EcosystemMegaDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectMenuItem: (item: EcosystemMenuItem) => void;
  locale: PlatformLocale;
  pinnedMenuIds: string[];
  onTogglePin: (menuId: string) => void;
  onRunQuickShellCommand: (cmd: string) => void;
  onOpenUiCustomizer: () => void;
}

export function EcosystemMegaDrawer({
  isOpen,
  onClose,
  onSelectMenuItem,
  locale = 'en',
  pinnedMenuIds,
  onTogglePin,
  onRunQuickShellCommand,
  onOpenUiCustomizer,
}: EcosystemMegaDrawerProps) {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [denseMode, setDenseMode] = useState(true);
  const [quickCmd, setQuickCmd] = useState('');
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
    const counts = new Map<string, number>();
    for (const item of ECOSYSTEM_MENUS) {
      counts.set(item.group, (counts.get(item.group) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, []);

  const pinnedItems = useMemo(
    () =>
      pinnedMenuIds
        .map((id) => ECOSYSTEM_MENUS.find((m) => m.id === id))
        .filter((m): m is EcosystemMenuItem => Boolean(m)),
    [pinnedMenuIds]
  );

  const filteredItems = useMemo(() => {
    const q = deferredQuery.trim().toLowerCase();
    return ECOSYSTEM_MENUS.filter((item) => {
      if (selectedGroup !== 'all' && item.group !== selectedGroup) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        item.section.toLowerCase().includes(q) ||
        (item.badge && item.badge.toLowerCase().includes(q))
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

  const isHy = locale === 'hy';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isHy ? 'PROSCHOOL 145+ Մենյու և Ֆունկցիաներ' : 'PROSCHOOL 145+ Unified Command Matrix'}
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/70 p-2 pt-5 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[91vh] w-full max-w-[1320px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
        {/* Top Command Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <Compass className="h-5 w-5 text-emerald-600" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                {isHy
                  ? `PROSCHOOL Միասնական Մենյու (${ECOSYSTEM_MENUS.length} Մոդուլ · Խիտ Ռեժիմ)`
                  : `PROSCHOOL Unified Command Matrix (${ECOSYSTEM_MENUS.length} Modules)`}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isHy
                  ? 'Ընտրեք կամ ամրացրեք ցանկացած ԱԲ, IDE, P2P Թիմ, Գործիք կամ AweShell հրաման'
                  : 'Pin favorites, filter by studio, or execute an AweShell command inline'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setDenseMode((d) => !d)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              {denseMode ? (isHy ? 'Խիտ 3-Սյուն' : 'Dense 3-Col') : (isHy ? 'Ստանդարտ 2-Սյուն' : 'Wide 2-Col')}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUiCustomizer();
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-600" />
              <span>{isHy ? 'UI Կարգավորում' : 'Customize UI'}</span>
            </button>
            <button
              type="button"
              aria-label={isHy ? 'Փակել մեգա մենյուն' : 'Close mega menu'}
              onClick={onClose}
              className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:hover:bg-slate-900 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Search, AweShell Quick Launch & Pinned Favorites */}
        <div className="space-y-2.5 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
          <div className="grid gap-2 lg:grid-cols-12">
            <div className="relative lg:col-span-7">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                ref={inputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isHy
                    ? `Որոնել ${ECOSYSTEM_MENUS.length} մոդուլների մեջ (AI, Attention, IDE, Rust, P2P, AweShell)...`
                    : `Filter ${ECOSYSTEM_MENUS.length} modules (AI, Attention, VS IDE, P2P Huddle, 4.45B Blueprint)...`
                }
                className="w-full rounded-lg border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            {/* Direct AweShell Command Launcher */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!quickCmd.trim()) return;
                onClose();
                onRunQuickShellCommand(quickCmd.trim());
                setQuickCmd('');
              }}
              className="flex gap-1.5 lg:col-span-5"
            >
              <div className="relative flex-1">
                <Terminal
                  className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-emerald-500"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={quickCmd}
                  onChange={(e) => setQuickCmd(e.target.value)}
                  aria-label="Run AweShell command"
                  placeholder="aweshell > train xor 80 | open ai | theme dark"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1.5 pr-3 pl-8 font-mono text-[11px] text-emerald-300 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-emerald-600 px-3 py-1.5 font-mono text-[11px] font-semibold text-white hover:bg-emerald-500 whitespace-nowrap shrink-0"
              >
                {isHy ? 'Կատարել' : 'Run CLI'}
              </button>
            </form>
          </div>

          {/* Pinned Favorites Strip */}
          {pinnedItems.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold uppercase text-slate-500">
                <Pin className="h-3 w-3 text-emerald-600" />
                {isHy ? 'Ամրացված՝' : 'Pinned:'}
              </span>
              {pinnedItems.map((item) => (
                <button
                  key={`pin-${item.id}`}
                  type="button"
                  onClick={() => {
                    onSelectMenuItem(item);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-50/70 px-2 py-0.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-200"
                >
                  <span className="truncate max-w-[180px]">{item.title}</span>
                  {item.badge && (
                    <span className="font-mono text-[9px] text-emerald-700 dark:text-emerald-400">
                      {item.badge}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {/* Compact Category Filter Strip */}
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setSelectedGroup('all')}
              className={`rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors ${
                selectedGroup === 'all'
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
              }`}
            >
              {isHy ? `Բոլորը (${ECOSYSTEM_MENUS.length})` : `All (${ECOSYSTEM_MENUS.length})`}
            </button>
            {groups.map(([grp, count]) => (
              <button
                key={grp}
                type="button"
                onClick={() => setSelectedGroup(grp)}
                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                  selectedGroup === grp
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                }`}
              >
                {grp} ({count})
              </button>
            ))}
          </div>
        </div>

        {/* Dense Categorized Cockpit Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          {groupedResults.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              {isHy
                ? `«${query}» հարցումով մենյու չի գտնվել։`
                : `No menu actions matched "${query}".`}
            </div>
          ) : (
            <div className={`grid gap-3 ${denseMode ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-2'}`}>
              {groupedResults.map(([groupName, items]) => (
                <section
                  key={groupName}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/50"
                >
                  <div className="mb-2 flex items-center justify-between gap-2 border-b border-slate-200 pb-1.5 dark:border-slate-800">
                    <h3 className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-slate-900 dark:text-white">
                      <Layers className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      <span className="truncate">{groupName}</span>
                    </h3>
                    <span className="font-mono text-[10px] font-semibold tabular-nums text-slate-500">
                      {items.length}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {items.map((item) => {
                      const isPinned = pinnedMenuIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          className="group flex items-center gap-1 rounded-md border border-slate-200/80 bg-white px-2 py-1 text-[11px] transition-colors hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-950"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectMenuItem(item);
                              onClose();
                            }}
                            className="flex min-w-0 flex-1 items-center justify-between gap-1.5 text-left font-medium text-slate-800 group-hover:text-emerald-700 dark:text-slate-200 dark:group-hover:text-emerald-400"
                          >
                            <span className="truncate">{item.title}</span>
                            <span className="flex items-center gap-1 shrink-0">
                              {item.badge && (
                                <span className="rounded bg-slate-100 px-1 py-0.2 font-mono text-[9px] text-slate-500 dark:bg-slate-900 dark:text-slate-400">
                                  {item.badge}
                                </span>
                              )}
                              <ArrowRight className="h-3 w-3 text-slate-400 opacity-60 group-hover:opacity-100" />
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onTogglePin(item.id)}
                            aria-label={isPinned ? `Unpin ${item.title}` : `Pin ${item.title}`}
                            title={isPinned ? 'Unpin' : 'Pin'}
                            className={`rounded p-0.5 transition-colors ${
                              isPinned
                                ? 'text-emerald-600'
                                : 'text-slate-300 hover:text-slate-600 dark:text-slate-700 dark:hover:text-slate-300'
                            }`}
                          >
                            {isPinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                          </button>
                        </div>
                      );
                    })}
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
