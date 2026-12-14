import type {
  PediaDockMode,
  PediaFontScale,
  PediaReadingMode,
  SanskritScriptMode,
} from '@jyotish/knowledge/routing';
import type { ChartLayers, ChartStyle } from '../components/VedicChartSvg.tsx';
import type { Locale, RetrogradeStyle, TerminologyStyle } from '../i18n/terms.ts';
import type { ClockFormat, DateFormatId } from '../utils/dateTimeInput.ts';
import { channelKey } from './channel.ts';
import type { DesktopLayoutPreference } from './layoutMode.ts';
import type { WorkflowPresetId } from './workflowPresets.ts';

export type Theme = 'paper' | 'graphite';

export type ExperienceMode = 'astrologer' | 'simple';

export type ClockFormatOverrides = Partial<Record<Locale, ClockFormat>>;

export const TABLE_VIEWS = [
  'positions',
  'shadbala',
  'details',
  'houses',
  'vargas',
  'chakra',
  'centers',
  'ashtakavarga',
  'plain',
] as const;
export type TableView = (typeof TABLE_VIEWS)[number];

export interface DismissedHints {
  privacy?: boolean;
  positions?: boolean;
  shadbala?: boolean;
  houses?: boolean;
  vargas?: boolean;
  nakshatras?: boolean;
  ashtakavarga?: boolean;
  periodLookup?: boolean;
  transits?: boolean;
  transitOverlay?: boolean;
  demoWelcome?: boolean;
  chartRotation?: boolean;
  rashiDrishti?: boolean;
  yogas?: boolean;
  /** Контекстная мини-легенда подсветки домов при первом клике по грахе */
  chartHighlight: boolean;
}

export interface DayCity {
  nameRu: string;
  nameEn: string;
  country: string;
  latitude: number;
  longitude: number;
  ianaTimezone: string;
}

function sanitizeCity(city: DayCity | null | undefined): DayCity | null {
  if (!city || typeof city !== 'object') return null;
  const { nameRu, nameEn, country, latitude, longitude, ianaTimezone } = city;
  if (
    typeof nameRu !== 'string' ||
    typeof nameEn !== 'string' ||
    !nameEn ||
    typeof country !== 'string' ||
    typeof ianaTimezone !== 'string' ||
    !Number.isFinite(latitude) ||
    Math.abs(latitude) > 90 ||
    !Number.isFinite(longitude) ||
    Math.abs(longitude) > 180
  )
    return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: ianaTimezone });
    return { nameRu, nameEn, country, latitude, longitude, ianaTimezone };
  } catch {
    return null;
  }
}

export interface UiPrefs {
  experienceMode: ExperienceMode;
  /** Last chosen task scenario; `presetCustom` marks manual divergence. */
  activePresetId: WorkflowPresetId;
  presetCustom: boolean;
  showChakrasTable: boolean;
  hideIdentity: boolean;
  dayCity: DayCity | null;
  startWithDay: boolean;
  pinnedCharts: string[];
  tableView: TableView;
  theme: Theme;
  locale: Locale;
  terminology: TerminologyStyle;
  chartStyle: ChartStyle;
  retroStyle: RetrogradeStyle;
  layers: ChartLayers;
  drawerPinned: boolean;
  termHints: boolean;
  desktopLayout: DesktopLayoutPreference;
  enDateFormatOverride: DateFormatId | null;
  clockFormatOverrides: ClockFormatOverrides;
  dismissedHints: DismissedHints;
  pediaDockMode: PediaDockMode;
  pediaReadingMode: PediaReadingMode;
  pediaSanskritScript: SanskritScriptMode;
  pediaFontScale: PediaFontScale;
}

export const UI_PREFS_KEY = channelKey('jyotish_ui_prefs_v1');
const LEGACY_EN_DATE_FORMAT_KEY = channelKey('jyotish_en_date_format');
const LEGACY_CLOCK_FORMAT_KEY = channelKey('jyotish_clock_format');

const VALID_EN_DATE_FORMATS = new Set<DateFormatId>(['dmy-slash', 'mdy-slash', 'ymd-dash']);
const VALID_WORKFLOW_PRESETS = new Set<WorkflowPresetId>([
  'simple',
  'reading',
  'strength',
  'forecast',
  'jaimini',
  'relationships',
  'career',
  'rectification',
]);

