import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_GRAHAS,
  LocalOpenEntitlementProvider,
  PRESET_CLASSIC_RU,
  PRESET_JHORA_SJC,
  SHODASHAVARGAS,
  STORAGE_SCHEMA_VERSION,
  decodeChartFromHash,
  encodeChartToHash,
  formatDms,
  localToUtDateTime,
  parseJhdFile,
  serializeToJhd,
  type CalculationConfig,
  type CalendarSystem,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  type SavedChartRecord,
} from '@jyotish/core';
import { formatOffsetSeconds } from '@jyotish/geo/format';
import type { CityRecord } from '@jyotish/geo/cities';
import type { TimezoneResolution } from '@jyotish/geo';
import { KNOWLEDGE_COUNTS } from '@jyotish/knowledge/meta';
import type { ChartYogaReport, DetectedYoga, YogaLens } from '@jyotish/rules';
import {
  BookOpen,
  BookmarkPlus,
  Check,
  Columns4,
  Database,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Layers,
  LayoutGrid,
  Link2,
  Moon,
  MoreHorizontal,
  PenLine,
  Pin,
  PinOff,
  Plus,
  Printer,
  Save,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Table2,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { sharedComputeService, type EpheStatusSnapshot } from './services/computeService.ts';
import {
  finishBootScreen,
  registerServiceWorkerDeferred,
  reportBootProgress,
} from './services/bootProgress.ts';
import { safeCopyText } from './services/clipboard.ts';
import {
  DEMO_CHARTS,
  chartRepository,
  createChartId,
  isUntouchedDemoChart,
} from './services/chartDb.ts';
import { sharedAppUpdater, type AppUpdateSnapshot } from './services/appUpdater.ts';
import {
  FAMOUS_CHARTS_COUNT,
  FAMOUS_CHART_CATEGORIES,
  famousChartToSavedRecord,
  matchesFamousQuery,
  type FamousChartCategory,
  type FamousChartEntry,
} from './data/roddenMeta.ts';
import { STARTER_CHARTS_BY_ID } from './data/starterCharts.ts';
import {
  ensureOfflineCitiesIndexed,
  lookupTimezoneByCoords,
  resolveHistoricalTimezone,
  searchOfflineCities,
  searchOnlineOsm,
} from './services/geoService.ts';
import {
  TERM_EXPLANATIONS,
  UI_TEXT,
  formatAyanamshaName,
  formatDignity,
  formatGrahaName,
  formatRashiName,
  formatRetroTableBadge,
  formatVaraCounterpart,
  formatVaraName,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from './i18n/terms.ts';
import {
  VedicChartSvg,
  getChartViewLagnaSign,
  getChartViewMeta,
  getChartViewShortTab,
  type ChartLayers,
  type ChartStyle,
  type ChartViewId,
} from './components/VedicChartSvg.tsx';
const loadDashaTree = () =>
  import('./components/DashaTree.tsx').then((m) => ({ default: m.DashaTree }));
const loadAskAiModal = () =>
  import('./components/AskAiModal.tsx').then((m) => ({ default: m.AskAiModal }));
const loadCalcSettingsModal = () =>
  import('./components/CalcSettingsModal.tsx').then((m) => ({ default: m.CalcSettingsModal }));
const loadPrintSheet = () =>
  import('./components/PrintSheet.tsx').then((m) => ({ default: m.PrintSheet }));
const loadJyotishpediaModal = () =>
  import('./components/JyotishpediaModal.tsx').then((m) => ({ default: m.JyotishpediaModal }));

let rulesModulePromise: Promise<typeof import('@jyotish/rules')> | null = null;
function loadRulesModule(): Promise<typeof import('@jyotish/rules')> {
  if (!rulesModulePromise) {
    rulesModulePromise = import('@jyotish/rules').catch((err) => {
      rulesModulePromise = null;
      throw err;
    });
  }
  return rulesModulePromise;
}

let famousChartsModulePromise: Promise<typeof import('./data/famousCharts.ts')> | null = null;
function loadFamousChartsModule(): Promise<typeof import('./data/famousCharts.ts')> {
  if (!famousChartsModulePromise) {
    famousChartsModulePromise = import('./data/famousCharts.ts').catch((err) => {
      famousChartsModulePromise = null;
      throw err;
    });
  }
  return famousChartsModulePromise;
}

const DashaTree = lazy(loadDashaTree);
const AskAiModal = lazy(loadAskAiModal);
const CalcSettingsModal = lazy(loadCalcSettingsModal);
const PrintSheet = lazy(loadPrintSheet);
const JyotishpediaModal = lazy(loadJyotishpediaModal);

import { ChartLegendPopover } from './components/ChartLegendPopover.tsx';
import { ChartYogasPopover } from './components/ChartYogasPopover.tsx';
import { DateInput, TimeInput } from './components/DateTimeInputs.tsx';
import { GrahaInspector, type InspectorYogaChip } from './components/GrahaInspector.tsx';
import { HoverTooltip } from './components/HoverTooltip.tsx';
import { InfoPopover } from './components/InfoPopover.tsx';
import { SensitivityPopover } from './components/SensitivityPopover.tsx';
import { Term } from './components/Term.tsx';
import { TermContextProvider } from './components/TermContext.tsx';
import { RoddenBadge } from './components/RoddenBadge.tsx';
import { YogasPanel } from './components/YogasPanel.tsx';
import { StorageStatusCard } from './components/StorageStatusCard.tsx';
import { StorageBackupBanner } from './components/StorageBackupBanner.tsx';
import { PwaInstallModal } from './components/PwaInstallModal.tsx';
import { PwaUpdateBanner } from './components/PwaUpdateBanner.tsx';
import { AppVersionCard } from './components/AppVersionCard.tsx';
import { ChunkErrorBoundary } from './components/ChunkErrorBoundary.tsx';
import { usePwaInstall } from './hooks/usePwaInstall.ts';
import { useStorageHealth } from './hooks/useStorageHealth.ts';
import {
  resolveWorkspaceLayout,
  type DesktopLayoutPreference,
} from './services/layoutMode.ts';
import {
  loadUiPrefs,
  saveUiPrefs,
  type ClockFormatOverrides,
  type DismissedHints,
  type Theme,
} from './services/uiPrefs.ts';
import {
  cycleEnDateFormatId,
  detectClockFormat,
  detectDateFormatId,
  type ClockFormat,
  type DateFormatId,
} from './utils/dateTimeInput.ts';

type CenterTab = 'table' | 'yogas' | 'dasha' | 'panchanga' | 'notes';
type MobileSection = 'charts' | 'table' | 'dasha' | 'db';
type DrawerTab = 'input' | 'db' | null;
type DbPanelTab = 'saved' | 'library';
type ChartSlotsTuple = [ChartViewId, ChartViewId, ChartViewId, ChartViewId];

const INITIAL_DEMO = DEMO_CHARTS[0]!;
const INITIAL_DEMO_DT = splitIsoLocal(INITIAL_DEMO.localDateTime);

function makeEditorDraftSignature(fields: {
  id: string;
  name: string;
  birthDate: string;
  birthTime: string;
  calendar: CalendarSystem;
  locationName: string;
  latitude: number;
  longitude: number;
  ianaTimezone: string;
  utcOffsetMinutes: number;
  isManualOffset: boolean;
  presetId: string;
  tagsInput: string;
  notes: string;
}): string {
  return JSON.stringify([
    fields.id,
    fields.name.trim(),
    fields.birthDate,
    fields.birthTime.length === 5 ? `${fields.birthTime}:00` : fields.birthTime,
    fields.calendar,
    fields.locationName,
    Number(fields.latitude.toFixed(5)),
    Number(fields.longitude.toFixed(5)),
    fields.ianaTimezone,
    fields.isManualOffset,
    fields.isManualOffset ? Number(fields.utcOffsetMinutes.toFixed(2)) : null,
    fields.presetId,
    fields.tagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .join(','),
    fields.notes,
  ]);
}

function makeRecordDraftSignature(rec: SavedChartRecord): string {
  const { date, time } = splitIsoLocal(rec.localDateTime);
  return makeEditorDraftSignature({
    id: rec.id,
    name: rec.name,
    birthDate: date,
    birthTime: time,
    calendar: rec.calendar ?? 'auto',
    locationName: rec.locationName,
    latitude: rec.coordinates.latitude,
    longitude: rec.coordinates.longitude,
    ianaTimezone: rec.ianaTimezone,
    utcOffsetMinutes: rec.utcOffsetMinutes,
    isManualOffset: rec.isManualOffset,
    presetId: rec.presetId,
    tagsInput: rec.tags.join(', '),
    notes: rec.notes,
  });
}

const DEFAULT_CHART_SLOTS: ChartSlotsTuple = ['D1', 'D9', 'CHANDRA', 'D10'];
const MOBILE_SLOT_ORDER = [0, 2, 1, 3] as const;
const VALID_CHART_VIEWS = new Set<string>([
  'CHANDRA',
  'SURYA',
  'CHALIT',
  ...SHODASHAVARGAS.map((v) => v.id),
]);
const PRIORITY_VARGA_ORDER = ['D10', 'D7', 'D12', 'D4', 'D2', 'D3', 'D60'] as const;
const REFINING_VARGAS = [
  ...PRIORITY_VARGA_ORDER.map((id) => SHODASHAVARGAS.find((v) => v.id === id)!),
  ...SHODASHAVARGAS.filter(
    (v) => v.id !== 'D1' && v.id !== 'D9' && !(PRIORITY_VARGA_ORDER as readonly string[]).includes(v.id),
  ),
];

function loadSavedChartSlots(): ChartSlotsTuple {
  try {
    const raw = window.localStorage.getItem('jyotish_chart_slots');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        Array.isArray(parsed) &&
        parsed.length === 4 &&
        parsed.every((v) => typeof v === 'string' && VALID_CHART_VIEWS.has(v))
      ) {
        return parsed as ChartSlotsTuple;
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_CHART_SLOTS;
}

interface ToastState {
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

const PRESET_MAP: Record<string, CalculationConfig> = {
  classic_ru: PRESET_CLASSIC_RU,
  jhora_sjc: PRESET_JHORA_SJC,
};

function formatOffsetStr(minutes: number): string {
  return `UTC${formatOffsetSeconds(Math.round(minutes * 60), true)}`;
}

function formatOffsetHm(minutes: number): string {
  return formatOffsetSeconds(Math.round(minutes * 60), true);
}

function parseOffsetHm(raw: string): number | null {
  const clean = raw.trim().replace(/^utc/i, '').trim();
  const match = clean.match(/^([+-])?(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/);
  if (!match) return null;
  const sign = match[1] === '-' ? -1 : 1;
  const h = parseInt(match[2]!, 10);
  const m = match[3] ? parseInt(match[3], 10) : 0;
  const s = match[4] ? parseInt(match[4], 10) : 0;
  if (h > 14 || m > 59 || s > 59) return null;
  const total = sign * (h * 60 + m + s / 60);
  return total >= -840 && total <= 840 ? total : null;
}

function jdToLocalTimeStr(jdUt: number | null, offsetMinutes: number): string {
  if (jdUt === null) return '—';
  const localJd = jdUt + offsetMinutes / 1440;
  const frac = localJd + 0.5 - Math.floor(localJd + 0.5);
  const totalSec = Math.round(frac * 86400) % 86400;
  const hh = String(Math.floor(totalSec / 3600)).padStart(2, '0');
  const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function nowAsJdUt(): number {
  return Date.now() / 86400000 + 2440587.5;
}

function splitIsoLocal(iso: string): { date: string; time: string } {
  const [date = '1986-07-14', time = '14:25:00'] = iso.split('T');
  return { date, time: time.slice(0, 8) };
}

function getLocalTodayDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalNowTimeStr(): string {
  const now = new Date();
  return [
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0'),
  ].join(':');
}

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Delay revoking so Safari / iOS standalone PWA finishes reading the Blob before release
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function App() {
  // Server-Ready entitlement seam (open local tier today → remote PRO tier tomorrow)
  const entitlements = useMemo(() => new LocalOpenEntitlementProvider(), []);
  void entitlements;

  // UI preferences (hydrated from localStorage to match inline boot screen without FOUC)
  const [initialPrefs] = useState(loadUiPrefs);
  const [theme, setTheme] = useState<Theme>(initialPrefs.theme);
  const [locale, setLocale] = useState<Locale>(initialPrefs.locale);
  const [terminology, setTerminology] = useState<TerminologyStyle>(initialPrefs.terminology);
  const [chartStyle, setChartStyle] = useState<ChartStyle>(initialPrefs.chartStyle);
  const [retroStyle, setRetroStyle] = useState<RetrogradeStyle>(initialPrefs.retroStyle);
  const [chartSlots, setChartSlots] = useState<ChartSlotsTuple>(() =>
    typeof window !== 'undefined' ? loadSavedChartSlots() : DEFAULT_CHART_SLOTS,
  );
  const [mobileSlotIdx, setMobileSlotIdx] = useState<0 | 1 | 2 | 3>(0);
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>(null);
  const [drawerPinned, setDrawerPinned] = useState(initialPrefs.drawerPinned);
  const [termHints, setTermHints] = useState(initialPrefs.termHints);
  const [desktopLayout, setDesktopLayout] = useState<DesktopLayoutPreference>(
    initialPrefs.desktopLayout,
  );
  const [enDateFormatOverride, setEnDateFormatOverride] = useState<DateFormatId | null>(
    initialPrefs.enDateFormatOverride,
  );
  const [clockFormatOverrides, setClockFormatOverrides] = useState<ClockFormatOverrides>(
    initialPrefs.clockFormatOverrides,
  );
  const [dismissedHints, setDismissedHints] = useState<DismissedHints>(
    initialPrefs.dismissedHints,
  );
  const [formResetSeq, setFormResetSeq] = useState(0);
  const [layers, setLayers] = useState<ChartLayers>(initialPrefs.layers);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1440, height: 900 },
  );
  const [anonymize, setAnonymize] = useState(false);
  const [centerTab, setCenterTab] = useState<CenterTab>('table');
  const [extraTab, setExtraTab] = useState<'panchanga' | 'yogas' | 'notes'>('panchanga');
  const [mobileSection, setMobileSection] = useState<MobileSection>('charts');
  const [selectedGraha, setSelectedGraha] = useState<CelestialBody | null>(null);
  const [pinnedYoga, setPinnedYoga] = useState<DetectedYoga | null>(null);
  const [hoveredYoga, setHoveredYoga] = useState<DetectedYoga | null>(null);
  const [yogaLensFilter, setYogaLensFilter] = useState<YogaLens | 'all'>('all');
  const [showChalitCusps, setShowChalitCusps] = useState(false);
  const [timeCorridorMin, setTimeCorridorMin] = useState(5);

  // Modals & menus
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [pediaOpen, setPediaOpen] = useState(false);
  const [pediaTermId, setPediaTermId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Toast with optional Undo
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Saved charts database state
  const [savedCharts, setSavedCharts] = useState<SavedChartRecord[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [dbView, setDbView] = useState<DbPanelTab>('saved');
  const [dbFilter, setDbFilter] = useState('');
  const [libraryFilter, setLibraryFilter] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<'all' | FamousChartCategory>('all');
  const [libraryOnlyVerified, setLibraryOnlyVerified] = useState(false);
  const [famousLibrary, setFamousLibrary] = useState<readonly FamousChartEntry[] | null>(null);
  const [famousById, setFamousById] = useState<ReadonlyMap<string, FamousChartEntry>>(
    STARTER_CHARTS_BY_ID,
  );
  const [yogaReport, setYogaReport] = useState<ChartYogaReport | null>(null);

  // Active editable chart form state (initialized from DEMO_CHARTS[0] for 0-flicker cold boot)
  const [activeId, setActiveId] = useState<string>(INITIAL_DEMO.id);
  const [chartName, setChartName] = useState(INITIAL_DEMO.name);
  const [birthDate, setBirthDate] = useState(INITIAL_DEMO_DT.date);
  const [birthTime, setBirthTime] = useState(INITIAL_DEMO_DT.time);
  const [calendar, setCalendar] = useState<CalendarSystem>(INITIAL_DEMO.calendar ?? 'auto');
  const [locationName, setLocationName] = useState(INITIAL_DEMO.locationName);
  const [countryCode, setCountryCode] = useState<string | undefined>(INITIAL_DEMO.countryCode);
  const [regionCode, setRegionCode] = useState<string | undefined>(INITIAL_DEMO.regionCode);
  const [elevationMeters, setElevationMeters] = useState<number | undefined>(
    INITIAL_DEMO.coordinates.elevationMeters,
  );
  const [latitude, setLatitude] = useState(INITIAL_DEMO.coordinates.latitude);
  const [longitude, setLongitude] = useState(INITIAL_DEMO.coordinates.longitude);
  const [latText, setLatText] = useState(String(INITIAL_DEMO.coordinates.latitude));
  const [lonText, setLonText] = useState(String(INITIAL_DEMO.coordinates.longitude));
  const [ianaTimezone, setIanaTimezone] = useState(INITIAL_DEMO.ianaTimezone);
  const [utcOffsetMinutes, setUtcOffsetMinutes] = useState(INITIAL_DEMO.utcOffsetMinutes);
  const [offsetText, setOffsetText] = useState(formatOffsetHm(INITIAL_DEMO.utcOffsetMinutes));
  const latFocusedRef = useRef(false);
  const lonFocusedRef = useRef(false);
  const offsetFocusedRef = useRef(false);
  const cityBlurTimerRef = useRef<number | null>(null);
  const [isManualOffset, setIsManualOffset] = useState(INITIAL_DEMO.isManualOffset);
  const [tzResolution, setTzResolution] = useState<TimezoneResolution | null>(null);
  const [calcConfig, setCalcConfig] = useState<CalculationConfig>(() => ({ ...PRESET_CLASSIC_RU }));
  const [tagsInput, setTagsInput] = useState(INITIAL_DEMO.tags.join(', '));
  const [notes, setNotes] = useState(INITIAL_DEMO.notes);
  const [savedDraftSignature, setSavedDraftSignature] = useState<string>(() =>
    makeRecordDraftSignature(INITIAL_DEMO),
  );
  const [updateSnapshot, setUpdateSnapshot] = useState<AppUpdateSnapshot>(() =>
    sharedAppUpdater.getSnapshot(),
  );

  // City search dropdown
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CityRecord[]>([]);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [cityActiveIdx, setCityActiveIdx] = useState(0);
  const [citiesIndexing, setCitiesIndexing] = useState(true);
  const [citiesError, setCitiesError] = useState<string | null>(null);
  const [citiesRetrySeq, setCitiesRetrySeq] = useState(0);
  const [osmSearching, setOsmSearching] = useState(false);

  // Calculation state + sequence guard against stale worker replies
  const [calcState, setCalcState] = useState<{
    loading: boolean;
    error?: string;
    version?: string;
    computeMs?: number;
    result?: FullChartResult;
  }>({ loading: true });
  const [epheStatus, setEpheStatus] = useState<EpheStatusSnapshot>(() =>
    sharedComputeService.getEpheStatus(),
  );
  const [epheUpgradeGen, setEpheUpgradeGen] = useState(0);
  const [epheSyncBanner, setEpheSyncBanner] = useState<'hidden' | 'loading' | 'done'>('hidden');
  const [printReady, setPrintReady] = useState(false);

  const calcSeqRef = useRef(0);
  const isFirstCalcRef = useRef(true);
  const lastEpheGenRef = useRef(0);
  const prevEpheStatusRef = useRef<EpheStatusSnapshot['status']>(epheStatus.status);
  const bootDismissedRef = useRef(false);
  const deferredTasksStartedRef = useRef(false);
  const manualTzSeqRef = useRef(0);

  const jhdInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const t = UI_TEXT[locale];
  const layout = useMemo(
    () =>
      resolveWorkspaceLayout(
        viewport.width,
        viewport.height,
        desktopLayout,
        Boolean(activeDrawer && drawerPinned),
      ),
    [viewport.width, viewport.height, desktopLayout, activeDrawer, drawerPinned],
  );
  const isNarrowScreen = layout.isNarrowScreen;
  const isMobileViewport = layout.isMobileViewport;
  const effectiveDrawerPinned = Boolean(activeDrawer && drawerPinned && layout.canPinDrawer);
  const compactCharts = isNarrowScreen;
  const toggleLayer = (key: keyof ChartLayers) =>
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));

  const showToast = (message: string, opts?: { undoLabel?: string; onUndo?: () => void; ms?: number }) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({
      message,
      ...(opts?.undoLabel ? { undoLabel: opts.undoLabel } : {}),
      ...(opts?.onUndo ? { onUndo: opts.onUndo } : {}),
    });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, opts?.ms ?? 3500);
  };

  // PWA install prompt & storage protection / backup health
  const onPwaInstalledRef = useRef<() => void>(() => {});
  const pwaInstall = usePwaInstall(() => onPwaInstalledRef.current());
  const storageHealth = useStorageHealth({
    savedCharts,
    platform: pwaInstall.platform,
    standalone: pwaInstall.standalone,
    storageError,
    locale,
  });

  onPwaInstalledRef.current = () => {
    void storageHealth.requestStorageProtection().then((next) => {
      showToast(
        next === 'protected'
          ? locale === 'ru'
            ? 'Приложение установлено, защита хранилища включена'
            : 'App installed and persistent storage enabled'
          : locale === 'ru'
            ? 'Приложение установлено'
            : 'App installed',
      );
    });
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'graphite' ? '#121417' : '#FAF8F4');
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = UI_TEXT[locale].pageTitle;
    // Re-localize active untouched Famous Library chart title/place/notes on RU <-> EN switch
    const entry = famousById.get(activeId);
    if (
      entry &&
      !hasUnsavedEdits &&
      localDateTimeIso === entry.localDateTime &&
      Math.abs(latitude - entry.coordinates.latitude) < 1e-3 &&
      Math.abs(longitude - entry.coordinates.longitude) < 1e-3
    ) {
      const nextRec = famousChartToSavedRecord(entry, locale);
      setChartName(nextRec.name);
      setLocationName(nextRec.locationName);
      setTagsInput(nextRec.tags.join(', '));
      setNotes(nextRec.notes);
      setSavedDraftSignature(makeRecordDraftSignature(nextRec));
    }
  }, [locale]);

  // Lazy-load full 36-chart famous library when the DB drawer opens or a non-starter famous chart is in DB
  useEffect(() => {
    if (famousLibrary) return;
    const needsLibrary =
      activeDrawer === 'db' ||
      (isMobileViewport && mobileSection === 'db') ||
      (activeId.startsWith('famous-') && !STARTER_CHARTS_BY_ID.has(activeId)) ||
      savedCharts.some((c) => c.id.startsWith('famous-') && !STARTER_CHARTS_BY_ID.has(c.id));
    if (!needsLibrary) return;
    let cancelled = false;
    void loadFamousChartsModule()
      .then((mod) => {
        if (cancelled) return;
        setFamousLibrary(mod.FAMOUS_CHARTS);
        setFamousById(mod.FAMOUS_CHARTS_BY_ID);
      })
      .catch(() => {
        // Non-fatal; retry next time drawer opens
      });
    return () => {
      cancelled = true;
    };
  }, [famousLibrary, activeDrawer, isMobileViewport, mobileSection, activeId, savedCharts]);

  useEffect(() => {
    saveUiPrefs({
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
    });
  }, [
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
  ]);

  // Track background DE441 ephemeris upgrade (cold start fast Moshier -> silent 0.001" DE441)
  useEffect(() => {
    let hideTimer: number | null = null;
    const unsubscribe = sharedComputeService.onEpheStatus((snap) => {
      const prev = prevEpheStatusRef.current;
      prevEpheStatusRef.current = snap.status;
      setEpheStatus(snap);

      if (snap.status === 'loading') {
        if (hideTimer !== null) {
          window.clearTimeout(hideTimer);
          hideTimer = null;
        }
        setEpheSyncBanner('loading');
      } else if (snap.status === 'ready') {
        if (prev === 'loading') {
          setEpheUpgradeGen((g) => g + 1);
          setEpheSyncBanner('done');
          hideTimer = window.setTimeout(() => {
            setEpheSyncBanner('hidden');
            hideTimer = null;
          }, 1800);
        } else {
          setEpheSyncBanner('hidden');
        }
      } else if (snap.status === 'error') {
        setEpheSyncBanner('hidden');
      }
    });
    const onOnline = () => {
      if (prevEpheStatusRef.current === 'error') {
        sharedComputeService.retryEphemerisUpgrade();
      }
    };
    window.addEventListener('online', onOnline);
    return () => {
      unsubscribe();
      window.removeEventListener('online', onOnline);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      setViewport({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    if (!activeDrawer || effectiveDrawerPinned) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, effectiveDrawerPinned]);

  useEffect(() => {
    try {
      window.localStorage.setItem('jyotish_chart_slots', JSON.stringify(chartSlots));
    } catch {
      // ignore
    }
  }, [chartSlots]);

  const setChartSlot = useCallback((idx: 0 | 1 | 2 | 3, view: ChartViewId) => {
    setChartSlots((prev) => {
      const next: ChartSlotsTuple = [...prev] as ChartSlotsTuple;
      next[idx] = view;
      return next;
    });
  }, []);

  useEffect(() => {
    if (!offsetFocusedRef.current) {
      setOffsetText(formatOffsetHm(utcOffsetMinutes));
    }
  }, [utcOffsetMinutes]);

  useEffect(() => {
    if (!latFocusedRef.current) {
      setLatText(String(latitude));
    }
  }, [latitude]);

  useEffect(() => {
    if (!lonFocusedRef.current) {
      setLonText(String(longitude));
    }
  }, [longitude]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (cityBlurTimerRef.current !== null) window.clearTimeout(cityBlurTimerRef.current);
    };
  }, []);

  // Start cross-browser SW/version update monitoring immediately on mount
  useEffect(() => {
    sharedAppUpdater.init();
    return sharedAppUpdater.subscribe(setUpdateSnapshot);
  }, []);

  const currentDraftSignature = useMemo(
    () =>
      makeEditorDraftSignature({
        id: activeId,
        name: chartName,
        birthDate,
        birthTime,
        calendar,
        locationName,
        latitude,
        longitude,
        ianaTimezone,
        utcOffsetMinutes,
        isManualOffset,
        presetId: calcConfig.presetId,
        tagsInput,
        notes,
      }),
    [
      activeId,
      chartName,
      birthDate,
      birthTime,
      calendar,
      locationName,
      latitude,
      longitude,
      ianaTimezone,
      utcOffsetMinutes,
      isManualOffset,
      calcConfig.presetId,
      tagsInput,
      notes,
    ],
  );
  const hasUnsavedEdits = currentDraftSignature !== savedDraftSignature;

  useEffect(() => {
    sharedAppUpdater.setHasUnsavedEdits(hasUnsavedEdits);
  }, [hasUnsavedEdits]);

  // Seed IndexedDB + check URL hash share (city indexing deferred until after first chart paints!)
  useEffect(() => {
    chartRepository
      .list()
      .then((list) => {
        setStorageError(null);
        setSavedCharts(list);
        const shared = decodeChartFromHash(window.location.hash);
        if (shared) {
          const { date, time } = splitIsoLocal(shared.dt);
          const sharedId = createChartId();
          const sharedPreset = PRESET_MAP[shared.p] ?? PRESET_CLASSIC_RU;
          setActiveId(sharedId);
          setChartName(shared.n);
          setBirthDate(date);
          setBirthTime(time);
          setCalendar('auto');
          setLocationName(shared.loc);
          setCountryCode(undefined);
          setRegionCode(shared.rc);
          setElevationMeters(undefined);
          setLatitude(shared.lat);
          setLongitude(shared.lon);
          setIanaTimezone(shared.ia);
          setUtcOffsetMinutes(shared.tz);
          setIsManualOffset(true);
          setCalcConfig({ ...sharedPreset });
          setTagsInput('');
          setNotes('');
          setSavedDraftSignature(
            makeEditorDraftSignature({
              id: sharedId,
              name: shared.n,
              birthDate: date,
              birthTime: time,
              calendar: 'auto',
              locationName: shared.loc,
              latitude: shared.lat,
              longitude: shared.lon,
              ianaTimezone: shared.ia,
              utcOffsetMinutes: shared.tz,
              isManualOffset: true,
              presetId: sharedPreset.presetId,
              tagsInput: '',
              notes: '',
            }),
          );
          return;
        }
        const first = list[0];
        if (first) {
          loadChartIntoEditor(first);
        }
      })
      .catch((err) => {
        setStorageError(err instanceof Error ? err.message : String(err));
      });
  }, []);

  // Run low-priority background tasks (SW registration, PrintSheet preload, 42k cities indexing)
  // ONLY AFTER first chart is painted and DE441 upgrade settles (or after 4.5s max wait).
  useEffect(() => {
    if (!calcState.result || deferredTasksStartedRef.current) return;

    const runDeferred = () => {
      if (deferredTasksStartedRef.current) return;
      deferredTasksStartedRef.current = true;

      registerServiceWorkerDeferred();
      void loadPrintSheet()
        .then(() => setPrintReady(true))
        .catch(() => {});

      const startCities = () => {
        ensureOfflineCitiesIndexed()
          .then(() => {
            setCitiesIndexing(false);
            setCitiesError(null);
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : String(err);
            console.warn('[geo] Offline cities indexing failed:', msg);
            setCitiesIndexing(false);
            setCitiesError(msg);
          });
      };

      const ric = (
        window as Window & {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        }
      ).requestIdleCallback;
      if (typeof ric === 'function') {
        ric(startCities, { timeout: 2500 });
      } else {
        window.setTimeout(startCities, 650);
      }
    };

    if (epheStatus.status === 'ready' || epheStatus.status === 'error') {
      const tId = window.setTimeout(runDeferred, 120);
      return () => window.clearTimeout(tId);
    }

    const fallbackId = window.setTimeout(runDeferred, 4500);
    return () => window.clearTimeout(fallbackId);
  }, [calcState.result, epheStatus.status]);

  const loadChartIntoEditor = (rec: SavedChartRecord) => {
    const { date, time } = splitIsoLocal(rec.localDateTime);
    setActiveId(rec.id);
    setFormResetSeq((s) => s + 1);
    setChartName(rec.name);
    setBirthDate(date);
    setBirthTime(time);
    setCalendar(rec.calendar ?? 'auto');
    setLocationName(rec.locationName);
    setCountryCode(rec.countryCode);
    setRegionCode(rec.regionCode);
    setElevationMeters(rec.coordinates.elevationMeters);
    setLatitude(rec.coordinates.latitude);
    setLongitude(rec.coordinates.longitude);
    setIanaTimezone(rec.ianaTimezone);
    setUtcOffsetMinutes(rec.utcOffsetMinutes);
    setIsManualOffset(rec.isManualOffset);
    const nextCfg = { ...(PRESET_MAP[rec.presetId] ?? PRESET_CLASSIC_RU) };
    setCalcConfig((prev) =>
      JSON.stringify(prev) === JSON.stringify(nextCfg) ? prev : nextCfg,
    );
    setTagsInput(rec.tags.join(', '));
    setNotes(rec.notes);
    setSavedDraftSignature(makeRecordDraftSignature(rec));
    setSelectedGraha(null);
    setPinnedYoga(null);
    setHoveredYoga(null);
  };

  const localDateTimeIso = `${birthDate}T${birthTime.length === 5 ? `${birthTime}:00` : birthTime}`;

  // Unified TZ resolution + WASM calculation:
  // - Initial cold render runs with 0ms delay and resolves tzdb in parallel (no serial waterfall!)
  // - Subsequent edits use 120ms debounce + instant in-memory tzdb lookup
  // - Background DE441 mount silently upgrades accuracy to 0.001" with 0ms delay
  useEffect(() => {
    if (!birthDate || !birthTime) return;
    const seq = ++calcSeqRef.current;
    const isInitial = isFirstCalcRef.current;
    const isEpheUpgrade = epheUpgradeGen !== lastEpheGenRef.current;
    lastEpheGenRef.current = epheUpgradeGen;
    const delayMs = !bootDismissedRef.current || isInitial || isEpheUpgrade ? 0 : 120;

    const runCalc = async () => {
      isFirstCalcRef.current = false;
      try {
        let effectiveOffset = utcOffsetMinutes;

        if (isInitial) {
          // Parallel TZ resolution on first render: never block initial chart on tz-transitions.json.gz!
          if (ianaTimezone && ianaTimezone !== 'UTC') {
            void resolveHistoricalTimezone(
              ianaTimezone,
              localDateTimeIso,
              longitude,
              regionCode,
            )
              .then((tzRes) => {
                if (seq !== calcSeqRef.current) return;
                setTzResolution(tzRes);
                if (!isManualOffset && Math.abs(tzRes.utcOffsetMinutes - utcOffsetMinutes) > 1e-6) {
                  setUtcOffsetMinutes(tzRes.utcOffsetMinutes);
                }
              })
              .catch(() => {});
          } else {
            setTzResolution(null);
          }
        } else if (ianaTimezone && ianaTimezone !== 'UTC') {
          try {
            const tzRes = await resolveHistoricalTimezone(
              ianaTimezone,
              localDateTimeIso,
              longitude,
              regionCode,
            );
            if (seq !== calcSeqRef.current) return;
            setTzResolution(tzRes);
            if (!isManualOffset) {
              effectiveOffset = tzRes.utcOffsetMinutes;
              if (Math.abs(tzRes.utcOffsetMinutes - utcOffsetMinutes) > 1e-6) {
                setUtcOffsetMinutes(tzRes.utcOffsetMinutes);
              }
            }
          } catch {
            // Keep existing offset if tzdb fails
          }
        } else {
          setTzResolution(null);
        }

        if (seq !== calcSeqRef.current) return;
        if (!isEpheUpgrade) {
          setCalcState((prev) => {
            const { error: _drop, ...rest } = prev;
            return { ...rest, loading: true };
          });
        }

        if (!bootDismissedRef.current) {
          reportBootProgress(0.94, 'calc');
        }

        const ut = localToUtDateTime(localDateTimeIso, effectiveOffset, calendar);
        const res = await sharedComputeService.calcFullChart(
          ut,
          {
            latitude,
            longitude,
            ...(elevationMeters !== undefined ? { elevationMeters } : {}),
          },
          calcConfig,
          effectiveOffset,
        );

        if (seq !== calcSeqRef.current) return;
        setCalcState({
          loading: false,
          version: res.version,
          computeMs: res.computeMs,
          result: res.result,
        });
        if (!bootDismissedRef.current) {
          bootDismissedRef.current = true;
          finishBootScreen();
        }
      } catch (err) {
        if (seq !== calcSeqRef.current) return;
        setCalcState({
          loading: false,
          error: err instanceof Error ? err.message : String(err),
        });
        if (!bootDismissedRef.current) {
          bootDismissedRef.current = true;
          finishBootScreen();
        }
      }
    };

    if (delayMs === 0) {
      void runCalc();
      return;
    }

    const timer = window.setTimeout(() => {
      void runCalc();
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [
    localDateTimeIso,
    calendar,
    ianaTimezone,
    regionCode,
    utcOffsetMinutes,
    isManualOffset,
    latitude,
    longitude,
    elevationMeters,
    calcConfig,
    epheUpgradeGen,
  ]);

  // City search effect
  useEffect(() => {
    if (!cityDropdownOpen) return;
    let active = true;
    searchOfflineCities(cityQuery, 10)
      .then((res) => {
        if (active) {
          setCityResults(res);
          setCityActiveIdx(0);
          setCitiesIndexing(false);
          setCitiesError(null);
        }
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : String(err);
        console.warn('[geo] Offline city search failed:', msg);
        setCitiesIndexing(false);
        setCitiesError(msg);
      });
    return () => {
      active = false;
    };
  }, [cityQuery, cityDropdownOpen, citiesRetrySeq]);

  const handleSelectCity = (city: CityRecord) => {
    const cityLabel = locale === 'ru' ? (city.nameRu || city.nameEn) : city.nameEn;
    const display = `${cityLabel}, ${city.country}`;
    setLocationName(display);
    setCountryCode(city.country);
    setRegionCode(city.regionCode);
    setElevationMeters(undefined);
    setLatitude(city.latitude);
    setLongitude(city.longitude);
    setIanaTimezone(city.ianaTimezone);
    setIsManualOffset(false);
    setCityQuery('');
    setCityDropdownOpen(false);
  };

  const handleSearchOsm = async () => {
    if (!cityQuery.trim()) return;
    setOsmSearching(true);
    try {
      const results = await searchOnlineOsm(cityQuery.trim());
      if (results[0]) {
        const first = results[0];
        setLocationName(first.name);
        setCountryCode(first.countryCode || undefined);
        setRegionCode(first.regionCode);
        setElevationMeters(undefined);
        setLatitude(Number(first.latitude.toFixed(4)));
        setLongitude(Number(first.longitude.toFixed(4)));
        setIanaTimezone(first.ianaTimezone);
        setIsManualOffset(false);
        setCityDropdownOpen(false);
        setCityQuery('');
        showToast(
          locale === 'ru'
            ? `Загружено из OSM: ${first.name} (${first.ianaTimezone}${first.regionCode ? ` · ${first.regionCode}` : ''})`
            : `Loaded from OSM: ${first.name} (${first.ianaTimezone}${first.regionCode ? ` · ${first.regionCode}` : ''})`,
        );
      } else {
        showToast(locale === 'ru' ? 'В OpenStreetMap ничего не найдено' : 'No OSM results found');
      }
    } catch {
      showToast(locale === 'ru' ? 'Нет сети для поиска в OSM' : 'Offline: cannot query OSM');
    } finally {
      setOsmSearching(false);
    }
  };

  const handleManualCoordsChange = (nextLat: number, nextLon: number) => {
    const clampedLat = Math.max(-90, Math.min(90, nextLat));
    const clampedLon = Math.max(-180, Math.min(180, nextLon));
    setLatitude(clampedLat);
    setLongitude(clampedLon);
    setRegionCode(undefined);
    setElevationMeters(undefined);
    if (!isManualOffset && Number.isFinite(clampedLat) && Number.isFinite(clampedLon)) {
      const seq = ++manualTzSeqRef.current;
      void lookupTimezoneByCoords(clampedLat, clampedLon).then((tz) => {
        if (seq === manualTzSeqRef.current && tz && tz !== 'UTC') {
          setIanaTimezone(tz);
        }
      });
    }
  };

  const parseTags = (raw: string): string[] =>
    raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const buildCurrentRecord = (): SavedChartRecord => {
    const nowIso = new Date().toISOString();
    return {
      id: activeId,
      schemaVersion: STORAGE_SCHEMA_VERSION,
      name: chartName.trim() || t.unnamed,
      localDateTime: localDateTimeIso,
      calendar,
      locationName,
      ...(countryCode ? { countryCode } : {}),
      ...(regionCode ? { regionCode } : {}),
      coordinates: {
        latitude,
        longitude,
        ...(elevationMeters !== undefined ? { elevationMeters } : {}),
      },
      ianaTimezone,
      utcOffsetMinutes,
      isManualOffset,
      ...(tzResolution?.historicalNote ? { historicalNote: tzResolution.historicalNote } : {}),
      tags: parseTags(tagsInput),
      notes,
      presetId: calcConfig.presetId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  };

  const handleSaveChart = async (): Promise<boolean> => {
    try {
      const saved = await chartRepository.save(buildCurrentRecord());
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      setSavedDraftSignature(makeRecordDraftSignature(saved));
      showToast(
        locale === 'ru'
          ? `Карта «${saved.name}» сохранена локально`
          : `Saved "${saved.name}" locally`,
      );
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      showToast(
        locale === 'ru'
          ? `Не удалось сохранить карту: ${msg}`
          : `Failed to save chart: ${msg}`,
        { ms: 5000 },
      );
      return false;
    }
  };

  const handleSaveAndApplyUpdate = async () => {
    const ok = await handleSaveChart();
    if (ok) {
      void sharedAppUpdater.applyUpdate();
    }
  };

  const handleCheckForUpdates = async () => {
    const snap = await sharedAppUpdater.checkForUpdates({ manual: true });
    if (snap.status === 'up_to_date') {
      showToast(
        locale === 'ru' ? 'Установлена последняя версия Jyotish' : 'Jyotish is up to date',
      );
    } else if (snap.status === 'offline') {
      showToast(
        locale === 'ru'
          ? 'Нет сети — проверка обновлений недоступна'
          : 'Offline — cannot check for updates',
      );
    } else if (snap.updateAvailable || snap.updatedInOtherTab) {
      showToast(
        locale === 'ru'
          ? 'Найдена новая версия Jyotish — нажмите «Обновить»'
          : 'New version of Jyotish found — click Update',
      );
    }
  };

  const handleSaveFamousToMyCharts = async (entry: FamousChartEntry) => {
    try {
      const rec = famousChartToSavedRecord(entry, locale);
      const saved = await chartRepository.save(rec);
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      showToast(`${t.addedToMyChartsToast}: «${saved.name}»`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      showToast(msg, { ms: 5000 });
    }
  };

  const handleOpenFamousChart = (entry: FamousChartEntry) => {
    const existingSaved = savedCharts.find((c) => c.id === entry.id);
    if (existingSaved && !isUntouchedDemoChart(existingSaved)) {
      loadChartIntoEditor(existingSaved);
    } else {
      loadChartIntoEditor(famousChartToSavedRecord(entry, locale));
    }
    switchMobileSection('charts');
    if (!effectiveDrawerPinned) setActiveDrawer(null);
  };

  const handleNewChart = () => {
    const nextId = createChartId();
    const nextDate = getLocalTodayDateStr();
    const nextTime = getLocalNowTimeStr();
    setActiveId(nextId);
    setFormResetSeq((s) => s + 1);
    setChartName(t.newChart);
    setBirthDate(nextDate);
    setBirthTime(nextTime);
    setCalendar('auto');
    setTagsInput('');
    setNotes('');
    setIsManualOffset(false);
    setSavedDraftSignature(
      makeEditorDraftSignature({
        id: nextId,
        name: t.newChart,
        birthDate: nextDate,
        birthTime: nextTime,
        calendar: 'auto',
        locationName,
        latitude,
        longitude,
        ianaTimezone,
        utcOffsetMinutes,
        isManualOffset: false,
        presetId: calcConfig.presetId,
        tagsInput: '',
        notes: '',
      }),
    );
    setSelectedGraha(null);
    setPinnedYoga(null);
    setHoveredYoga(null);
  };

  const handleDeleteChart = async (rec: SavedChartRecord) => {
    try {
      await chartRepository.softDelete(rec.id);
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      if (rec.id === activeId && list[0]) {
        loadChartIntoEditor(list[0]);
      }
      showToast(`${t.deletedToast}: «${rec.name}»`, {
        undoLabel: t.undo,
        ms: 5200,
        onUndo: () => {
          void (async () => {
            try {
              await chartRepository.restore(rec);
              const refreshed = await chartRepository.list();
              setSavedCharts(refreshed);
              loadChartIntoEditor(rec);
              showToast(t.restoredToast);
            } catch (undoErr) {
              showToast(undoErr instanceof Error ? undoErr.message : String(undoErr));
            }
          })();
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      showToast(msg, { ms: 5000 });
    }
  };

  const handleImportJhd = async (file: File) => {
    try {
      if (file.size > 1024 * 1024) {
        throw new Error(
          locale === 'ru'
            ? 'Файл .jhd слишком большой (максимум 1 МБ)'
            : '.jhd file is too large (max 1 MB)',
        );
      }
      const text = await file.text();
      const parsed = parseJhdFile(text, file.name);
      const detectedTz = await lookupTimezoneByCoords(
        parsed.coordinates.latitude,
        parsed.coordinates.longitude,
      );
      const rec: SavedChartRecord = {
        id: createChartId(),
        schemaVersion: STORAGE_SCHEMA_VERSION,
        name: parsed.name,
        localDateTime: parsed.localDateTime,
        calendar: 'auto',
        locationName:
          [parsed.locationName, parsed.countryName].filter(Boolean).join(', ') || 'JHora Import',
        coordinates: parsed.coordinates,
        ianaTimezone: detectedTz,
        utcOffsetMinutes: parsed.utcOffsetMinutes,
        isManualOffset: true,
        tags: ['jhd'],
        notes: `${locale === 'ru' ? 'Импортировано из' : 'Imported from'} ${file.name}`,
        presetId: calcConfig.presetId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const saved = await chartRepository.save(rec);
      const list = await chartRepository.list();
      setSavedCharts(list);
      loadChartIntoEditor(saved);
      showToast(locale === 'ru' ? `Импортирован файл ${file.name}` : `Imported ${file.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JHD parse error');
    }
  };

  const handleExportJhd = () => {
    const jhd = serializeToJhd({
      localDateTime: localDateTimeIso,
      utcOffsetMinutes,
      coordinates: {
        latitude,
        longitude,
        ...(elevationMeters !== undefined ? { elevationMeters } : {}),
      },
      locationName: anonymize ? '' : locationName,
      ...(countryCode && !anonymize ? { countryName: countryCode } : {}),
    });
    const safeName = (anonymize ? 'native' : chartName).replace(/[^a-zA-Zа-яА-ЯёЁ0-9_-]+/g, '_');
    downloadTextFile(`${safeName}.jhd`, jhd);
  };

  const handleExportJson = async () => {
    try {
      const json = await chartRepository.exportJson();
      downloadTextFile(
        `jyotish-backup-${getLocalTodayDateStr()}.json`,
        json,
        'application/json;charset=utf-8',
      );
      storageHealth.recordBackupExport();
      showToast(
        locale === 'ru'
          ? 'JSON-бэкап карт сохранён'
          : 'JSON chart backup downloaded',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JSON export error', { ms: 5000 });
    }
  };

  const handleImportJson = async (file: File) => {
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error(
          locale === 'ru'
            ? 'Файл бэкапа слишком большой (максимум 10 МБ)'
            : 'Backup file is too large (max 10 MB)',
        );
      }
      const hadOwnBefore = storageHealth.ownCount > 0;
      const result = await chartRepository.importJson(await file.text(), locale);
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      storageHealth.recordBackupImport(hadOwnBefore);

      // Если активная карта была обновлена импортом, обновим редактор; если база была без своих карт — откроем первую импортированную.
      const updatedActive = result.records.find((r) => r.id === activeId);
      if (updatedActive) {
        loadChartIntoEditor(updatedActive);
      } else if (!hadOwnBefore && result.records[0]) {
        loadChartIntoEditor(result.records[0]);
      }

      const details =
        locale === 'ru'
          ? [
              result.added > 0 ? `новых: ${result.added}` : '',
              result.updated > 0 ? `обновлено: ${result.updated}` : '',
              result.skipped > 0 ? `пропущено: ${result.skipped}` : '',
            ]
              .filter(Boolean)
              .join(', ')
          : [
              result.added > 0 ? `${result.added} added` : '',
              result.updated > 0 ? `${result.updated} updated` : '',
              result.skipped > 0 ? `${result.skipped} skipped` : '',
            ]
              .filter(Boolean)
              .join(', ');

      showToast(
        locale === 'ru'
          ? `Импортировано карт: ${result.imported}${details ? ` (${details})` : ''}`
          : `Imported ${result.imported} chart(s)${details ? ` (${details})` : ''}`,
        { ms: 4500 },
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JSON import error', { ms: 5000 });
    }
  };

  const handleRequestStorageProtection = async () => {
    const next = await storageHealth.requestStorageProtection();
    if (next === 'protected') {
      showToast(
        locale === 'ru'
          ? 'Защита от автоочистки включена'
          : 'Persistent storage enabled',
      );
    } else if (!pwaInstall.standalone) {
      showToast(
        locale === 'ru'
          ? 'Браузер не включил защиту. Установка как приложения (PWA) или закладка помогает — держите JSON-бэкап.'
          : 'Browser did not grant persistence. Installing as a PWA or bookmarking helps — keep a JSON backup.',
        { ms: 5200 },
      );
    } else {
      showToast(
        locale === 'ru'
          ? 'Браузер не подтвердил защиту — держите свежий JSON-бэкап.'
          : 'Browser did not confirm persistence — keep a fresh JSON backup.',
        { ms: 4800 },
      );
    }
  };

  const handleOpenInstall = () => {
    if (pwaInstall.canNativeInstall && pwaInstall.platform !== 'ios') {
      void pwaInstall.promptNativeInstall().then((outcome) => {
        if (outcome === null) {
          setInstallModalOpen(true);
        }
      });
      return;
    }
    setInstallModalOpen(true);
  };

  const handleShareLink = async () => {
    const hash = encodeChartToHash(buildCurrentRecord(), anonymize, locale);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    const ok = await safeCopyText(url);
    showToast(ok ? t.copiedLinkToast : t.clipboardErrorToast);
  };

  const handlePrint = () => {
    if (printReady) {
      window.print();
      return;
    }
    void loadPrintSheet()
      .then(() => {
        setPrintReady(true);
        window.setTimeout(() => window.print(), 60);
      })
      .catch(() => {
        showToast(
          locale === 'ru'
            ? 'Не удалось загрузить модуль печати — возможно, вышло обновление приложения'
            : 'Failed to load print module — try refreshing the app',
          { ms: 5000 },
        );
      });
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target?.closest('.overflow-anchor')) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown, true);
    };
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (!selectedGraha || !isMobileViewport) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedGraha(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedGraha, isMobileViewport]);

  const switchMobileSection = useCallback(
    (sec: MobileSection, tab?: CenterTab) => {
      setMobileSection(sec);
      setMobileMenuOpen(false);
      if (tab) setCenterTab(tab);
      if (isMobileViewport) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [isMobileViewport],
  );

  const res = calcState.result;
  const [nowJd, setNowJd] = useState(() => nowAsJdUt());
  useEffect(() => {
    const refreshNow = () => setNowJd(nowAsJdUt());
    const onVis = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    const timer = window.setInterval(refreshNow, 30 * 60 * 1000);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);
  useEffect(() => {
    if (!res) {
      setYogaReport(null);
      return;
    }
    let cancelled = false;
    void loadRulesModule()
      .then((mod) => {
        if (!cancelled) {
          setYogaReport(mod.evaluateChartYogas(res));
        }
      })
      .catch(() => {
        if (!cancelled) setYogaReport(null);
      });
    return () => {
      cancelled = true;
    };
  }, [res]);
  const activeYoga = hoveredYoga ?? pinnedYoga;

  const yogaCountByLensSign = useMemo(() => {
    const result: Record<YogaLens, Map<RashiIndex, number>> = {
      D1: new Map(),
      CHANDRA: new Map(),
      D9: new Map(),
    };
    if (!yogaReport) return result;
    for (const lens of ['D1', 'CHANDRA', 'D9'] as const) {
      const m = result[lens];
      for (const y of yogaReport.byLens[lens]) {
        if (y.category === 'sambandha') continue;
        for (const s of y.signs) {
          m.set(s, (m.get(s) ?? 0) + 1);
        }
      }
    }
    return result;
  }, [yogaReport]);

  const openPedia = useCallback((termId?: string) => {
    setPediaTermId(termId ?? null);
    setPediaOpen(true);
  }, []);

  const handleShowYogaOnChart = useCallback(
    (yoga: DetectedYoga) => {
      setPinnedYoga(yoga);
      setHoveredYoga(null);
      const existingSlot = chartSlots.findIndex((s) => s === yoga.lens);
      if (existingSlot >= 0) {
        if (isMobileViewport) {
          setMobileSlotIdx(existingSlot as 0 | 1 | 2 | 3);
        }
      } else {
        setChartSlot(3, yoga.lens);
        if (isMobileViewport) setMobileSlotIdx(3);
      }
      if (isMobileViewport) {
        setSelectedGraha(null);
        switchMobileSection('charts');
      }
    },
    [chartSlots, isMobileViewport, setChartSlot, switchMobileSection],
  );

  const selectedGrahaYogaChips = useMemo<InspectorYogaChip[]>(() => {
    if (!selectedGraha || !yogaReport) return [];
    return yogaReport.all
      .filter((y) => y.grahas.includes(selectedGraha))
      .slice(0, 8)
      .map((y) => ({
        id: y.id,
        label: `${locale === 'ru' ? y.nameRu : y.nameEn}${y.lens !== 'D1' ? ` (${y.lens === 'CHANDRA' ? '☾' : 'D-9'})` : ''}`,
        tone: y.tone,
        active: pinnedYoga?.id === y.id,
        onClick: () => {
          if (pinnedYoga?.id === y.id) {
            setPinnedYoga(null);
          } else {
            handleShowYogaOnChart(y);
          }
        },
      }));
  }, [selectedGraha, yogaReport, locale, pinnedYoga, handleShowYogaOnChart]);

  const displayChartTitle = anonymize ? t.nativeAnon : chartName;
  const displayPlace = anonymize ? '' : locationName;
  const birthYear = parseInt(birthDate.slice(0, 4), 10) || 2000;
  const effectiveDateFormatId: DateFormatId =
    locale === 'ru' ? 'dmy-dot' : (enDateFormatOverride ?? detectDateFormatId('en'));
  const effectiveClockFormat: ClockFormat =
    clockFormatOverrides[locale] ?? detectClockFormat(locale);

  const handleCycleEnDateFormat = () => {
    setEnDateFormatOverride(cycleEnDateFormatId(effectiveDateFormatId));
  };

  const handleToggleClockFormat = () => {
    const next: ClockFormat = effectiveClockFormat === '24h' ? '12h' : '24h';
    setClockFormatOverrides((prev) => ({ ...prev, [locale]: next }));
  };

  const filteredSaved = savedCharts.filter((c) => {
    const q = dbFilter.trim().toLowerCase();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.locationName.toLowerCase().includes(q) ||
      c.notes.toLowerCase().includes(q) ||
      c.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  });

  const savedChartIds = useMemo(() => new Set(savedCharts.map((c) => c.id)), [savedCharts]);

  const filteredLibrary = useMemo(
    () =>
      (famousLibrary ?? []).filter((entry) => {
        if (libraryCategory !== 'all' && entry.category !== libraryCategory) return false;
        if (libraryOnlyVerified && entry.reliability !== 'verified') return false;
        return matchesFamousQuery(entry, libraryFilter);
      }),
    [famousLibrary, libraryCategory, libraryOnlyVerified, libraryFilter],
  );

  const leftVarga = chartSlots[0];
  const rightVarga = chartSlots[1];
  const activeFourthVarga = chartSlots[3];
  const d1Meta = SHODASHAVARGAS.find((v) => v.id === 'D1')!;
  const d9Meta = SHODASHAVARGAS.find((v) => v.id === 'D9')!;

  const renderChartOptions = () => (
    <>
      <optgroup label={t.coreChartsGroup}>
        <option value="D1">
          D1 · {locale === 'ru' ? d1Meta.ru : d1Meta.en}
        </option>
        <option value="CHANDRA">{t.chandraChartLabel}</option>
        <option value="D9">
          D9 · {locale === 'ru' ? d9Meta.ru : d9Meta.en}
        </option>
        <option value="CHALIT">{t.chalitChartLabel}</option>
        <option value="SURYA">{t.suryaChartLabel}</option>
      </optgroup>
      <optgroup label={t.vargaChartsGroup}>
        {REFINING_VARGAS.map((v) => (
          <option key={v.id} value={v.id}>
            {v.id} · {locale === 'ru' ? `${v.ru} (${v.domainRu.split(',')[0]})` : `${v.en} (${v.domainEn.split(',')[0]})`}
          </option>
        ))}
      </optgroup>
    </>
  );

  const formatSlotRefCaption = (chartRes: FullChartResult, view: ChartViewId) => {
    const meta = getChartViewMeta(view, locale);
    const refSign = getChartViewLagnaSign(chartRes, view);
    const signStr = formatRashiName(refSign, locale, terminology);
    if (view === 'D1' || view === 'CHALIT') {
      return `${meta.refLabel}: ${signStr} ${formatDms(chartRes.lagna.degreeInSign)}`;
    }
    if (view === 'CHANDRA') {
      return `${signStr} ${formatDms(chartRes.grahas.Moon.degreeInSign)}`;
    }
    if (view === 'SURYA') {
      return `${signStr} ${formatDms(chartRes.grahas.Sun.degreeInSign)}`;
    }
    return `${meta.refLabel}: ${signStr}`;
  };

  const sunriseStr = res ? jdToLocalTimeStr(res.sunRiseSet.sunriseJdUt, utcOffsetMinutes) : '—';
  const sunsetStr = res ? jdToLocalTimeStr(res.sunRiseSet.sunsetJdUt, utcOffsetMinutes) : '—';

  const tzExplanation = tzResolution
    ? locale === 'ru'
      ? tzResolution.explanationRu
      : tzResolution.explanationEn
    : undefined;
  const tzSourceLabel = tzResolution
    ? locale === 'ru'
      ? tzResolution.sourceLabelRu
      : tzResolution.sourceLabelEn
    : undefined;

  const tzCompactSummary = useMemo(() => {
    const ru = locale === 'ru';
    if (isManualOffset) {
      return ru
        ? `Задано вручную (${formatOffsetStr(utcOffsetMinutes)})`
        : `Manual (${formatOffsetStr(utcOffsetMinutes)})`;
    }
    if (!tzResolution) return undefined;
    if (tzResolution.isAmbiguousDst) {
      return ru ? 'Неоднозначный час перевода стрелок' : 'Ambiguous fall-back DST hour';
    }
    if (tzResolution.isNonExistentGap) {
      return ru ? 'Пропущенный час перевода стрелок' : 'Spring-forward DST gap';
    }
    if (tzResolution.sourceType === 'regional_override') {
      return ru ? `Уточнено: ${tzResolution.sourceLabelRu}` : `Regional: ${tzResolution.sourceLabelEn}`;
    }
    if (tzResolution.sourceType === 'city_lmt') {
      return ru ? `LMT по долготе города` : `City longitude LMT`;
    }
    const abbrPart = tzResolution.abbr ? `${tzResolution.abbr} · ` : '';
    if (tzResolution.dstSaveSeconds !== 0) {
      const stdStr = formatOffsetSeconds(tzResolution.stdOffsetSeconds, false);
      const dstStr = formatOffsetSeconds(tzResolution.dstSaveSeconds, false);
      return ru
        ? `${abbrPart}${stdStr} + летнее ${dstStr}`
        : `${abbrPart}${stdStr} + DST ${dstStr}`;
    }
    return ru
      ? `${abbrPart}стандартный пояс`
      : `${abbrPart}standard offset`;
  }, [isManualOffset, tzResolution, utcOffsetMinutes, locale]);

  const renderSensitivityBadge = () => {
    if (!res) return null;
    const otherTzAlt = tzResolution?.alternatives?.find(
      (a) => Math.abs(a.utcOffsetMinutes - utcOffsetMinutes) >= 1,
    );
    return (
      <SensitivityPopover
        sensitivity={res.sensitivity}
        corridorMinutes={timeCorridorMin}
        onChangeCorridor={setTimeCorridorMin}
        tzUncertainty={
          tzResolution
            ? {
                isAmbiguousDst: tzResolution.isAmbiguousDst,
                hasAlternatives: Boolean(tzResolution.alternatives?.length),
                isRegionalOverride: tzResolution.sourceType === 'regional_override',
                currentOffsetMinutes: utcOffsetMinutes,
                ...(otherTzAlt
                  ? {
                      alternativeOffsetMinutes: otherTzAlt.utcOffsetMinutes,
                      alternativeLabelRu: otherTzAlt.labelRu,
                      alternativeLabelEn: otherTzAlt.labelEn,
                    }
                  : {}),
              }
            : undefined
        }
        locale={locale}
        terminology={terminology}
      />
    );
  };

  const renderGrahasTableContent = () => {
    if (!res) return null;
    return (
      <>
        <div className="table-wrap tabular">
          <table className="data-table">
            <thead>
              <tr>
                <th><Term id="concept.graha">{locale === 'ru' ? 'Граха' : 'Graha'}</Term></th>
                <th><Term id="chart.D1">D-1</Term></th>
                <th>{locale === 'ru' ? 'Градусы' : 'Deg'}</th>
                <th><Term id="concept.bhava">{locale === 'ru' ? 'Дом' : 'H'}</Term></th>
                <th><Term id="concept.bhava_chalit">{locale === 'ru' ? 'Чалит' : 'Ch'}</Term></th>
                <th><Term id="chart.D9">D-9</Term></th>
                <th><Term id="chart.D10">D-10</Term></th>
                <th><Term id="concept.nakshatra">{t.nakshatra}</Term></th>
                <th>{locale === 'ru' ? 'Статус' : 'Status'}</th>
              </tr>
            </thead>
            <tbody>
              {ALL_GRAHAS.map((body) => {
                const g = res.grahas[body];
                const chalitH = res.chalit.grahaChalitHouse[body];
                const shifted = chalitH !== g.wholeSignHouse;
                return (
                  <tr
                    key={body}
                    className={selectedGraha === body ? 'selected' : ''}
                    onClick={() => setSelectedGraha(selectedGraha === body ? null : body)}
                  >
                    <td style={{ fontWeight: 600 }}>
                      {formatGrahaName(body, locale, terminology)}
                    </td>
                    <td>{formatRashiName(g.signIndex, locale, terminology)}</td>
                    <td>{formatDms(g.degreeInSign)}</td>
                    <td>{g.wholeSignHouse}</td>
                    <td>
                      {chalitH}
                      {shifted && (
                        <span style={{ color: 'var(--warn-ink)', fontWeight: 700 }}>*</span>
                      )}
                    </td>
                    <td>
                      {formatRashiName(res.vargas.D9.grahas[body].signIndex, locale, terminology)}
                    </td>
                    <td>
                      {formatRashiName(res.vargas.D10.grahas[body].signIndex, locale, terminology)}
                    </td>
                    <td>
                      {g.nakshatra[locale]} ({g.pada})
                    </td>
                    <td>
                      {g.dignity !== 'neutral' && (
                        <span
                          className={`badge ${
                            g.dignity === 'debilitated' ? 'malefic' : 'benefic'
                          }`}
                        >
                          {formatDignity(g.dignity, locale, terminology)}
                        </span>
                      )}
                      {g.isVargottama && <span className="badge benefic">▫</span>}
                      {g.isRetrograde && body !== 'Rahu' && body !== 'Ketu' && (
                        <span className="badge">{formatRetroTableBadge(retroStyle)}</span>
                      )}
                      {g.isStationary && <span className="badge warn">S</span>}
                      {g.isCombust && <span className="badge malefic">^</span>}
                      {g.isGandanta && (
                        <span className="badge malefic">{t.badgeGandantaShort}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Collapsible Sripati Bhava Chalit Cusps Table */}
        <div style={{ marginTop: 10 }}>
          <button
            type="button"
            className="btn btn-wrap"
            style={{ padding: '4px 9px', fontSize: 11.5 }}
            onClick={() => setShowChalitCusps((v) => !v)}
          >
            {showChalitCusps
              ? locale === 'ru'
                ? '▾ Скрыть куспиды Шрипати (Мадхья / Сандхи)'
                : '▾ Hide Sripati Cusps (Madhya / Sandhi)'
              : locale === 'ru'
                ? '▸ Куспиды Бхава-чалит (Шрипати)'
                : '▸ Sripati Bhava Chalit Cusps'}
          </button>
          {showChalitCusps && (
            <div className="table-wrap tabular" style={{ marginTop: 8 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{locale === 'ru' ? 'Дом' : 'House'}</th>
                    <th><Term id="concept.sandhi">{locale === 'ru' ? 'Начало (Сандхи)' : 'Start (Sandhi)'}</Term></th>
                    <th><Term id="concept.madhya">{locale === 'ru' ? 'Середина (Мадхья)' : 'Midpoint (Madhya)'}</Term></th>
                    <th><Term id="concept.sandhi">{locale === 'ru' ? 'Конец (Сандхи)' : 'End (Sandhi)'}</Term></th>
                    <th>{locale === 'ru' ? 'Ширина' : 'Span'}</th>
                  </tr>
                </thead>
                <tbody>
                  {res.chalit.houses.map((h) => {
                    const sStart = (Math.floor(h.sandhiStart / 30) % 12) as 0;
                    const sEnd = (Math.floor(h.sandhiEnd / 30) % 12) as 0;
                    return (
                      <tr key={h.house} style={{ cursor: 'default' }}>
                        <td>
                          <strong>{h.house}</strong>
                        </td>
                        <td>
                          {formatRashiName(sStart, locale, terminology)}{' '}
                          {formatDms(h.sandhiStart % 30)}
                        </td>
                        <td>
                          {formatRashiName(h.madhyaSign, locale, terminology)}{' '}
                          {formatDms(h.bhavaMadhya % 30)}
                        </td>
                        <td>
                          {formatRashiName(sEnd, locale, terminology)}{' '}
                          {formatDms(h.sandhiEnd % 30)}
                        </td>
                        <td>{h.spanDeg.toFixed(1)}°</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  };

  const renderDashaContent = () => {
    if (!res) return null;
    return (
      <div className="dasha-tree-wrap">
        <ChunkErrorBoundary
          locale={locale}
          onReloadApp={() => void sharedAppUpdater.applyUpdate()}
        >
          <Suspense
            fallback={
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                {locale === 'ru' ? 'Загрузка Вимшоттари…' : 'Loading Vimshottari…'}
              </p>
            }
          >
            <DashaTree
              vimshottari={res.vimshottari}
              birthJdUt={res.jdUt}
              moonLongitude={res.grahas.Moon.longitude}
              nowJdUt={nowJd}
              locale={locale}
              terminology={terminology}
            />
          </Suspense>
        </ChunkErrorBoundary>
      </div>
    );
  };

  const renderYogasContent = () => {
    if (!yogaReport) return null;
    return (
      <YogasPanel
        report={yogaReport}
        locale={locale}
        activeYogaId={pinnedYoga?.id ?? null}
        lensFilter={yogaLensFilter}
        onChangeLensFilter={setYogaLensFilter}
        onHoverYoga={setHoveredYoga}
        onPinYoga={(y) => {
          setPinnedYoga(y);
          if (y && !chartSlots.includes(y.lens)) {
            setChartSlot(3, y.lens);
          }
        }}
        onShowOnChart={handleShowYogaOnChart}
        onOpenPedia={(id) => openPedia(id)}
      />
    );
  };

  const renderPanchangaContent = () => {
    if (!res) return null;
    return (
      <div>
        <div className="tabular" style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 8 }}>
          <Term id="concept.ayanamsha">{t.ayanamsha}</Term>: {formatDms(res.ayanamshaDeg)} (
          {formatAyanamshaName(res.config.ayanamsha)})
        </div>
        <div className="panchanga-grid tabular">
          <div className="panchanga-cell">
            <div className="panchanga-k">
              <Term id="panchanga.tithi">{t.tithi}</Term>
            </div>
            <div className="panchanga-v">{res.panchanga.tithi[locale]}</div>
            <div className="panchanga-sub">
              {(res.panchanga.tithi.remainingFraction * 100).toFixed(0)}%{' '}
              {locale === 'ru' ? 'ост.' : 'left'}
            </div>
          </div>
          <div className="panchanga-cell">
            <div
              className="panchanga-k"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}
            >
              <Term id="panchanga.vara">{t.vara}</Term>
              {res.panchanga.vara.isBeforeSunrise && (
                <InfoPopover
                  title={locale === 'ru' ? 'Рождение до восхода' : 'Pre-sunrise birth'}
                  ariaLabel={t.preSunriseNote}
                  triggerText={locale === 'ru' ? 'до восхода' : 'pre-sunrise'}
                  triggerClassName="info-pill-btn warn"
                  align="left"
                  width={270}
                >
                  <p>{t.preSunriseNote}</p>
                </InfoPopover>
              )}
            </div>
            <div className="panchanga-v">
              {formatVaraName(res.panchanga.vara, locale, terminology)}
            </div>
            <div className="panchanga-sub">
              {formatVaraCounterpart(res.panchanga.vara, locale, terminology)} (
              {formatGrahaName(res.panchanga.vara.lord, locale, terminology)})
            </div>
          </div>
          <div className="panchanga-cell">
            <div className="panchanga-k">
              <Term id="concept.nakshatra">{t.nakshatra}</Term>
            </div>
            <div className="panchanga-v">
              <Term id={`nakshatra.${res.panchanga.nakshatra.info.index}`}>
                {res.panchanga.nakshatra.info[locale]}
              </Term>{' '}
              ({res.panchanga.nakshatra.pada})
            </div>
            <div className="panchanga-sub">
              {formatGrahaName(res.panchanga.nakshatra.info.lord, locale, terminology)} ·{' '}
              {(res.panchanga.nakshatra.remainingFraction * 100).toFixed(0)}%
            </div>
          </div>
          <div className="panchanga-cell">
            <div className="panchanga-k">
              <Term id="panchanga.yoga">{t.yoga}</Term> /{' '}
              <Term id="panchanga.karana">{t.karana}</Term>
            </div>
            <div className="panchanga-v">{res.panchanga.yoga[locale]}</div>
            <div className="panchanga-sub">{res.panchanga.karana[locale]}</div>
          </div>
          <div className="panchanga-cell">
            <div
              className="panchanga-k"
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}
            >
              <span>{t.sunrise}</span>
              {res.sunRiseSet.polarCondition !== 'normal' && (
                <InfoPopover
                  title={locale === 'ru' ? 'Полярные сутки' : 'Polar day/night'}
                  ariaLabel={t.polarWarning}
                  triggerText={locale === 'ru' ? 'полярн.' : 'polar'}
                  triggerClassName="info-pill-btn warn"
                  align="right"
                  width={270}
                >
                  <p>{t.polarWarning}</p>
                </InfoPopover>
              )}
            </div>
            <div className="panchanga-v">
              {sunriseStr} / {sunsetStr}
            </div>
            <div className="panchanga-sub">
              {res.panchanga.isDayBirth
                ? locale === 'ru'
                  ? 'Дневное рождение'
                  : 'Day birth'
                : locale === 'ru'
                  ? 'Ночное рождение'
                  : 'Night birth'}
            </div>
          </div>
        </div>
        {res.planetaryWars.length > 0 && (
          <div className="notice-warn" style={{ marginTop: 8, marginBottom: 0 }}>
            <strong>
              <Term id="status.graha_yuddha">
                {locale === 'ru'
                  ? 'Граха-юддха (планетная война)'
                  : 'Graha Yuddha (Planetary War)'}
              </Term>
              :
            </strong>{' '}
            {res.planetaryWars
              .map(
                (w) =>
                  `${formatGrahaName(w.winner, locale, terminology)} ${t.beats} ${formatGrahaName(w.loser, locale, terminology)} (Δ${w.separationDeg.toFixed(2)}°)`,
              )
              .join(' · ')}
          </div>
        )}
      </div>
    );
  };

  const renderNotesContent = () => (
    <div>
      <textarea
        className="textarea"
        rows={8}
        disabled={anonymize}
        placeholder={
          locale === 'ru'
            ? 'Рабочие заметки по карте (хранятся только на вашем устройстве в IndexedDB)...'
            : 'Consultation notes (stored locally in IndexedDB)...'
        }
        value={anonymize ? '••••••' : notes}
        onChange={(e) => setNotes(e.target.value)}
      />
      <div style={{ marginTop: 8 }}>
        <button type="button" className="btn btn-primary" onClick={() => void handleSaveChart()}>
          <Save size={14} /> {t.saveChart}
        </button>
      </div>
    </div>
  );

  const handleDismissChartHighlightHint = () => {
    setDismissedHints((prev) => (prev.chartHighlight ? prev : { ...prev, chartHighlight: true }));
  };

  const renderInspectorPanel = () => (
    <div className="panel inspector-panel">
      {res ? (
        <GrahaInspector
          chart={res}
          selectedGraha={selectedGraha}
          focusVarga={activeFourthVarga}
          locale={locale}
          terminology={terminology}
          retroStyle={retroStyle}
          onSelectGraha={setSelectedGraha}
          onClose={() => setSelectedGraha(null)}
          grahaYogas={selectedGrahaYogaChips}
          showChartHighlightHint={!dismissedHints.chartHighlight}
          onDismissChartHighlightHint={handleDismissChartHighlightHint}
        />
      ) : (
        <p style={{ color: 'var(--muted)', fontSize: 13 }}>
          {locale === 'ru' ? 'Загрузка эфемерид...' : 'Loading ephemeris...'}
        </p>
      )}
    </div>
  );

  const renderPanchangaNotesPanel = () => (
    <section className="panel extra-panel">
      <div className="chart-toolbar" style={{ marginBottom: 8 }}>
        <div className="chip-group compact-chips">
          <button
            type="button"
            className={`chip ${extraTab === 'panchanga' ? 'active' : ''}`}
            onClick={() => setExtraTab('panchanga')}
          >
            {t.panchangaTab}
          </button>
          <button
            type="button"
            className={`chip ${extraTab === 'yogas' ? 'active' : ''}`}
            onClick={() => setExtraTab('yogas')}
          >
            ✦ {t.yogasTab}
            {yogaReport ? ` (${yogaReport.all.length})` : ''}
          </button>
          <button
            type="button"
            className={`chip ${extraTab === 'notes' ? 'active' : ''}`}
            onClick={() => setExtraTab('notes')}
          >
            {t.notesTab}
            {!anonymize && notes.trim().length > 0 && (
              <span className="chip-note-dot" aria-hidden="true" />
            )}
          </button>
        </div>
        {extraTab === 'yogas' && pinnedYoga && (
          <button
            type="button"
            className="btn"
            style={{ padding: '2px 7px', fontSize: 11.2 }}
            onClick={() => setPinnedYoga(null)}
          >
            {locale === 'ru' ? 'Сбросить' : 'Clear'}
          </button>
        )}
      </div>
      {extraTab === 'panchanga' && renderPanchangaContent()}
      {extraTab === 'yogas' && renderYogasContent()}
      {extraTab === 'notes' && renderNotesContent()}
    </section>
  );

  const renderDedicatedDashaPanel = () => (
    <section className="panel dasha-panel">
      <div className="panel-title">
        <span>
          {t.dashaTab} {t.dashaLevels}
        </span>
      </div>
      {renderDashaContent()}
    </section>
  );

  const effectivePrimaryTab: Exclude<CenterTab, 'dasha'> =
    centerTab === 'dasha' ? 'table' : centerTab;

  const termContextValue = useMemo(
    () => ({
      locale,
      terminology,
      termHints,
      openPedia,
      selectGraha: setSelectedGraha,
    }),
    [locale, terminology, termHints, openPedia],
  );

  return (
    <TermContextProvider value={termContextValue}>
    <div className="app-shell">
      {/* Hidden file inputs */}
      <input
        ref={jhdInputRef}
        type="file"
        accept=".jhd,.JHD"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportJhd(f);
          e.target.value = '';
        }}
      />
      <input
        ref={jsonInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportJson(f);
          e.target.value = '';
        }}
      />

      {/* MOBILE-ONLY TOP BAR (0px vertical chrome on desktop!) */}
      <header className="topbar mobile-topbar no-print">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="brand-mark" />
          <div style={{ minWidth: 0 }}>
            <div className="brand-title">
              {mobileSection !== 'charts' && mobileSection !== 'db' ? displayChartTitle : t.appTitle}
            </div>
            {mobileSection !== 'charts' && mobileSection !== 'db' && (
              <div style={{ fontSize: 10.5, color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} className="tabular">
                {birthDate} {birthTime.slice(0, 5)}
              </div>
            )}
          </div>
        </div>

        <div className="topbar-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setAiModalOpen(true)}
            disabled={!res}
          >
            <Sparkles size={14} />
            <span>{t.askAi}</span>
          </button>

          {/* Mobile single overflow menu button */}
          <div className="overflow-anchor">
            <button
              type="button"
              className={`btn btn-icon ${mobileMenuOpen ? 'btn-active' : ''}`}
              aria-label={t.more}
              aria-expanded={mobileMenuOpen}
              aria-haspopup="menu"
              onClick={() => setMobileMenuOpen((o) => !o)}
            >
              <MoreHorizontal size={16} />
            </button>

            {mobileMenuOpen && (
              <div className="overflow-menu">
                <div className="overflow-row">
                  <span>{locale === 'ru' ? 'Язык' : 'Language'}</span>
                  <div className="chip-group">
                    <button
                      type="button"
                      className={`chip ${locale === 'ru' ? 'active' : ''}`}
                      onClick={() => setLocale('ru')}
                    >
                      RU
                    </button>
                    <button
                      type="button"
                      className={`chip ${locale === 'en' ? 'active' : ''}`}
                      onClick={() => setLocale('en')}
                    >
                      EN
                    </button>
                  </div>
                </div>

                <div className="overflow-row">
                  <span>{locale === 'ru' ? 'Термины' : 'Terms'}</span>
                  <div className="chip-group">
                    <button
                      type="button"
                      className={`chip ${terminology === 'localized' ? 'active' : ''}`}
                      title={t.termsLocalizedHint}
                      onClick={() => setTerminology('localized')}
                    >
                      {t.termsLocalized}
                    </button>
                    <button
                      type="button"
                      className={`chip ${terminology === 'sanskrit' ? 'active' : ''}`}
                      title={t.termsSanskritHint}
                      onClick={() => setTerminology('sanskrit')}
                    >
                      {t.termsSanskrit}
                    </button>
                  </div>
                </div>

                <div className="overflow-row">
                  <span>{locale === 'ru' ? 'Ретро' : 'Retro'}</span>
                  <div className="chip-group">
                    <button
                      type="button"
                      className={`chip ${retroStyle === 'parentheses' ? 'active' : ''}`}
                      onClick={() => setRetroStyle('parentheses')}
                    >
                      (Sa)
                    </button>
                    <button
                      type="button"
                      className={`chip ${retroStyle === 'index_r' ? 'active' : ''}`}
                      onClick={() => setRetroStyle('index_r')}
                    >
                      Sa<sup style={{ fontSize: '0.72em' }}>R</sup>
                    </button>
                    <button
                      type="button"
                      className={`chip ${retroStyle === 'rx' ? 'active' : ''}`}
                      onClick={() => setRetroStyle('rx')}
                    >
                      Sa&#8201;℞
                    </button>
                  </div>
                </div>

                <div className="overflow-row">
                  <span>{locale === 'ru' ? 'Тема' : 'Theme'}</span>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '4px 9px', fontSize: 12 }}
                    onClick={() => setTheme((th) => (th === 'paper' ? 'graphite' : 'paper'))}
                  >
                    {theme === 'paper' ? <Moon size={13} /> : <Sun size={13} />}
                    <span>
                      {theme === 'paper'
                        ? locale === 'ru'
                          ? 'Тёмная'
                          : 'Dark'
                        : locale === 'ru'
                          ? 'Светлая'
                          : 'Light'}
                    </span>
                  </button>
                </div>

                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    openPedia();
                  }}
                >
                  <BookOpen size={14} />
                  <span>{t.pediaTitle}</span>
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSettingsModalOpen(true);
                  }}
                >
                  <SlidersHorizontal size={14} />
                  <span>{t.calcSettingsTitle}</span>
                  {(updateSnapshot.updateAvailable || updateSnapshot.updatedInOtherTab) && (
                    <span className="badge warn" style={{ marginLeft: 'auto', fontSize: 10.2 }}>
                      {locale === 'ru' ? 'Обновление' : 'Update'}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  className={`btn ${anonymize ? 'btn-active' : ''}`}
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setAnonymize((a) => !a);
                    setMobileMenuOpen(false);
                  }}
                >
                  {anonymize ? <EyeOff size={14} /> : <Eye size={14} />}
                  <span>{t.anonymize}</span>
                </button>

                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void handleShareLink();
                  }}
                >
                  <Link2 size={14} />
                  <span>{t.shareLink}</span>
                </button>

                {pwaInstall.canShowInstallGuide && (
                  <button
                    type="button"
                    className="btn"
                    style={{ width: '100%', justifyContent: 'flex-start' }}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      handleOpenInstall();
                    }}
                  >
                    <Smartphone size={14} />
                    <span>
                      {pwaInstall.platform === 'ios'
                        ? locale === 'ru'
                          ? 'На экран «Домой»'
                          : 'Add to Home Screen'
                        : locale === 'ru'
                          ? 'Установить приложение'
                          : 'Install App'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  disabled={!res}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handlePrint();
                  }}
                >
                  <Printer size={14} />
                  <span>{t.printA4}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* DEDICATED PRINT-ONLY A4 SUMMARY (loaded lazily after first chart paints) */}
      {res && printReady && (
        <ChunkErrorBoundary
          locale={locale}
          onReloadApp={() => void sharedAppUpdater.applyUpdate()}
        >
          <Suspense fallback={null}>
            <PrintSheet
              chart={res}
              title={displayChartTitle}
              birthDate={birthDate}
              birthTime={birthTime}
              offsetStr={formatOffsetStr(utcOffsetMinutes)}
              placeStr={displayPlace}
              anonymize={anonymize}
              leftVarga={leftVarga}
              rightVarga={rightVarga}
              chartStyle={chartStyle}
              retroStyle={retroStyle}
              layers={layers}
              locale={locale}
              terminology={terminology}
              nowJdUt={nowJd}
              sunriseStr={sunriseStr}
              sunsetStr={sunsetStr}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {/* MAIN ADAPTIVE WORKSPACE (2x2 Studio, 3-col Ultrawide, 1x4 Panorama, Portrait Stack, Mobile) */}
      <div
        data-layout-mode={layout.mode}
        className={`workspace no-print ${
          layout.effectivePanorama ? 'layout-panorama' : 'layout-2x2'
        } ${layout.splitAnalytics ? 'analytics-split' : ''} ${
          effectiveDrawerPinned ? 'drawer-pinned' : ''
        }`}
        onClick={() => {
          if (mobileMenuOpen) setMobileMenuOpen(false);
        }}
      >
        {/* DESKTOP 56px LABELED ACTIVITY RAIL — Single unified action center */}
        <nav className="activity-rail desktop-only no-print" aria-label="Workspace navigation">
          <div
            className="rail-brand"
            title={`${t.appTitle} · ${t.subtitle}${calcState.version ? ` · Swe ${calcState.version}` : ''}`}
          >
            <img src={`${import.meta.env.BASE_URL}icon.svg`} alt={t.appTitle} className="brand-mark" />
          </div>

          <button
            type="button"
            className={`rail-btn ${activeDrawer === 'input' ? 'active' : ''}`}
            onClick={() => setActiveDrawer((d) => (d === 'input' ? null : 'input'))}
            aria-label={locale === 'ru' ? 'Данные карты' : 'Birth Data'}
            aria-pressed={activeDrawer === 'input'}
          >
            <PenLine size={16.5} />
            <span>{t.railInput}</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${activeDrawer === 'db' ? 'active' : ''} ${
              storageHealth.showReminder || storageError ? 'has-dot' : ''
            }`}
            onClick={() => setActiveDrawer((d) => (d === 'db' ? null : 'db'))}
            aria-label={t.chartsDb}
            aria-pressed={activeDrawer === 'db'}
          >
            <Database size={16.5} />
            <span>{t.railDb}</span>
            <span className="rail-count tabular">{savedCharts.length}</span>
          </button>

          <button
            type="button"
            className="rail-btn"
            onClick={() => {
              handleNewChart();
              setActiveDrawer('input');
            }}
            aria-label={t.newChart}
          >
            <Plus size={16.5} />
            <span>{t.railNew}</span>
          </button>

          <div className="rail-divider" />

          <button
            type="button"
            className="rail-btn rail-ai-btn"
            onClick={() => setAiModalOpen(true)}
            disabled={!res}
            title={t.askAi}
            aria-label={t.askAi}
          >
            <Sparkles size={16.5} />
            <span>{t.railAi}</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${anonymize ? 'active' : ''}`}
            onClick={() => setAnonymize((a) => !a)}
            title={t.anonymize}
            aria-label={t.anonymize}
            aria-pressed={anonymize}
          >
            {anonymize ? <EyeOff size={16.5} /> : <Eye size={16.5} />}
            <span>{t.railAnon}</span>
          </button>

          <button
            type="button"
            className="rail-btn"
            onClick={() => void handleShareLink()}
            title={t.shareLink}
            aria-label={t.shareLink}
          >
            <Link2 size={16.5} />
            <span>{t.railShare}</span>
          </button>

          <button
            type="button"
            className="rail-btn"
            onClick={handlePrint}
            disabled={!res}
            title={t.printA4}
            aria-label={t.printA4}
          >
            <Printer size={16.5} />
            <span>{t.railPrint}</span>
          </button>

          <div className="rail-spacer" />

          {layout.canToggleDesktopLayout && (
            <button
              type="button"
              className={`rail-btn rail-layout-btn ${desktopLayout === 'panorama' ? 'active' : ''}`}
              onClick={() =>
                setDesktopLayout((m) => (m === 'studio' ? 'panorama' : 'studio'))
              }
              title={
                desktopLayout === 'panorama' ? t.switchToStudioHint : t.switchToPanoramaHint
              }
              aria-label={
                desktopLayout === 'panorama' ? t.switchToStudioHint : t.switchToPanoramaHint
              }
              aria-pressed={desktopLayout === 'panorama'}
            >
              {desktopLayout === 'panorama' ? (
                <Columns4 size={16.5} />
              ) : (
                <LayoutGrid size={16.5} />
              )}
              <span>
                {desktopLayout === 'panorama' ? t.railLayout1x4 : t.railLayout2x2}
              </span>
            </button>
          )}

          <button
            type="button"
            className={`rail-btn ${pediaOpen ? 'active' : ''}`}
            onClick={() => openPedia()}
            title={t.pediaTitle}
            aria-label={t.pediaTitle}
          >
            <BookOpen size={16.5} />
            <span>{t.railPedia}</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${
              calcConfig.presetId === 'custom' ||
              updateSnapshot.updateAvailable ||
              updateSnapshot.updatedInOtherTab
                ? 'has-dot'
                : ''
            }`}
            onClick={() => setSettingsModalOpen(true)}
            title={t.calcSettingsTitle}
            aria-label={t.calcSettingsTitle}
          >
            <SlidersHorizontal size={16.5} />
            <span>{t.railSettings}</span>
          </button>

          {calcState.version && (
            <div
              className="rail-meta tabular"
              title={`Swiss Ephemeris WASM ${calcState.version}${calcState.computeMs !== undefined ? ` · ${calcState.computeMs.toFixed(1)} ms` : ''}`}
            >
              Swe
            </div>
          )}
        </nav>

        {/* CLICK-AWAY BACKDROP FOR UNPINNED DESKTOP DRAWER */}
        {activeDrawer && !effectiveDrawerPinned && (
          <div
            className="drawer-backdrop desktop-only"
            onClick={() => setActiveDrawer(null)}
            aria-hidden="true"
          />
        )}

        {/* SEPARATE INPUT / DATABASE DRAWER (Overlay or Pinned on desktop; full section on mobile) */}
        <aside
          className={`sidebar-col ${mobileSection !== 'db' ? 'mobile-hide' : ''} ${
            activeDrawer
              ? effectiveDrawerPinned
                ? 'drawer-pinned-open'
                : 'drawer-overlay-open'
              : 'desktop-closed'
          }`}
        >
          {(isMobileViewport || activeDrawer === 'input') && (
            <div className="panel drawer-panel" style={{ marginBottom: isMobileViewport ? 14 : 0 }}>
              <div className="panel-title">
                <span>{locale === 'ru' ? 'Данные карты' : 'Birth Data'}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '2px 7px', fontSize: 11.2 }}
                    onClick={handleNewChart}
                  >
                    + {t.newChart}
                  </button>
                  {layout.canPinDrawer && (
                    <button
                      type="button"
                      className={`btn btn-icon desktop-only ${drawerPinned ? 'btn-active' : ''}`}
                      style={{ padding: '3px 5px' }}
                      onClick={() => setDrawerPinned((p) => !p)}
                      title={drawerPinned ? t.unpinPanel : t.pinPanel}
                      aria-label={drawerPinned ? t.unpinPanel : t.pinPanel}
                    >
                      {drawerPinned ? <PinOff size={13.5} /> : <Pin size={13.5} />}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-icon desktop-only"
                    style={{ padding: '3px 5px' }}
                    onClick={() => setActiveDrawer(null)}
                    title={t.close}
                    aria-label={t.close}
                  >
                    <X size={13.5} />
                  </button>
                </div>
              </div>

            <div className="field">
              <label>{locale === 'ru' ? 'Имя / название' : 'Name'}</label>
              <input
                className="input"
                value={anonymize ? displayChartTitle : chartName}
                disabled={anonymize}
                onChange={(e) => setChartName(e.target.value)}
              />
            </div>

            <div className={`row-2 row-2-datetime date-time-row ${effectiveClockFormat === '12h' ? 'is-12h' : ''}`}>
              <DateInput
                value={birthDate}
                onChange={setBirthDate}
                locale={locale}
                calendar={calendar}
                resetKey={`${activeId}:${formResetSeq}`}
                dateFormatId={effectiveDateFormatId}
                onCycleDateFormat={handleCycleEnDateFormat}
                onSwitchToJulian={() => setCalendar('julian')}
              />
              <TimeInput
                value={birthTime}
                onChange={setBirthTime}
                locale={locale}
                resetKey={`${activeId}:${formResetSeq}`}
                clockFormat={effectiveClockFormat}
                onToggleClockFormat={handleToggleClockFormat}
              />
            </div>

            {(birthYear < 1925 || calendar !== 'auto') && (
              <div className="field">
                <label>{t.calendarLabel}</label>
                <select
                  className="select"
                  value={calendar}
                  onChange={(e) => setCalendar(e.target.value as CalendarSystem)}
                >
                  <option value="auto">{t.calendarAuto}</option>
                  <option value="gregorian">{t.calendarGregorian}</option>
                  <option value="julian">{t.calendarJulian}</option>
                </select>
                {calendar === 'julian' && birthYear >= 1925 && (
                  <div className="field-micro-hint is-error">
                    <span>
                      {locale === 'ru'
                        ? 'Включён юлианский календарь для даты ≥ 1925 (сдвиг 13 дней)'
                        : 'Julian calendar is active for a ≥ 1925 date (13-day shift)'}
                    </span>
                    <button
                      type="button"
                      className="field-micro-action"
                      onClick={() => setCalendar('auto')}
                    >
                      {locale === 'ru' ? 'Сбросить на авто' : 'Reset to Auto'}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="field city-dropdown">
              <label>
                {locale === 'ru' ? 'Город рождения (офлайн 42k)' : 'Birth City (42k offline)'}
              </label>
              <input
                className="input"
                disabled={anonymize}
                value={anonymize ? '••••••' : cityDropdownOpen ? cityQuery : locationName}
                placeholder={t.searchCityPlaceholder}
                onFocus={() => {
                  if (anonymize) return;
                  setCityDropdownOpen(true);
                }}
                onChange={(e) => {
                  setCityQuery(e.target.value);
                  setCityDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (!cityDropdownOpen) return;
                  if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setCityActiveIdx((i) => Math.min(i + 1, Math.max(0, cityResults.length - 1)));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setCityActiveIdx((i) => Math.max(0, i - 1));
                  } else if (e.key === 'Enter' && cityResults[cityActiveIdx]) {
                    e.preventDefault();
                    handleSelectCity(cityResults[cityActiveIdx]!);
                  } else if (e.key === 'Escape') {
                    setCityDropdownOpen(false);
                  }
                }}
                onBlur={() => {
                  if (cityBlurTimerRef.current !== null) {
                    window.clearTimeout(cityBlurTimerRef.current);
                  }
                  cityBlurTimerRef.current = window.setTimeout(() => {
                    cityBlurTimerRef.current = null;
                    setCityDropdownOpen(false);
                  }, 180);
                }}
              />
              {cityDropdownOpen && (
                <div className="city-results">
                  {citiesIndexing && cityResults.length === 0 && !citiesError && (
                    <div className="city-option" style={{ color: 'var(--muted)', cursor: 'default' }}>
                      <span>{t.indexingCities}</span>
                    </div>
                  )}
                  {citiesError && cityResults.length === 0 && (
                    <div className="city-option" style={{ color: 'var(--malefic)', cursor: 'default' }}>
                      <span>
                        {locale === 'ru'
                          ? 'Офлайн-база городов недоступна'
                          : 'Offline city index unavailable'}
                      </span>
                      <button
                        type="button"
                        className="field-micro-action"
                        onPointerDown={(e) => {
                          e.preventDefault();
                          setCitiesError(null);
                          setCitiesIndexing(true);
                          setCitiesRetrySeq((s) => s + 1);
                        }}
                      >
                        {locale === 'ru' ? 'Повторить' : 'Retry'}
                      </button>
                    </div>
                  )}
                  {cityResults.map((c, idx) => (
                    <button
                      key={c.id}
                      type="button"
                      className={`city-option ${idx === cityActiveIdx ? 'focused' : ''}`}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handleSelectCity(c);
                      }}
                    >
                      <span>{c.nameRu ? `${c.nameRu} (${c.nameEn})` : c.nameEn}</span>
                      <span className="city-option-meta">
                        {c.regionCode ? c.regionCode : c.country} · {c.ianaTimezone.split('/').pop()}
                      </span>
                    </button>
                  ))}
                  {cityQuery.trim().length >= 2 && (
                    <button
                      type="button"
                      className="city-option"
                      style={{ color: 'var(--accent)', fontWeight: 600 }}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        void handleSearchOsm();
                      }}
                    >
                      <span>{osmSearching ? '...' : `🌐 ${t.searchOsm}: «${cityQuery}»`}</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="row-2">
              <div className="field">
                <label>{locale === 'ru' ? 'Широта (N+)' : 'Latitude'}</label>
                <input
                  className="input tabular"
                  type="text"
                  inputMode="decimal"
                  disabled={anonymize}
                  value={anonymize ? '••.••••' : latText}
                  placeholder="55.7558"
                  onFocus={() => {
                    latFocusedRef.current = true;
                  }}
                  onChange={(e) => {
                    const raw = e.target.value.replace(',', '.');
                    setLatText(raw);
                    if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(raw.trim())) {
                      const n = parseFloat(raw);
                      if (Number.isFinite(n)) {
                        handleManualCoordsChange(n, longitude);
                      }
                    }
                  }}
                  onBlur={() => {
                    latFocusedRef.current = false;
                    setLatText(String(latitude));
                  }}
                />
              </div>
              <div className="field">
                <label>{locale === 'ru' ? 'Долгота (E+)' : 'Longitude'}</label>
                <input
                  className="input tabular"
                  type="text"
                  inputMode="decimal"
                  disabled={anonymize}
                  value={anonymize ? '••.••••' : lonText}
                  placeholder="37.6173"
                  onFocus={() => {
                    lonFocusedRef.current = true;
                  }}
                  onChange={(e) => {
                    const raw = e.target.value.replace(',', '.');
                    setLonText(raw);
                    if (/^-?(?:\d+\.?\d*|\.\d+)$/.test(raw.trim())) {
                      const n = parseFloat(raw);
                      if (Number.isFinite(n)) {
                        handleManualCoordsChange(latitude, n);
                      }
                    }
                  }}
                  onBlur={() => {
                    lonFocusedRef.current = false;
                    setLonText(String(longitude));
                  }}
                />
              </div>
            </div>

            <div className="field">
              <label>
                {locale === 'ru' ? 'Часовой пояс (UTC)' : 'UTC Offset'} ·{' '}
                <strong className="tabular">{formatOffsetStr(utcOffsetMinutes)}</strong>{' '}
                {!anonymize && ianaTimezone && (
                  <span style={{ fontWeight: 400 }}>({ianaTimezone})</span>
                )}
              </label>
              <div className="utc-input-row">
                <input
                  className="input tabular"
                  type="text"
                  value={offsetText}
                  placeholder="+03:00"
                  aria-label="UTC offset ±HH:MM"
                  onFocus={() => {
                    offsetFocusedRef.current = true;
                  }}
                  onChange={(e) => {
                    const val = e.target.value;
                    setOffsetText(val);
                    const parsed = parseOffsetHm(val);
                    if (parsed !== null) {
                      setIsManualOffset(true);
                      setUtcOffsetMinutes(parsed);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      offsetFocusedRef.current = false;
                      setOffsetText(formatOffsetHm(utcOffsetMinutes));
                    }
                  }}
                  onBlur={() => {
                    offsetFocusedRef.current = false;
                    setOffsetText(formatOffsetHm(utcOffsetMinutes));
                  }}
                />
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '4px 7px', fontSize: 11.5 }}
                  title={
                    locale === 'ru'
                      ? 'Установить местное среднее солнечное время (LMT = долгота × 4 мин)'
                      : 'Set Local Mean Time (LMT = longitude × 4 min)'
                  }
                  onClick={() => {
                    setIsManualOffset(true);
                    setUtcOffsetMinutes(Math.round(longitude * 240) / 60);
                  }}
                >
                  {t.lmtBtn}
                </button>
                {isManualOffset && ianaTimezone && ianaTimezone !== 'UTC' && (
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '4px 7px', fontSize: 11.5 }}
                    onClick={() => setIsManualOffset(false)}
                    title={
                      locale === 'ru'
                        ? 'Вернуть авто-определение по IANA tzdb'
                        : 'Restore automatic IANA timezone lookup'
                    }
                  >
                    {t.autoBtn}
                  </button>
                )}
              </div>
            </div>

            {/* Compact UTC Summary + ⓘ Explanation Popover (v0.1.6) */}
            {(tzCompactSummary || isManualOffset) && (
              <div
                className={`tz-compact-bar tabular ${
                  tzResolution &&
                  (tzResolution.isAmbiguousDst ||
                    tzResolution.isNonExistentGap ||
                    tzResolution.sourceType === 'regional_override' ||
                    tzResolution.sourceType === 'city_lmt' ||
                    Boolean(tzResolution.alternatives?.length))
                    ? 'is-warn'
                    : ''
                }`}
              >
                <div className="tz-compact-line">
                  <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {tzCompactSummary}
                  </span>
                  {tzExplanation && (
                    <InfoPopover
                      title={locale === 'ru' ? 'Как определён часовой пояс' : 'How UTC Offset Was Determined'}
                      ariaLabel={locale === 'ru' ? 'Подробнее о часовом поясе' : 'Timezone details'}
                      align="left"
                      width={310}
                    >
                      {isManualOffset && tzResolution && (
                        <p style={{ fontWeight: 600 }}>
                          {locale === 'ru'
                            ? `Задано вручную: ${formatOffsetStr(utcOffsetMinutes)} (авто: ${formatOffsetStr(tzResolution.utcOffsetMinutes)})`
                            : `Manual: ${formatOffsetStr(utcOffsetMinutes)} (auto: ${formatOffsetStr(tzResolution.utcOffsetMinutes)})`}
                        </p>
                      )}
                      <p>{tzExplanation}</p>
                      {tzSourceLabel && (
                        <div className="tz-explain-source">
                          <span>
                            {locale === 'ru' ? 'Источник: ' : 'Source: '}
                            {tzSourceLabel}
                          </span>
                          {!anonymize && regionCode && <span>{regionCode}</span>}
                        </div>
                      )}
                    </InfoPopover>
                  )}
                </div>

                {tzResolution?.alternatives && tzResolution.alternatives.length > 0 && (
                  <div className="tz-explain-actions">
                    {tzResolution.alternatives.map((alt) => {
                      const isCurrent =
                        Math.abs(utcOffsetMinutes - alt.utcOffsetMinutes) < 1 / 120;
                      const isAutoValue =
                        Math.abs(tzResolution.utcOffsetMinutes - alt.utcOffsetMinutes) < 1 / 120;
                      return (
                        <button
                          key={`${alt.utcOffsetSeconds}-${alt.labelEn}`}
                          type="button"
                          className={`btn btn-wrap ${isCurrent ? 'btn-active' : ''}`}
                          style={{ padding: '2px 7px', fontSize: 11 }}
                          onClick={() => {
                            if (isAutoValue) {
                              setIsManualOffset(false);
                              setUtcOffsetMinutes(alt.utcOffsetMinutes);
                            } else {
                              setIsManualOffset(true);
                              setUtcOffsetMinutes(alt.utcOffsetMinutes);
                            }
                          }}
                        >
                          {locale === 'ru' ? alt.labelRu : alt.labelEn}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {!anonymize && (
              <div className="field">
                <label>{t.tagsLabel}</label>
                <input
                  className="input"
                  value={tagsInput}
                  placeholder={t.tagsPlaceholder}
                  onChange={(e) => setTagsInput(e.target.value)}
                />
              </div>
            )}

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => void handleSaveChart()}
              >
                <Save size={14} />
                <span>{t.saveChart}</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={handleExportJhd}
                title={t.exportJhd}
              >
                <Download size={13} /> .jhd
              </button>
            </div>
          </div>
          )}

          {/* SAVED CHARTS & FAMOUS LIBRARY (separate drawer on desktop; below form on mobile) */}
          {(isMobileViewport || activeDrawer === 'db') && (
            <div className="panel drawer-panel drawer-db-panel">
              <div className="panel-title">
                <span>
                  {dbView === 'saved'
                    ? `${t.myChartsTab} (${savedCharts.length})`
                    : `${t.libraryTab} (${famousLibrary?.length ?? FAMOUS_CHARTS_COUNT})`}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  {layout.canPinDrawer && (
                    <button
                      type="button"
                      className={`btn btn-icon desktop-only ${drawerPinned ? 'btn-active' : ''}`}
                      style={{ padding: '3px 5px' }}
                      onClick={() => setDrawerPinned((p) => !p)}
                      title={drawerPinned ? t.unpinPanel : t.pinPanel}
                      aria-label={drawerPinned ? t.unpinPanel : t.pinPanel}
                    >
                      {drawerPinned ? <PinOff size={13.5} /> : <Pin size={13.5} />}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-icon desktop-only"
                    style={{ padding: '3px 5px' }}
                    onClick={() => setActiveDrawer(null)}
                    title={t.close}
                    aria-label={t.close}
                  >
                    <X size={13.5} />
                  </button>
                </div>
              </div>

              <div className="chip-group db-view-tabs" role="tablist" aria-label={t.chartsDb}>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dbView === 'saved'}
                  className={`chip ${dbView === 'saved' ? 'active' : ''}`}
                  onClick={() => setDbView('saved')}
                >
                  {t.myChartsTab} ({savedCharts.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dbView === 'library'}
                  className={`chip ${dbView === 'library' ? 'active' : ''}`}
                  onClick={() => setDbView('library')}
                >
                  {t.libraryTab} ({famousLibrary?.length ?? FAMOUS_CHARTS_COUNT})
                </button>
              </div>

              {dbView === 'saved' ? (
                <>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '3px 7px', fontSize: 11.2 }}
                      onClick={() => jhdInputRef.current?.click()}
                      title={t.importJhd}
                    >
                      <FileUp size={11} /> .jhd
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '3px 7px', fontSize: 11.2 }}
                      onClick={() => void handleExportJson()}
                      title={t.exportJson}
                    >
                      ↓ {locale === 'ru' ? 'Бэкап' : 'Backup'}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      style={{ padding: '3px 7px', fontSize: 11.2 }}
                      onClick={() => jsonInputRef.current?.click()}
                      title={
                        locale === 'ru'
                          ? 'Импорт JSON-бэкапа (добавляет новые и обновляет совпадающие карты)'
                          : 'Import JSON backup (adds new and updates matching charts)'
                      }
                    >
                      ↑ {locale === 'ru' ? 'Восст.' : 'Restore'}
                    </button>
                  </div>

                  {storageHealth.status && (
                    <StorageStatusCard
                      variant="compact"
                      status={storageHealth.status}
                      standalone={pwaInstall.standalone}
                      canNativeInstall={pwaInstall.canNativeInstall}
                      canShowInstallGuide={pwaInstall.canShowInstallGuide}
                      totalChartsCount={savedCharts.length}
                      ownChartsCount={storageHealth.ownCount}
                      unbackedCount={storageHealth.unbackedCount}
                      lastBackupAt={storageHealth.lastBackupAt}
                      locale={locale}
                      onRequestProtection={() => void handleRequestStorageProtection()}
                      onOpenInstall={handleOpenInstall}
                      onExportBackup={() => void handleExportJson()}
                      onImportBackup={() => jsonInputRef.current?.click()}
                    />
                  )}

                  <input
                    className="input db-filter-input"
                    placeholder={
                      locale === 'ru'
                        ? 'Поиск по имени, городу, тегам...'
                        : 'Search name, city, tags...'
                    }
                    value={dbFilter}
                    onChange={(e) => setDbFilter(e.target.value)}
                  />

                  <div className="saved-list">
                    {filteredSaved.map((c) => {
                      const rawLib = !anonymize ? famousById.get(c.id) : undefined;
                      const libEntry =
                        rawLib &&
                        c.localDateTime === rawLib.localDateTime &&
                        Math.abs(c.coordinates.latitude - rawLib.coordinates.latitude) < 1e-3 &&
                        Math.abs(c.coordinates.longitude - rawLib.coordinates.longitude) < 1e-3
                          ? rawLib
                          : undefined;
                      return (
                        <div
                          key={c.id}
                          className={`saved-item ${c.id === activeId ? 'active' : ''}`}
                          onClick={() => {
                            loadChartIntoEditor(c);
                            switchMobileSection('charts');
                            if (!effectiveDrawerPinned) setActiveDrawer(null);
                          }}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="lib-item-head">
                              <span className="saved-item-name">
                                {anonymize ? t.native : c.name}
                              </span>
                              {libEntry && <RoddenBadge entry={libEntry} locale={locale} />}
                            </div>
                            <div className="saved-item-sub tabular">
                              {c.localDateTime.replace('T', ' ').slice(0, 16)}
                              {!anonymize && c.locationName
                                ? ` · ${c.locationName}`
                                : ` · ${formatOffsetStr(c.utcOffsetMinutes)}`}
                            </div>
                            {!anonymize && c.tags.length > 0 && (
                              <div className="saved-tags">
                                {c.tags.slice(0, 3).map((tag) => (
                                  <span key={tag} className="tag-pill">
                                    #{tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            className="btn btn-icon"
                            style={{ border: 'none', background: 'transparent', padding: 4 }}
                            aria-label={locale === 'ru' ? 'Удалить карту' : 'Delete chart'}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteChart(c);
                            }}
                          >
                            <Trash2 size={13} color="var(--muted)" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <input
                    className="input db-filter-input"
                    placeholder={t.librarySearchPlaceholder}
                    value={libraryFilter}
                    onChange={(e) => setLibraryFilter(e.target.value)}
                  />

                  <div className="lib-filters">
                    {FAMOUS_CHART_CATEGORIES.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        className={`lib-filter-pill ${libraryCategory === cat.id ? 'active' : ''}`}
                        onClick={() => setLibraryCategory(cat.id)}
                      >
                        {locale === 'ru' ? cat.labelRu : cat.labelEn}
                      </button>
                    ))}
                    <span className="lib-verified-group">
                      <HoverTooltip
                        title={t.onlyVerifiedFilter}
                        content={t.onlyVerifiedTooltip}
                        delayMs={150}
                        width={240}
                      >
                        <button
                          type="button"
                          className={`lib-filter-pill ${libraryOnlyVerified ? 'active' : ''}`}
                          aria-pressed={libraryOnlyVerified}
                          onClick={() => setLibraryOnlyVerified((v) => !v)}
                        >
                          {t.onlyVerifiedFilter}
                        </button>
                      </HoverTooltip>
                      <Term
                        id="concept.rodden_scale"
                        variant="badge"
                        showBadgeIcon
                        className="rodden-scale-info-btn"
                        hoverTip={{
                          title:
                            locale === 'ru'
                              ? 'Шкала достоверности Родден (AA–DD)'
                              : 'Rodden Rating Scale (AA–DD)',
                          content:
                            locale === 'ru'
                              ? 'Международный стандарт оценки точности времени рождения. Нажмите, чтобы увидеть всю шкалу и открыть справку в Джйотишпедии.'
                              : 'International standard for birth-time source reliability. Click to view all tiers and open Jyotishpedia.',
                          delayMs: 140,
                          width: 265,
                        }}
                        align="right"
                        width={356}
                      >
                        {locale === 'ru' ? 'Шкала' : 'Scale'}
                      </Term>
                    </span>
                  </div>

                  <div className="saved-list lib-list">
                    {!famousLibrary ? (
                      <div className="lib-empty">
                        {locale === 'ru' ? 'Загрузка библиотеки…' : 'Loading library…'}
                      </div>
                    ) : filteredLibrary.length === 0 ? (
                      <div className="lib-empty">{t.libraryEmpty}</div>
                    ) : (
                      filteredLibrary.map((entry) => {
                        const isSaved = savedChartIds.has(entry.id);
                        const entryName = locale === 'ru' ? entry.nameRu : entry.nameEn;
                        const entryPlace = locale === 'ru' ? entry.locationNameRu : entry.locationNameEn;
                        const entrySummary = locale === 'ru' ? entry.summaryRu : entry.summaryEn;
                        const lagnaLabel = formatRashiName(entry.lagnaSignIndex, locale, terminology);
                        return (
                          <div
                            key={entry.id}
                            className={`saved-item lib-item ${entry.id === activeId ? 'active' : ''}`}
                            onClick={() => handleOpenFamousChart(entry)}
                          >
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div className="lib-item-head">
                                <span className="saved-item-name">{entryName}</span>
                                <RoddenBadge entry={entry} locale={locale} />
                              </div>
                              <div className="saved-item-sub tabular">
                                {entry.localDateTime.slice(0, 10)} · {lagnaLabel} · {entryPlace}
                              </div>
                              <div className="lib-item-summary">{entrySummary}</div>
                            </div>
                            <button
                              type="button"
                              className={`btn btn-icon lib-save-btn ${isSaved ? 'is-saved' : ''}`}
                              style={{ border: 'none', background: 'transparent', padding: 4 }}
                              title={isSaved ? t.inMyCharts : t.addToMyCharts}
                              aria-label={isSaved ? t.inMyCharts : t.addToMyCharts}
                              disabled={isSaved}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleSaveFamousToMyCharts(entry);
                              }}
                            >
                              {isSaved ? (
                                <Check size={13.5} color="var(--benefic)" />
                              ) : (
                                <BookmarkPlus size={13.5} color="var(--muted)" />
                              )}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="lib-footer-hint">{t.libraryFooterHint}</div>
                </>
              )}
            </div>
          )}
        </aside>

        {/* CENTERED ADAPTIVE WORKSPACE CANVAS (keeps rail & drawer anchored cleanly at left edge) */}
        <div className="workspace-canvas">
          {/* CENTER PURE CHARTS STAGE (0px vertical header chrome on desktop!) */}
          <section className={`charts-stage ${mobileSection !== 'charts' ? 'mobile-hide' : ''}`}>
          {/* Mobile-only compact chart title & sensitivity bar */}
          <div className="panel mobile-only-block" style={{ marginBottom: 8, padding: '8px 10px' }}>
            <div className="chart-toolbar" style={{ marginBottom: 0 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <strong style={{ fontSize: 14.2 }}>{displayChartTitle}</strong>
                <span className="tabular chart-meta-inline">
                  {birthDate} {birthTime} ({formatOffsetStr(utcOffsetMinutes)})
                  {displayPlace ? ` · ${displayPlace}` : ''}
                </span>
              </div>
              {renderSensitivityBadge()}
            </div>
          </div>

          {isMobileViewport && storageError && (
            <div
              className="notice-warn"
              style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)', margin: '0 0 8px' }}
            >
              {locale === 'ru'
                ? 'Локальная база браузера недоступна — сохранённые карты могут не сохраниться после закрытия вкладки.'
                : 'Local browser storage is unavailable — saved charts may not persist after closing this tab.'}
            </div>
          )}

          {isMobileViewport && storageHealth.showReminder && (
            <div style={{ marginBottom: 8 }}>
              <StorageBackupBanner
                reason={storageHealth.reminderReason}
                ownCount={storageHealth.ownCount}
                unbackedCount={storageHealth.unbackedCount}
                canShowInstallGuide={pwaInstall.canShowInstallGuide}
                locale={locale}
                onDownloadBackup={() => void handleExportJson()}
                onOpenInstall={handleOpenInstall}
                onSnooze={storageHealth.snoozeReminder}
              />
            </div>
          )}

          <div className="panel charts-panel">
            {res && (
              <>
                {/* MOBILE 1-TAP CHART SWITCHER: Triad (D-1 | Moon | D-9) + 4th lens */}
                <div className="mobile-chart-tabs" role="tablist" aria-label={t.chartsTab}>
                  {MOBILE_SLOT_ORDER.map((slotIdx) => {
                    const viewId = chartSlots[slotIdx];
                    const active = mobileSlotIdx === slotIdx;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        className={`mobile-chart-tab ${active ? 'active' : ''}`}
                        onClick={() => setMobileSlotIdx(slotIdx)}
                      >
                        {getChartViewShortTab(viewId, locale)}
                      </button>
                    );
                  })}
                </div>

                <div className="charts-pair grid-2x2">
                  {(isMobileViewport ? [mobileSlotIdx] : ([0, 1, 2, 3] as const)).map((slotIdx) => {
                    const viewId = chartSlots[slotIdx];
                    const supportsMoonOverlay = viewId === 'D1' || viewId === 'CHALIT';
                    const isYogaLens = viewId === 'D1' || viewId === 'CHANDRA' || viewId === 'D9';
                    const slotYogas = isYogaLens && yogaReport ? yogaReport.byLens[viewId] : [];
                    const slotMajorCount = slotYogas.filter((y) => y.category !== 'sambandha').length;
                    const slotActiveYoga =
                      activeYoga && activeYoga.lens === viewId ? activeYoga : null;
                    return (
                      <div key={slotIdx} className="chart-card">
                        <div className="chart-card-head">
                          <div className="chart-card-head-left">
                            <select
                              className="select chart-slot-select"
                              value={viewId}
                              onChange={(e) => setChartSlot(slotIdx, e.target.value as ChartViewId)}
                              aria-label={`Chart slot ${slotIdx + 1}`}
                            >
                              {renderChartOptions()}
                            </select>
                            {supportsMoonOverlay && (
                              <HoverTooltip
                                title={t.layerMoonHouses}
                                content={TERM_EXPLANATIONS[locale].moonOverlay}
                                width={256}
                              >
                                <button
                                  type="button"
                                  className={`chart-moon-btn ${layers.moonHouses ? 'active' : ''}`}
                                  onClick={() => toggleLayer('moonHouses')}
                                  aria-label={t.layerMoonHouses}
                                  aria-pressed={layers.moonHouses}
                                >
                                  ☾
                                </button>
                              </HoverTooltip>
                            )}
                            {(isMobileViewport || slotIdx === 0) && (
                              <ChartLegendPopover
                                locale={locale}
                                ketuAspects={res.config.ketuAspects !== false}
                                retroStyle={retroStyle}
                                align="left"
                                triggerClassName="chart-legend-btn"
                              />
                            )}
                            {isYogaLens && slotYogas.length > 0 && (
                              <ChartYogasPopover
                                chartLabel={getChartViewShortTab(viewId, locale)}
                                yogas={slotYogas}
                                majorCount={slotMajorCount}
                                pinnedYogaId={pinnedYoga?.id ?? null}
                                hasActiveYoga={Boolean(slotActiveYoga)}
                                locale={locale}
                                onHoverYoga={setHoveredYoga}
                                onPinYoga={setPinnedYoga}
                                onOpenAll={() => {
                                  setYogaLensFilter(viewId);
                                  setCenterTab('yogas');
                                  setExtraTab('yogas');
                                  if (isMobileViewport) switchMobileSection('table', 'yogas');
                                }}
                              />
                            )}
                          </div>
                          <span className="tabular chart-slot-ref">
                            {formatSlotRefCaption(res, viewId)}
                          </span>
                        </div>
                        <div className="chart-svg-wrap">
                          <VedicChartSvg
                            chart={res}
                            varga={viewId}
                            style={chartStyle}
                            retroStyle={retroStyle}
                            layers={layers}
                            locale={locale}
                            terminology={terminology}
                            selectedGraha={selectedGraha}
                            onSelectGraha={setSelectedGraha}
                            compact={compactCharts}
                            highlightedYoga={slotActiveYoga}
                            {...(isYogaLens ? { yogaCountBySign: yogaCountByLensSign[viewId] } : {})}
                          />
                          {slotActiveYoga && (
                            <div className={`chart-active-yoga-bar tone-${slotActiveYoga.tone}`}>
                              <span className="chart-active-yoga-text">
                                ✦ {locale === 'ru' ? slotActiveYoga.nameRu : slotActiveYoga.nameEn}
                              </span>
                              {pinnedYoga?.id === slotActiveYoga.id && (
                                <button
                                  type="button"
                                  className="chart-active-yoga-clear"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setPinnedYoga(null);
                                  }}
                                  aria-label={t.close}
                                >
                                  <X size={11} />
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>

        {/* RIGHT / BOTTOM ANALYTICS PANE */}
        <div className="right-pane">
          <div className="right-pane-header">
            {/* QUIET FRAMELESS 1-LINE STATUS BAR */}
            <div className="right-meta-strip desktop-only">
              {!(activeDrawer === 'input' && effectiveDrawerPinned) ? (
                <button
                  type="button"
                  className="right-meta-title-btn"
                  onClick={() => setActiveDrawer('input')}
                  title={locale === 'ru' ? 'Открыть данные рождения' : 'Open birth data'}
                >
                  <strong>{displayChartTitle}</strong>
                  <span className="tabular right-meta-date">
                    {birthDate} {birthTime.slice(0, 5)}
                    {displayPlace ? ` · ${displayPlace}` : ''}
                  </span>
                </button>
              ) : (
                <span className="right-meta-spacer" />
              )}
              <div style={{ flexShrink: 0 }}>{renderSensitivityBadge()}</div>
            </div>

            {!isMobileViewport && storageError && (
              <div
                className="notice-warn"
                style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)', margin: 0 }}
              >
                {locale === 'ru'
                  ? 'Локальная база браузера недоступна — сохранённые карты могут не сохраниться после закрытия вкладки.'
                  : 'Local browser storage is unavailable — saved charts may not persist after closing this tab.'}
              </div>
            )}
            {!isMobileViewport && storageHealth.showReminder && (
              <StorageBackupBanner
                reason={storageHealth.reminderReason}
                ownCount={storageHealth.ownCount}
                unbackedCount={storageHealth.unbackedCount}
                canShowInstallGuide={pwaInstall.canShowInstallGuide}
                locale={locale}
                onDownloadBackup={() => void handleExportJson()}
                onOpenInstall={handleOpenInstall}
                onSnooze={storageHealth.snoozeReminder}
              />
            )}
            {calcState.error && (
              <div
                className="notice-warn"
                style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)', margin: 0 }}
              >
                {calcState.error}
              </div>
            )}
            {res?.ephemerisSource === 'moshier' &&
              epheStatus.status !== 'loading' &&
              epheStatus.status !== 'idle' && (
                <div className="notice-warn" style={{ margin: 0 }}>
                  {epheStatus.status === 'error' && birthYear >= 1800 && birthYear <= 2100
                    ? locale === 'ru'
                      ? 'Эфемериды Moshier (офлайн-режим, точность ~1″ — файлы Swiss Ephemeris DE441 загрузятся автоматически при появлении сети).'
                      : 'Moshier ephemeris fallback (offline mode, ~1″ precision — Swiss Ephemeris DE441 files will download automatically when back online).'
                    : t.moshierWarning}
                </div>
              )}
            {res?.chalit.hasDegenerateHouses && (
              <div className="notice-warn" style={{ margin: 0 }}>
                {t.degenerateChalitWarning}
              </div>
            )}
          </div>

          <div className="analytics-grid">
            {!layout.splitAnalytics ? (
              <>
                {/* SINGLE-COLUMN ANALYTICS: Inspector on top + 5-tab panel below */}
                <aside
                  className={`inspector-col ${
                    mobileSection === 'db' ||
                    (selectedGraha !== null &&
                      !(layout.isMobileLandscape && mobileSection === 'charts'))
                      ? 'mobile-hide'
                      : ''
                  }`}
                >
                  {renderInspectorPanel()}
                </aside>

                {res && (
                  <section
                    className={`panel tabs-panel ${
                      mobileSection !== 'table' && mobileSection !== 'dasha' ? 'mobile-hide' : ''
                    }`}
                  >
                    <div className="chart-toolbar" style={{ marginBottom: 8 }}>
                      <div className="chip-group compact-chips">
                        <button
                          type="button"
                          className={`chip ${centerTab === 'table' ? 'active' : ''}`}
                          onClick={() => {
                            setCenterTab('table');
                            setMobileSection('table');
                          }}
                        >
                          {t.tableTab}
                        </button>
                        <button
                          type="button"
                          className={`chip ${centerTab === 'yogas' ? 'active' : ''}`}
                          onClick={() => {
                            setCenterTab('yogas');
                            setMobileSection('table');
                          }}
                        >
                          ✦ {t.yogasTab}
                          {yogaReport ? ` (${yogaReport.all.length})` : ''}
                        </button>
                        <button
                          type="button"
                          className={`chip ${centerTab === 'dasha' ? 'active' : ''}`}
                          onClick={() => {
                            setCenterTab('dasha');
                            setMobileSection('dasha');
                          }}
                        >
                          {t.dashaTab} {t.dashaLevels}
                        </button>
                        <button
                          type="button"
                          className={`chip ${centerTab === 'panchanga' ? 'active' : ''}`}
                          onClick={() => {
                            setCenterTab('panchanga');
                            if (isMobileViewport) setMobileSection('table');
                          }}
                        >
                          {t.panchangaTab}
                        </button>
                        <button
                          type="button"
                          className={`chip ${centerTab === 'notes' ? 'active' : ''}`}
                          onClick={() => {
                            setCenterTab('notes');
                            if (isMobileViewport) setMobileSection('table');
                          }}
                        >
                          {t.notesTab}
                          {!anonymize && notes.trim().length > 0 && (
                            <span className="chip-note-dot" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      {(selectedGraha || pinnedYoga) && (
                        <button
                          type="button"
                          className="btn"
                          style={{ padding: '2px 7px', fontSize: 11.2 }}
                          onClick={() => {
                            setSelectedGraha(null);
                            setPinnedYoga(null);
                          }}
                        >
                          {locale === 'ru' ? 'Сбросить' : 'Clear'}
                        </button>
                      )}
                    </div>

                    {centerTab === 'table' && renderGrahasTableContent()}
                    {centerTab === 'yogas' && renderYogasContent()}
                    {centerTab === 'dasha' && renderDashaContent()}
                    {centerTab === 'panchanga' && renderPanchangaContent()}
                    {centerTab === 'notes' && renderNotesContent()}
                  </section>
                )}
              </>
            ) : layout.mode === 'panorama-3col' ? (
              <>
                {/* PANORAMA 3-COLUMN BOTTOM DOCK: Primary Tabs | Dedicated Vimshottari | Dedicated Inspector */}
                {res && (
                  <div className="analytics-col analytics-col-primary">
                    <section className="panel tabs-panel">
                      <div className="chart-toolbar" style={{ marginBottom: 8 }}>
                        <div className="chip-group compact-chips">
                          <button
                            type="button"
                            className={`chip ${effectivePrimaryTab === 'table' ? 'active' : ''}`}
                            onClick={() => setCenterTab('table')}
                          >
                            {t.tableTab}
                          </button>
                          <button
                            type="button"
                            className={`chip ${effectivePrimaryTab === 'yogas' ? 'active' : ''}`}
                            onClick={() => setCenterTab('yogas')}
                          >
                            ✦ {t.yogasTab}
                            {yogaReport ? ` (${yogaReport.all.length})` : ''}
                          </button>
                          <button
                            type="button"
                            className={`chip ${effectivePrimaryTab === 'panchanga' ? 'active' : ''}`}
                            onClick={() => setCenterTab('panchanga')}
                          >
                            {t.panchangaTab}
                          </button>
                          <button
                            type="button"
                            className={`chip ${effectivePrimaryTab === 'notes' ? 'active' : ''}`}
                            onClick={() => setCenterTab('notes')}
                          >
                            {t.notesTab}
                            {!anonymize && notes.trim().length > 0 && (
                              <span className="chip-note-dot" aria-hidden="true" />
                            )}
                          </button>
                        </div>
                        {(selectedGraha || pinnedYoga) && (
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '2px 7px', fontSize: 11.2 }}
                            onClick={() => {
                              setSelectedGraha(null);
                              setPinnedYoga(null);
                            }}
                          >
                            {locale === 'ru' ? 'Сбросить' : 'Clear'}
                          </button>
                        )}
                      </div>
                      {effectivePrimaryTab === 'table' && renderGrahasTableContent()}
                      {effectivePrimaryTab === 'yogas' && renderYogasContent()}
                      {effectivePrimaryTab === 'panchanga' && renderPanchangaContent()}
                      {effectivePrimaryTab === 'notes' && renderNotesContent()}
                    </section>
                  </div>
                )}

                {res && (
                  <div className="analytics-col analytics-col-dasha">
                    {renderDedicatedDashaPanel()}
                  </div>
                )}

                <aside className="analytics-col analytics-col-inspector inspector-col">
                  {renderInspectorPanel()}
                </aside>
              </>
            ) : layout.mode === 'panorama-4col' ? (
              <>
                {/* PANORAMA 4-COLUMN BOTTOM DOCK: Grahas Table | Vimshottari | Inspector | Panchanga & Notes */}
                {res && (
                  <div className="analytics-col analytics-col-primary">
                    <section className="panel tabs-panel">
                      <div className="panel-title">
                        <span>{t.tableTab}</span>
                        {selectedGraha && (
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '2px 7px', fontSize: 11.2, textTransform: 'none', letterSpacing: 0 }}
                            onClick={() => setSelectedGraha(null)}
                          >
                            {locale === 'ru' ? 'Сбросить' : 'Clear'}
                          </button>
                        )}
                      </div>
                      {renderGrahasTableContent()}
                    </section>
                  </div>
                )}

                {res && (
                  <div className="analytics-col analytics-col-dasha">
                    {renderDedicatedDashaPanel()}
                  </div>
                )}

                <aside className="analytics-col analytics-col-inspector inspector-col">
                  {renderInspectorPanel()}
                </aside>

                {res && (
                  <div className="analytics-col analytics-col-extra">
                    {renderPanchangaNotesPanel()}
                  </div>
                )}
              </>
            ) : (
              <>
                {/* STUDIO 3-COLUMN & WIDE PORTRAIT SPLIT: Col 1 (Table + Panchanga/Notes) | Col 2 (Inspector + Vimshottari) */}
                {res && (
                  <div className="analytics-col analytics-col-primary">
                    <section className="panel tabs-panel">
                      <div className="panel-title">
                        <span>{t.tableTab}</span>
                        {selectedGraha && (
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '2px 7px', fontSize: 11.2, textTransform: 'none', letterSpacing: 0 }}
                            onClick={() => setSelectedGraha(null)}
                          >
                            {locale === 'ru' ? 'Сбросить' : 'Clear'}
                          </button>
                        )}
                      </div>
                      {renderGrahasTableContent()}
                    </section>
                    {renderPanchangaNotesPanel()}
                  </div>
                )}

                <div className="analytics-col analytics-col-secondary">
                  <aside className="inspector-col">{renderInspectorPanel()}</aside>
                  {res && renderDedicatedDashaPanel()}
                </div>
              </>
            )}
          </div>
        </div>
        </div>
      </div>

      {/* MOBILE BOTTOM SHEET FOR SELECTED GRAHA INSPECTOR */}
      {res &&
        selectedGraha &&
        isMobileViewport &&
        !(layout.isMobileLandscape && mobileSection === 'charts') && (
          <div
            className="mobile-sheet-backdrop no-print"
            role="dialog"
            aria-modal="true"
            aria-label={locale === 'ru' ? 'Досье грахи' : 'Graha Dossier'}
            onClick={() => setSelectedGraha(null)}
          >
            <div className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
              <GrahaInspector
                chart={res}
                selectedGraha={selectedGraha}
                focusVarga={activeFourthVarga}
                locale={locale}
                terminology={terminology}
                retroStyle={retroStyle}
                onSelectGraha={setSelectedGraha}
                onClose={() => setSelectedGraha(null)}
                grahaYogas={selectedGrahaYogaChips}
                showChartHighlightHint={!dismissedHints.chartHighlight}
                onDismissChartHighlightHint={handleDismissChartHighlightHint}
              />
            </div>
          </div>
        )}

      {/* MODALS (code-split: loaded on demand, never blocking initial PWA startup) */}
      {res && aiModalOpen && (
        <ChunkErrorBoundary
          modal
          locale={locale}
          onReloadApp={() => void sharedAppUpdater.applyUpdate()}
          onDismiss={() => setAiModalOpen(false)}
        >
          <Suspense fallback={null}>
            <AskAiModal
              open={aiModalOpen}
              onClose={() => setAiModalOpen(false)}
              chart={res}
              yogaReport={yogaReport}
              meta={{
                name: chartName,
                localDateTime: localDateTimeIso,
                locationName,
                utcOffsetMinutes,
              }}
              nowJdUt={nowJd}
              anonymize={anonymize}
              onToggleAnonymize={() => setAnonymize((a) => !a)}
              locale={locale}
              terminology={terminology}
              onToast={(msg) => showToast(msg)}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {settingsModalOpen && (
        <ChunkErrorBoundary
          modal
          locale={locale}
          onReloadApp={() => void sharedAppUpdater.applyUpdate()}
          onDismiss={() => setSettingsModalOpen(false)}
        >
          <Suspense fallback={null}>
            <CalcSettingsModal
              open={settingsModalOpen}
              onClose={() => setSettingsModalOpen(false)}
              config={calcConfig}
              onChangeConfig={setCalcConfig}
              calendar={calendar}
              onChangeCalendar={setCalendar}
              chartStyle={chartStyle}
              onChangeChartStyle={setChartStyle}
              retroStyle={retroStyle}
              onChangeRetroStyle={setRetroStyle}
              layers={layers}
              onToggleLayer={toggleLayer}
              theme={theme}
              onChangeTheme={setTheme}
              locale={locale}
              onChangeLocale={setLocale}
              terminology={terminology}
              onChangeTerminology={setTerminology}
              termHints={termHints}
              onChangeTermHints={setTermHints}
              desktopLayout={desktopLayout}
              canToggleDesktopLayout={layout.canToggleDesktopLayout}
              onChangeDesktopLayout={setDesktopLayout}
              storageSection={
                storageHealth.status ? (
                  <StorageStatusCard
                    variant="full"
                    status={storageHealth.status}
                    standalone={pwaInstall.standalone}
                    canNativeInstall={pwaInstall.canNativeInstall}
                    canShowInstallGuide={pwaInstall.canShowInstallGuide}
                    totalChartsCount={savedCharts.length}
                    ownChartsCount={storageHealth.ownCount}
                    unbackedCount={storageHealth.unbackedCount}
                    lastBackupAt={storageHealth.lastBackupAt}
                    locale={locale}
                    onRequestProtection={() => void handleRequestStorageProtection()}
                    onOpenInstall={() => {
                      setSettingsModalOpen(false);
                      handleOpenInstall();
                    }}
                    onExportBackup={() => void handleExportJson()}
                    onImportBackup={() => jsonInputRef.current?.click()}
                  />
                ) : undefined
              }
              appVersionSection={
                <AppVersionCard
                  locale={locale}
                  snapshot={updateSnapshot}
                  hasUnsavedEdits={hasUnsavedEdits}
                  knowledgeTermsCount={KNOWLEDGE_COUNTS.entries}
                  treatisesCount={KNOWLEDGE_COUNTS.treatises}
                  famousChartsCount={FAMOUS_CHARTS_COUNT}
                  onCheckUpdates={handleCheckForUpdates}
                  onApplyUpdate={() => void sharedAppUpdater.applyUpdate()}
                  onSaveAndUpdate={handleSaveAndApplyUpdate}
                  onForceRefreshCache={async () => {
                    const ok = await sharedAppUpdater.forceRefreshAppShell();
                    if (!ok && typeof navigator !== 'undefined' && navigator.onLine === false) {
                      showToast(
                        locale === 'ru'
                          ? 'Нет сети — сброс кэша оболочки отключён, чтобы сохранить офлайн-доступ'
                          : 'Offline — shell cache refresh is disabled to protect offline access',
                      );
                    }
                  }}
                />
              }
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      {pediaOpen && (
        <ChunkErrorBoundary
          modal
          locale={locale}
          onReloadApp={() => void sharedAppUpdater.applyUpdate()}
          onDismiss={() => setPediaOpen(false)}
        >
          <Suspense fallback={null}>
            <JyotishpediaModal
              open={pediaOpen}
              initialTermId={pediaTermId}
              onClose={() => setPediaOpen(false)}
              locale={locale}
              terminology={terminology}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}

      <PwaInstallModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        platform={pwaInstall.platform}
        macSafari={pwaInstall.macSafari}
        canNativeInstall={pwaInstall.canNativeInstall}
        ownChartsCount={storageHealth.ownCount}
        locale={locale}
        onNativeInstall={() => void pwaInstall.promptNativeInstall()}
        onExportBackup={() => void handleExportJson()}
      />

      <PwaUpdateBanner
        locale={locale}
        snapshot={updateSnapshot}
        hasUnsavedEdits={hasUnsavedEdits}
        onApplyUpdate={() => void sharedAppUpdater.applyUpdate()}
        onSaveAndUpdate={handleSaveAndApplyUpdate}
      />

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="mobile-nav no-print" aria-label="Mobile navigation">
        <button
          type="button"
          className={`mobile-nav-btn ${mobileSection === 'charts' ? 'active' : ''}`}
          onClick={() => switchMobileSection('charts')}
        >
          <Layers size={18} />
          <span>{t.chartsTab}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobileSection === 'table' ? 'active' : ''}`}
          onClick={() => switchMobileSection('table', 'table')}
        >
          <Table2 size={18} />
          <span>{locale === 'ru' ? 'Грахи' : 'Grahas'}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobileSection === 'dasha' ? 'active' : ''}`}
          onClick={() => switchMobileSection('dasha', 'dasha')}
        >
          <Timer size={18} />
          <span>{t.dashaTab}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${mobileSection === 'db' ? 'active' : ''} ${
            storageHealth.showReminder || storageError ? 'has-dot' : ''
          }`}
          onClick={() => switchMobileSection('db')}
        >
          <Database size={18} />
          <span>{t.inputAndDb}</span>
        </button>
      </nav>

      {/* QUIET BACKGROUND DE441 EPHEMERIS UPGRADE PILL (cold first launch only) */}
      {res && epheSyncBanner !== 'hidden' && (
        <div
          className={`ephe-sync-pill no-print tabular ${epheSyncBanner === 'done' ? 'is-done' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span className="ephe-sync-glyph" aria-hidden="true">
            {epheSyncBanner === 'done' ? '✓' : '✦'}
          </span>
          <span>
            {epheSyncBanner === 'done'
              ? locale === 'ru'
                ? 'Эфемериды DE441 готовы'
                : 'DE441 ephemeris ready'
              : locale === 'ru'
                ? `Уточнение DE441 · ${Math.round((epheStatus.fraction ?? 0) * 100)}%`
                : `Refining DE441 · ${Math.round((epheStatus.fraction ?? 0) * 100)}%`}
          </span>
        </div>
      )}

      {/* TOAST WITH OPTIONAL UNDO */}
      {toast && (
        <div className="toast no-print" role="status">
          <span>{toast.message}</span>
          {toast.undoLabel && toast.onUndo && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                const fn = toast.onUndo;
                setToast(null);
                fn?.();
              }}
            >
              {toast.undoLabel}
            </button>
          )}
        </div>
      )}
    </div>
    </TermContextProvider>
  );
}
