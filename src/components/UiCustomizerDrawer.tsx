import {
  Contrast,
  Languages,
  LayoutGrid,
  Moon,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Terminal,
  Type,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import type {
  AweShellDockMode,
  PlatformLocale,
  UiCodeFont,
  UiFontScale,
  UiPreferences,
} from '../types/proschool';
import {
  ACCENT_PRESETS,
  DEFAULT_UI_PREFERENCES,
  DENSITY_PRESETS,
} from '../utils/uiPreferences';

interface UiCustomizerDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  preferences: UiPreferences;
  onChangePreferences: (next: UiPreferences) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
  locale: PlatformLocale;
  onToggleLocale: () => void;
  onOpenAweShell: () => void;
}

export function UiCustomizerDrawer({
  isOpen,
  onClose,
  preferences,
  onChangePreferences,
  isDark,
  onToggleTheme,
  highContrast,
  onToggleHighContrast,
  locale,
  onToggleLocale,
  onOpenAweShell,
}: UiCustomizerDrawerProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isHy = locale === 'hy';

  const updatePref = <K extends keyof UiPreferences>(key: K, val: UiPreferences[K]) => {
    onChangePreferences({ ...preferences, [key]: val });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isHy ? 'Հարմարվող Ինտերֆեյսի Կարգավորումներ' : 'Adaptive Workspace UI Customizer'}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/55 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            <div>
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                {isHy ? 'Հարմարվող Ինտերֆեյս (UI Studio)' : 'Adaptive Workspace UI Customizer'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isHy
                  ? 'Կարգավորեք խտությունը, շեշտադրումը և տառաչափը իրական ժամանակում'
                  : 'Tune accent, density, typography, and AweShell dock live'}
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label={isHy ? 'Փակել կարգավորումները' : 'Close UI customizer'}
            onClick={onClose}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:hover:bg-slate-900 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-5 text-xs">
          {/* Quick Surface Modes */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              {isDark ? <Moon className="h-3.5 w-3.5 text-emerald-500" /> : <Sun className="h-3.5 w-3.5 text-emerald-600" />}
              <span>{isHy ? 'Թեմա, Կոնտրաստ և Լեզու' : 'Theme, Contrast & Language'}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-semibold text-slate-800 hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                {isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-700" />}
                <span>{isDark ? (isHy ? 'Լուսավոր' : 'Light') : (isHy ? 'Մութ' : 'Dark')}</span>
              </button>
              <button
                type="button"
                onClick={onToggleHighContrast}
                aria-pressed={highContrast}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 font-semibold ${
                  highContrast
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                }`}
              >
                <Contrast className="h-3.5 w-3.5" />
                <span>{isHy ? 'Կոնտրաստ' : 'Contrast'}</span>
              </button>
              <button
                type="button"
                onClick={onToggleLocale}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 font-mono font-semibold text-slate-800 hover:border-emerald-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
              >
                <Languages className="h-3.5 w-3.5 text-emerald-600" />
                <span>{isHy ? 'ՀԱՅ → ENG' : 'ENG → ՀԱՅ'}</span>
              </button>
            </div>
          </div>

          {/* Accent Palette */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <Palette className="h-3.5 w-3.5 text-emerald-600" />
              <span>{isHy ? 'Գունային Շեշտադրում' : 'Accent Palette'}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ACCENT_PRESETS.map((preset) => {
                const active = preferences.accent === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`accent-preset-${preset.id}`}
                    onClick={() => updatePref('accent', preset.id)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left transition-colors ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-emerald-500 dark:bg-slate-900'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <span className={`h-3.5 w-3.5 shrink-0 rounded-full ${preset.swatchClass}`} />
                    <span className="font-semibold">{isHy ? preset.labelHy : preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interface Density */}
          <div>
            <div className="mb-2.5 flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
              <LayoutGrid className="h-3.5 w-3.5 text-emerald-600" />
              <span>{isHy ? 'Ինտերֆեյսի Խտություն' : 'Workspace Density'}</span>
            </div>
            <div className="space-y-2">
              {DENSITY_PRESETS.map((d) => {
                const active = preferences.density === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    data-testid={`density-mode-${d.id}`}
                    onClick={() => updatePref('density', d.id)}
                    className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-200'
                        : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    <div className="font-semibold">{isHy ? d.labelHy : d.label}</div>
                    <div className="mt-0.5 text-[11px] opacity-80">{d.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Typography & Code Font */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <div className="mb-2 flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <Type className="h-3.5 w-3.5 text-emerald-600" />
                <span>{isHy ? 'Տառաչափ' : 'UI Scale'}</span>
              </div>
              <div className="flex gap-1.5">
                {(['sm', 'md', 'lg'] as UiFontScale[]).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => updatePref('fontScale', sc)}
                    className={`flex-1 rounded-lg border py-1.5 font-mono text-[11px] font-semibold uppercase ${
                      preferences.fontScale === sc
                        ? 'border-[var(--awe-primary)] bg-[var(--awe-primary)] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                    }`}
                  >
                    {sc}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 font-semibold text-slate-800 dark:text-slate-200">
                {isHy ? 'Կոդի Տառատեսակ' : 'Code Font'}
              </div>
              <select
                aria-label="Monospace code font"
                value={preferences.codeFont}
                onChange={(e) => updatePref('codeFont', e.target.value as UiCodeFont)}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-white"
              >
                <option value="jetbrains">JetBrains Mono</option>
                <option value="fira">Fira Code</option>
                <option value="system">System Mono</option>
              </select>
            </div>
          </div>

          {/* AweShell Dock Layout */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <Terminal className="h-3.5 w-3.5 text-emerald-600" />
                <span>{isHy ? 'AweShell Դիրք' : 'AweShell Console Layout'}</span>
              </span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAweShell();
                }}
                className="font-mono text-[11px] font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
              >
                {isHy ? 'Բացել AweShell (⌘J)' : 'Launch AweShell (⌘J)'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                ['bottom', isHy ? 'Ստորին' : 'Docked'],
                ['tall', isHy ? 'Ընդարձակ' : 'Tall Split'],
                ['floating', isHy ? 'Պատուհան' : 'Floating'],
              ] as [AweShellDockMode, string][]).map(([mode, lbl]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => updatePref('shellDock', mode)}
                  className={`rounded-lg border px-2.5 py-2 font-semibold ${
                    preferences.shellDock === mode
                      ? 'border-[var(--awe-primary)] bg-[var(--awe-primary)] text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => onChangePreferences({ ...DEFAULT_UI_PREFERENCES })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{isHy ? 'Վերականգնել' : 'Reset Defaults'}</span>
          </button>
          <span className="font-mono text-[11px] text-slate-500">
            accent={preferences.accent} · {preferences.density}
          </span>
        </div>
      </aside>
    </div>
  );
}
