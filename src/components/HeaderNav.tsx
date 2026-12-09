import {
  Compass,
  Contrast,
  Languages,
  Menu,
  Search,
  SlidersHorizontal,
  Terminal as TerminalIcon,
  X,
} from 'lucide-react';
import { useState } from 'react';
import type { PlatformLocale, PlatformSection } from '../types/proschool';
import { UI_TRANSLATIONS } from '../utils/i18n';
import { PWAInstallButton } from './PWAInstallButton';

interface HeaderNavProps {
  activeSection: PlatformSection;
  onSelectSection: (section: PlatformSection) => void;
  onOpenSearch: () => void;
  onOpenMegaMenu: () => void;
  onOpenCustomizer: () => void;
  terminalOpen: boolean;
  onToggleTerminal: () => void;
  locale: PlatformLocale;
  onToggleLocale: () => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
}

const SECTION_ORDER: PlatformSection[] = [
  'workspace',
  'learn',
  'books',
  'ai',
  'arena',
  'playground',
  'tools',
  'security',
  'vault',
  'labs',
  'p2p',
  'ecosystem',
];

export function HeaderNav({
  activeSection,
  onSelectSection,
  onOpenSearch,
  onOpenMegaMenu,
  onOpenCustomizer,
  terminalOpen,
  onToggleTerminal,
  locale,
  onToggleLocale,
  highContrast,
  onToggleHighContrast,
}: HeaderNavProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const t = UI_TRANSLATIONS[locale];

  const handleNav = (id: PlatformSection) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-5">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            handleNav('learn');
          }}
          className="font-display text-base xl:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
        >
          PROSCHOOL
        </a>

        {/* Zone 2: Single-line Navigation */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-1.5 xl:gap-2.5 lg:flex">
          {SECTION_ORDER.map((id) => {
            const isActive = activeSection === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`relative py-1 text-[11px] xl:text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 ${
                  isActive
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                }`}
              >
                {t.nav[id]}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-[var(--awe-primary)]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Mega Menu, AweShell, Customizer, Locale, Contrast & Global Search */}
        <div className="flex items-center gap-1.5 shrink-0">
          <PWAInstallButton locale={locale} />

          <button
            type="button"
            onClick={onOpenMegaMenu}
            className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-800 transition-colors hover:border-emerald-500 hover:text-emerald-700 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Compass className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>{t.megaMenuBtn}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTerminal}
            aria-pressed={terminalOpen}
            className={`hidden sm:inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              terminalOpen
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
            }`}
          >
            <TerminalIcon className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.terminalBtn}</span>
            <kbd className="hidden rounded bg-slate-900/10 px-1 py-0.5 font-mono text-[10px] xl:inline dark:bg-white/10">
              ⌘J
            </kbd>
          </button>

          <button
            type="button"
            data-testid="ui-customizer-btn"
            onClick={onOpenCustomizer}
            aria-label={locale === 'hy' ? 'Հարմարեցնել ինտերֆեյսը' : 'Customize UI'}
            title={locale === 'hy' ? 'Հարմարվող Ինտերֆեյս' : 'Adaptive UI Customizer'}
            className="hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:border-emerald-500 hover:text-emerald-700 shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleLocale}
            aria-label={locale === 'hy' ? 'Switch language to English' : 'Switch language to Armenian'}
            className="hidden sm:inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 font-mono text-[11px] font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            <Languages className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            <span>{locale === 'hy' ? 'ՀԱՅ' : 'ENG'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleHighContrast}
            aria-pressed={highContrast}
            aria-label={t.highContrastOn}
            title={t.highContrastOn}
            className={`hidden md:inline-flex h-8 w-8 items-center justify-center rounded-lg border transition-colors shrink-0 ${
              highContrast
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-900'
            }`}
          >
            <Contrast className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:bg-emerald-600 dark:hover:bg-emerald-500"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.searchBtn}</span>
            <kbd className="hidden rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px] sm:inline">
              ⌘K
            </kbd>
          </button>

          <button
            type="button"
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 lg:hidden dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-900"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden dark:border-slate-800 dark:bg-slate-950">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {SECTION_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleNav(id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                  activeSection === id
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-900'
                }`}
              >
                {t.nav[id]}
              </button>
            ))}
          </nav>
          <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-200 pt-3 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onToggleTerminal();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-200"
            >
              <TerminalIcon className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t.terminalBtn} (⌘J)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenMegaMenu();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-200"
            >
              <Compass className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t.megaMenuBtn}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                onOpenCustomizer();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:text-slate-200"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-600" />
              <span>{locale === 'hy' ? 'UI Կարգավորում' : 'Customize UI'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleLocale}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 font-mono text-xs font-semibold text-slate-700 dark:border-slate-700 dark:text-slate-200"
            >
              <Languages className="h-3.5 w-3.5 text-emerald-600" />
              <span>{locale === 'hy' ? 'ՀԱՅ / ENG' : 'ENG / ՀԱՅ'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleHighContrast}
              className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                highContrast
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-slate-200 text-slate-700 dark:border-slate-700 dark:text-slate-200'
              }`}
            >
              <Contrast className="h-3.5 w-3.5" />
              <span>{t.highContrastOn}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
