import type { Locale, RetrogradeStyle, TerminologyStyle } from '../i18n/terms.ts';
import type { ChartLayers, ChartStyle } from '../components/VedicChartSvg.tsx';
import type { DesktopLayoutPreference } from './layoutMode.ts';

export type Theme = 'paper' | 'graphite';

export interface UiPrefs {
  theme: Theme;
  locale: Locale;
  terminology: TerminologyStyle;
  chartStyle: ChartStyle;
  retroStyle: RetrogradeStyle;
  layers: ChartLayers;
  drawerPinned: boolean;
  termHints: boolean;
  desktopLayout: DesktopLayoutPreference;
}

const UI_PREFS_KEY = 'jyotish_ui_prefs_v1';

export const DEFAULT_UI_PREFS: UiPrefs = {
  theme: 'paper',
  locale: 'ru',
  terminology: 'localized',
  chartStyle: 'north',
  retroStyle: 'parentheses',
  layers: {
    degrees: true,
    statuses: true,
    upagrahas: false,
    chalitShift: true,
    moonHouses: false,
    yogaMarkers: false,
  },
  drawerPinned: false,
  termHints: true,
  desktopLayout: 'studio',
};

function getSafeStorage(): Storage | null {
  try {
    if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) return null;
    const ls = globalThis.localStorage;
    if (!ls || typeof ls.getItem !== 'function' || typeof ls.setItem !== 'function') return null;
    return ls;
  } catch {
    return null;
  }
}

export function loadUiPrefs(): UiPrefs {
  try {
    const ls = getSafeStorage();
    if (!ls) return DEFAULT_UI_PREFS;
    const raw = ls.getItem(UI_PREFS_KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<UiPrefs> | null) : null;
    const obj = parsed && typeof parsed === 'object' ? parsed : null;

    const legacyTheme = ls.getItem('jyotish_theme');
    const legacyLocale = ls.getItem('jyotish_locale');

    const theme: Theme =
      obj?.theme === 'graphite' || obj?.theme === 'paper'
        ? obj.theme
        : legacyTheme === 'graphite'
          ? 'graphite'
          : 'paper';
    const locale: Locale =
      obj?.locale === 'en' || obj?.locale === 'ru'
        ? obj.locale
        : legacyLocale === 'en'
          ? 'en'
          : 'ru';
    const terminology: TerminologyStyle =
      obj?.terminology === 'sanskrit' ? 'sanskrit' : 'localized';
    const chartStyle: ChartStyle = obj?.chartStyle === 'south' ? 'south' : 'north';
    const retroStyle: RetrogradeStyle =
      obj?.retroStyle === 'index_r' || obj?.retroStyle === 'rx'
        ? obj.retroStyle
        : 'parentheses';
    const rawLayers = obj?.layers;
    const layers: ChartLayers = {
      degrees: typeof rawLayers?.degrees === 'boolean' ? rawLayers.degrees : DEFAULT_UI_PREFS.layers.degrees,
      statuses: typeof rawLayers?.statuses === 'boolean' ? rawLayers.statuses : DEFAULT_UI_PREFS.layers.statuses,
      upagrahas: typeof rawLayers?.upagrahas === 'boolean' ? rawLayers.upagrahas : DEFAULT_UI_PREFS.layers.upagrahas,
      chalitShift: typeof rawLayers?.chalitShift === 'boolean' ? rawLayers.chalitShift : DEFAULT_UI_PREFS.layers.chalitShift,
      moonHouses: typeof rawLayers?.moonHouses === 'boolean' ? rawLayers.moonHouses : DEFAULT_UI_PREFS.layers.moonHouses,
      yogaMarkers: typeof rawLayers?.yogaMarkers === 'boolean' ? rawLayers.yogaMarkers : false,
    };
    const drawerPinned = typeof obj?.drawerPinned === 'boolean' ? obj.drawerPinned : false;
    const termHints = typeof obj?.termHints === 'boolean' ? obj.termHints : true;
    const desktopLayout: DesktopLayoutPreference =
      obj?.desktopLayout === 'panorama' ? 'panorama' : 'studio';

    return {
      theme,
      locale,
      terminology,
      chartStyle,
      retroStyle,
      layers,
      drawerPinned,
      termHints,
      desktopLayout,
    };
  } catch {
    return DEFAULT_UI_PREFS;
  }
}

export function saveUiPrefs(prefs: UiPrefs): void {
  try {
    const ls = getSafeStorage();
    if (!ls) return;
    ls.setItem(UI_PREFS_KEY, JSON.stringify(prefs));
    // Mirror theme & locale to flat keys read synchronously by the inline boot screen in index.html
    ls.setItem('jyotish_theme', prefs.theme);
    ls.setItem('jyotish_locale', prefs.locale);
  } catch {
    // ignore storage errors in private mode / quota exceeded
  }
}
