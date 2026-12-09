import type {
  AweShellDockMode,
  UiAccentPreset,
  UiCodeFont,
  UiDensityMode,
  UiFontScale,
  UiPreferences,
} from '../types/proschool';

export const UI_PREFS_STORAGE_KEY = 'proschool_ui_preferences_v1';

export const DEFAULT_UI_PREFERENCES: UiPreferences = {
  accent: 'emerald',
  density: 'comfortable',
  fontScale: 'md',
  codeFont: 'jetbrains',
  shellDock: 'bottom',
  pinnedMenuIds: ['menu-1-1', 'menu-2-1', 'menu-7-1', 'menu-8-1', 'menu-10-1'],
};

export interface AccentPresetSpec {
  id: UiAccentPreset;
  label: string;
  labelHy: string;
  primary: string;
  primaryHover: string;
  swatchClass: string;
}

export const ACCENT_PRESETS: AccentPresetSpec[] = [
  {
    id: 'emerald',
    label: 'Emerald Lab',
    labelHy: 'Զմրուխտե Լաբ',
    primary: '#059669',
    primaryHover: '#047857',
    swatchClass: 'bg-emerald-600',
  },
  {
    id: 'cobalt',
    label: 'Cobalt Blueprint',
    labelHy: 'Կոբալտ Սխեմա',
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    swatchClass: 'bg-blue-600',
  },
  {
    id: 'amber',
    label: 'Amber Terminal',
    labelHy: 'Սաթե Տերմինալ',
    primary: '#d97706',
    primaryHover: '#b45309',
    swatchClass: 'bg-amber-600',
  },
  {
    id: 'violet',
    label: 'Violet Neural',
    labelHy: 'Մանուշակ ԱԲ',
    primary: '#7c3aed',
    primaryHover: '#6d28d9',
    swatchClass: 'bg-violet-600',
  },
];

export const DENSITY_PRESETS: { id: UiDensityMode; label: string; labelHy: string; desc: string }[] = [
  {
    id: 'comfortable',
    label: 'Comfortable',
    labelHy: 'Ստանդարտ',
    desc: 'Balanced spacing across studios and documentation cards.',
  },
  {
    id: 'compact',
    label: 'Compact Pro',
    labelHy: 'Խիտ Ռեժիմ',
    desc: 'Tighter cockpit padding & denser tool/menu layout.',
  },
  {
    id: 'focus',
    label: 'Focus Zen',
    labelHy: 'Կենտրոնացված',
    desc: 'Hides marketing banners inside workspaces for distraction-free coding.',
  },
];

const VALID_ACCENTS = new Set<UiAccentPreset>(['emerald', 'cobalt', 'amber', 'violet']);
const VALID_DENSITIES = new Set<UiDensityMode>(['comfortable', 'compact', 'focus']);
const VALID_SCALES = new Set<UiFontScale>(['sm', 'md', 'lg']);
const VALID_FONTS = new Set<UiCodeFont>(['jetbrains', 'fira', 'system']);
const VALID_DOCKS = new Set<AweShellDockMode>(['bottom', 'tall', 'floating']);

export function parseUiPreferences(raw: string | null | undefined): UiPreferences {
  if (!raw) return { ...DEFAULT_UI_PREFERENCES };
  try {
    const parsed = JSON.parse(raw) as Partial<UiPreferences>;
    return {
      accent: VALID_ACCENTS.has(parsed.accent as UiAccentPreset)
        ? (parsed.accent as UiAccentPreset)
        : DEFAULT_UI_PREFERENCES.accent,
      density: VALID_DENSITIES.has(parsed.density as UiDensityMode)
        ? (parsed.density as UiDensityMode)
        : DEFAULT_UI_PREFERENCES.density,
      fontScale: VALID_SCALES.has(parsed.fontScale as UiFontScale)
        ? (parsed.fontScale as UiFontScale)
        : DEFAULT_UI_PREFERENCES.fontScale,
      codeFont: VALID_FONTS.has(parsed.codeFont as UiCodeFont)
        ? (parsed.codeFont as UiCodeFont)
        : DEFAULT_UI_PREFERENCES.codeFont,
      shellDock: VALID_DOCKS.has(parsed.shellDock as AweShellDockMode)
        ? (parsed.shellDock as AweShellDockMode)
        : DEFAULT_UI_PREFERENCES.shellDock,
      pinnedMenuIds: Array.isArray(parsed.pinnedMenuIds)
        ? parsed.pinnedMenuIds.filter((x): x is string => typeof x === 'string').slice(0, 12)
        : [...DEFAULT_UI_PREFERENCES.pinnedMenuIds],
    };
  } catch {
    return { ...DEFAULT_UI_PREFERENCES };
  }
}

export function togglePinnedMenuId(prefs: UiPreferences, menuId: string): UiPreferences {
  const exists = prefs.pinnedMenuIds.includes(menuId);
  const nextPinned = exists
    ? prefs.pinnedMenuIds.filter((id) => id !== menuId)
    : [menuId, ...prefs.pinnedMenuIds].slice(0, 12);
  return { ...prefs, pinnedMenuIds: nextPinned };
}

export function applyUiPreferencesToDocument(prefs: UiPreferences): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-accent', prefs.accent);
  root.setAttribute('data-density', prefs.density);
  root.setAttribute('data-font-scale', prefs.fontScale);
  root.setAttribute('data-code-font', prefs.codeFont);

  const preset = ACCENT_PRESETS.find((a) => a.id === prefs.accent) ?? ACCENT_PRESETS[0];
  root.style.setProperty('--awe-primary', preset.primary);
  root.style.setProperty('--awe-primary-hover', preset.primaryHover);
}