export const DEFAULT_UI_PREFS: UiPrefs = {
  experienceMode: 'astrologer',
  activePresetId: 'reading',
  presetCustom: false,
  showChakrasTable: false,
  hideIdentity: false,
  startWithDay: false,
  dayCity: null,
  pinnedCharts: [],
  tableView: 'positions',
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
    charaKarakas: false,
    ashtakavargaSav: false,
    transits: false,
    arudhas: false,
    rashiDrishti: false,
  },
  drawerPinned: false,
  termHints: true,
  desktopLayout: 'studio',
  enDateFormatOverride: null,
  clockFormatOverrides: {},
  dismissedHints: {
    chartHighlight: false,
  },
  pediaDockMode: 'auto',
  pediaReadingMode: 'parallel',
  pediaSanskritScript: 'both',
  pediaFontScale: 'md',
};

function sanitizeEnDateFormat(raw: unknown): DateFormatId | null {
  return typeof raw === 'string' && VALID_EN_DATE_FORMATS.has(raw as DateFormatId)
    ? (raw as DateFormatId)
    : null;
}

function sanitizeClockOverrides(raw: unknown): ClockFormatOverrides {
  if (!raw || typeof raw !== 'object') return {};
  const src = raw as Record<string, unknown>;
  const out: ClockFormatOverrides = {};
  if (src.ru === '24h' || src.ru === '12h') out.ru = src.ru;
  if (src.en === '24h' || src.en === '12h') out.en = src.en;
  return out;
}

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

    const legacyTheme = ls.getItem(channelKey('jyotish_theme'));
    const legacyLocale = ls.getItem(channelKey('jyotish_locale'));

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
      obj?.retroStyle === 'index_r' || obj?.retroStyle === 'rx' ? obj.retroStyle : 'parentheses';
    const rawLayers = obj?.layers;
    const layers: ChartLayers = {
      degrees:
        typeof rawLayers?.degrees === 'boolean'
          ? rawLayers.degrees
          : DEFAULT_UI_PREFS.layers.degrees,
      statuses:
        typeof rawLayers?.statuses === 'boolean'
          ? rawLayers.statuses
          : DEFAULT_UI_PREFS.layers.statuses,
      upagrahas:
        typeof rawLayers?.upagrahas === 'boolean'
          ? rawLayers.upagrahas
          : DEFAULT_UI_PREFS.layers.upagrahas,
      chalitShift:
        typeof rawLayers?.chalitShift === 'boolean'
          ? rawLayers.chalitShift
          : DEFAULT_UI_PREFS.layers.chalitShift,
      moonHouses:
        typeof rawLayers?.moonHouses === 'boolean'
          ? rawLayers.moonHouses
          : DEFAULT_UI_PREFS.layers.moonHouses,
      yogaMarkers: typeof rawLayers?.yogaMarkers === 'boolean' ? rawLayers.yogaMarkers : false,
      charaKarakas: typeof rawLayers?.charaKarakas === 'boolean' ? rawLayers.charaKarakas : false,
      ashtakavargaSav:
        typeof rawLayers?.ashtakavargaSav === 'boolean' ? rawLayers.ashtakavargaSav : false,
      transits: typeof rawLayers?.transits === 'boolean' ? rawLayers.transits : false,
      arudhas: typeof rawLayers?.arudhas === 'boolean' ? rawLayers.arudhas : false,
      rashiDrishti: typeof rawLayers?.rashiDrishti === 'boolean' ? rawLayers.rashiDrishti : false,
    };
    const drawerPinned = typeof obj?.drawerPinned === 'boolean' ? obj.drawerPinned : false;
    const termHints = typeof obj?.termHints === 'boolean' ? obj.termHints : true;
    const desktopLayout: DesktopLayoutPreference =
      obj?.desktopLayout === 'panorama' ? 'panorama' : 'studio';

    const enDateFormatOverride =
      obj && 'enDateFormatOverride' in obj
        ? sanitizeEnDateFormat(obj.enDateFormatOverride)
        : sanitizeEnDateFormat(ls.getItem(LEGACY_EN_DATE_FORMAT_KEY));

    let clockFormatOverrides: ClockFormatOverrides;
    if (obj && 'clockFormatOverrides' in obj) {
      clockFormatOverrides = sanitizeClockOverrides(obj.clockFormatOverrides);
    } else {
      try {
        const legacyClockRaw = ls.getItem(LEGACY_CLOCK_FORMAT_KEY);
        clockFormatOverrides = legacyClockRaw
          ? sanitizeClockOverrides(JSON.parse(legacyClockRaw))
          : {};
      } catch {
        clockFormatOverrides = {};
      }
    }

    const rawHints = obj?.dismissedHints;
    const dismissedHints: DismissedHints = {
      ...(rawHints?.privacy === true ? { privacy: true } : {}),
      ...(rawHints?.transits === true ? { transits: true } : {}),
      ...(rawHints?.transitOverlay === true ? { transitOverlay: true } : {}),
      ...(rawHints?.demoWelcome === true ? { demoWelcome: true } : {}),
      ...(rawHints?.chartRotation === true ? { chartRotation: true } : {}),
      ...(rawHints?.rashiDrishti === true ? { rashiDrishti: true } : {}),
      ...(rawHints?.yogas === true ? { yogas: true } : {}),
      ...(rawHints?.shadbala === true ? { shadbala: true } : {}),
      ...(rawHints?.periodLookup === true ? { periodLookup: true } : {}),
      ...(rawHints?.houses === true ? { houses: true } : {}),
      ...(rawHints?.ashtakavarga === true ? { ashtakavarga: true } : {}),
      ...(rawHints?.vargas === true ? { vargas: true } : {}),
      ...(rawHints?.nakshatras === true ? { nakshatras: true } : {}),
      ...(rawHints?.positions === true ? { positions: true } : {}),
      chartHighlight:
        typeof rawHints?.chartHighlight === 'boolean'
          ? rawHints.chartHighlight
          : DEFAULT_UI_PREFS.dismissedHints.chartHighlight,
    };

    const pediaDockMode: PediaDockMode =
      obj?.pediaDockMode === 'docked' || obj?.pediaDockMode === 'workspace'
        ? obj.pediaDockMode
        : 'auto';
    const pediaReadingMode: PediaReadingMode =
      obj?.pediaReadingMode === 'translation' || obj?.pediaReadingMode === 'sanskrit'
        ? obj.pediaReadingMode
        : 'parallel';
    const pediaSanskritScript: SanskritScriptMode =
      obj?.pediaSanskritScript === 'devanagari' || obj?.pediaSanskritScript === 'iast'
        ? obj.pediaSanskritScript
        : 'both';
    const pediaFontScale: PediaFontScale =
      obj?.pediaFontScale === 'sm' || obj?.pediaFontScale === 'lg' ? obj.pediaFontScale : 'md';

    const rawTableView = TABLE_VIEWS.find((v) => v === obj?.tableView);
    const showChakrasTable = obj?.showChakrasTable === true;
    const experienceMode: ExperienceMode =
      obj?.experienceMode === 'simple' ? 'simple' : 'astrologer';
    const activePresetId: WorkflowPresetId = VALID_WORKFLOW_PRESETS.has(
      obj?.activePresetId as WorkflowPresetId,
    )
      ? (obj?.activePresetId as WorkflowPresetId)
      : 'reading';
    const presetCustom = obj?.presetCustom === true;
    // Keep only structural table sub-views in tableView; ashtakavarga/nakshatras are top-level tabs.
    const tableView: TableView =
      rawTableView === 'positions' ||
      rawTableView === 'shadbala' ||
      rawTableView === 'details' ||
      rawTableView === 'houses' ||
      rawTableView === 'vargas' ||
      (rawTableView === 'centers' && showChakrasTable)
        ? rawTableView
        : 'positions';

    return {
      experienceMode,
      activePresetId,
      presetCustom,
      showChakrasTable,
      hideIdentity: obj?.hideIdentity === true,
      dayCity: sanitizeCity(obj?.dayCity),
      startWithDay: obj?.startWithDay === true,
      pinnedCharts: Array.isArray(obj?.pinnedCharts)
        ? [...new Set(obj.pinnedCharts.filter((id) => typeof id === 'string' && id.length > 0))]
        : [],
      tableView,
      theme,
      locale,
      terminology,
      chartStyle,
      retroStyle,
      layers,
      drawerPinned,
      termHints,
      desktopLayout,
      enDateFormatOverride,
      clockFormatOverrides,
      dismissedHints,
      pediaDockMode,
      pediaReadingMode,
      pediaSanskritScript,
      pediaFontScale,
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
    ls.setItem(channelKey('jyotish_theme'), prefs.theme);
    ls.setItem(channelKey('jyotish_locale'), prefs.locale);
  } catch {
    // ignore storage errors in private mode / quota exceeded
  }
}
