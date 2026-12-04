import { useEffect, useMemo, useRef, useState } from 'react';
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
  type SavedChartRecord,
} from '@jyotish/core';
import { formatOffsetSeconds, type CityRecord, type TimezoneResolution } from '@jyotish/geo';
import {
  Database,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Layers,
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
  Sparkles,
  Sun,
  Table2,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import { sharedComputeService } from './services/computeService.ts';
import { chartRepository, createChartId } from './services/chartDb.ts';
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
  formatDignity,
  formatGrahaName,
  formatRashiName,
  type Locale,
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
import { DashaTree } from './components/DashaTree.tsx';
import { GrahaInspector } from './components/GrahaInspector.tsx';
import { AskAiModal, safeCopyText } from './components/AskAiModal.tsx';
import { CalcSettingsModal } from './components/CalcSettingsModal.tsx';
import { PrintSheet } from './components/PrintSheet.tsx';
import { InfoPopover } from './components/InfoPopover.tsx';
import { SensitivityPopover } from './components/SensitivityPopover.tsx';

type Theme = 'paper' | 'graphite';
type CenterTab = 'table' | 'dasha' | 'panchanga' | 'notes';
type MobileSection = 'charts' | 'table' | 'dasha' | 'db';
type ChartLayoutMode = '2' | '2x2';
type DrawerTab = 'input' | 'db' | null;
type ChartSlotsTuple = [ChartViewId, ChartViewId, ChartViewId, ChartViewId];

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

function loadSavedChartLayout(): ChartLayoutMode {
  try {
    const raw = window.localStorage.getItem('jyotish_chart_layout');
    if (raw === '2' || raw === '2x2') return raw;
  } catch {
    // ignore storage errors
  }
  return '2x2';
}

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
  a.click();
  URL.revokeObjectURL(url);
}

export function App() {
  // Server-Ready entitlement seam (open local tier today → remote PRO tier tomorrow)
  const entitlements = useMemo(() => new LocalOpenEntitlementProvider(), []);
  void entitlements;

  // UI preferences
  const [theme, setTheme] = useState<Theme>('paper');
  const [locale, setLocale] = useState<Locale>('ru');
  const [terminology, setTerminology] = useState<TerminologyStyle>('localized');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('north');
  const [chartLayout, setChartLayout] = useState<ChartLayoutMode>(() =>
    typeof window !== 'undefined' ? loadSavedChartLayout() : '2x2',
  );
  const [chartSlots, setChartSlots] = useState<ChartSlotsTuple>(() =>
    typeof window !== 'undefined' ? loadSavedChartSlots() : DEFAULT_CHART_SLOTS,
  );
  const [mobileSlotIdx, setMobileSlotIdx] = useState<0 | 1 | 2 | 3>(0);
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>(null);
  const [drawerPinned, setDrawerPinned] = useState(false);
  const [layers, setLayers] = useState<ChartLayers>({
    degrees: true,
    statuses: true,
    upagrahas: false,
    chalitShift: true,
    moonHouses: false,
  });
  const [isNarrowScreen, setIsNarrowScreen] = useState(
    () => typeof window !== 'undefined' && window.innerWidth < 430,
  );
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 820,
  );
  const [compactOverride, setCompactOverride] = useState<boolean | null>(null);
  const [anonymize, setAnonymize] = useState(false);
  const [centerTab, setCenterTab] = useState<CenterTab>('table');
  const [mobileSection, setMobileSection] = useState<MobileSection>('charts');
  const [selectedGraha, setSelectedGraha] = useState<CelestialBody | null>(null);
  const [showChalitCusps, setShowChalitCusps] = useState(false);
  const [timeCorridorMin, setTimeCorridorMin] = useState(5);

  // Modals & menus
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Toast with optional Undo
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Saved charts database state
  const [savedCharts, setSavedCharts] = useState<SavedChartRecord[]>([]);
  const [dbFilter, setDbFilter] = useState('');

  // Active editable chart form state
  const [activeId, setActiveId] = useState<string>('demo-moscow-1986');
  const [chartName, setChartName] = useState('Пример · Москва (1986)');
  const [birthDate, setBirthDate] = useState('1986-07-14');
  const [birthTime, setBirthTime] = useState('14:25:00');
  const [calendar, setCalendar] = useState<CalendarSystem>('auto');
  const [locationName, setLocationName] = useState('Москва, RU');
  const [countryCode, setCountryCode] = useState<string | undefined>('RU');
  const [regionCode, setRegionCode] = useState<string | undefined>('RU-MOW');
  const [elevationMeters, setElevationMeters] = useState<number | undefined>(156);
  const [latitude, setLatitude] = useState(55.7522);
  const [longitude, setLongitude] = useState(37.6156);
  const [ianaTimezone, setIanaTimezone] = useState('Europe/Moscow');
  const [utcOffsetMinutes, setUtcOffsetMinutes] = useState(240);
  const [offsetText, setOffsetText] = useState('+04:00');
  const [isManualOffset, setIsManualOffset] = useState(false);
  const [tzResolution, setTzResolution] = useState<TimezoneResolution | null>(null);
  const [calcConfig, setCalcConfig] = useState<CalculationConfig>(() => ({ ...PRESET_CLASSIC_RU }));
  const [tagsInput, setTagsInput] = useState('пример, СССР');
  const [notes, setNotes] = useState('');

  // City search dropdown
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CityRecord[]>([]);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [cityActiveIdx, setCityActiveIdx] = useState(0);
  const [citiesIndexing, setCitiesIndexing] = useState(true);
  const [osmSearching, setOsmSearching] = useState(false);

  // Calculation state + sequence guard against stale worker replies
  const [calcState, setCalcState] = useState<{
    loading: boolean;
    error?: string;
    version?: string;
    computeMs?: number;
    result?: FullChartResult;
  }>({ loading: true });
  const calcSeqRef = useRef(0);

  const jhdInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const t = UI_TEXT[locale];
  const compactCharts = compactOverride ?? isNarrowScreen;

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

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    const onResize = () => {
      setIsNarrowScreen(window.innerWidth < 430);
      setIsMobileViewport(window.innerWidth <= 820);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!activeDrawer || drawerPinned) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, drawerPinned]);

  useEffect(() => {
    try {
      window.localStorage.setItem('jyotish_chart_layout', chartLayout);
    } catch {
      // ignore
    }
  }, [chartLayout]);

  useEffect(() => {
    try {
      window.localStorage.setItem('jyotish_chart_slots', JSON.stringify(chartSlots));
    } catch {
      // ignore
    }
  }, [chartSlots]);

  const setChartSlot = (idx: 0 | 1 | 2 | 3, view: ChartViewId) => {
    setChartSlots((prev) => {
      const next: ChartSlotsTuple = [...prev] as ChartSlotsTuple;
      next[idx] = view;
      return next;
    });
  };

  useEffect(() => {
    setOffsetText(formatOffsetHm(utcOffsetMinutes));
  }, [utcOffsetMinutes]);

  // Seed IndexedDB + start background GeoNames worker indexing + check URL hash share
  useEffect(() => {
    ensureOfflineCitiesIndexed()
      .then(() => setCitiesIndexing(false))
      .catch(() => setCitiesIndexing(false));

    chartRepository.list().then((list) => {
      setSavedCharts(list);
      const shared = decodeChartFromHash(window.location.hash);
      if (shared) {
        const { date, time } = splitIsoLocal(shared.dt);
        setActiveId(createChartId());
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
        setCalcConfig({ ...(PRESET_MAP[shared.p] ?? PRESET_CLASSIC_RU) });
        setTagsInput('');
        setNotes('');
        return;
      }
      const first = list[0];
      if (first) {
        loadChartIntoEditor(first);
      }
    });
  }, []);

  const loadChartIntoEditor = (rec: SavedChartRecord) => {
    const { date, time } = splitIsoLocal(rec.localDateTime);
    setActiveId(rec.id);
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
    setCalcConfig({ ...(PRESET_MAP[rec.presetId] ?? PRESET_CLASSIC_RU) });
    setTagsInput(rec.tags.join(', '));
    setNotes(rec.notes);
    setSelectedGraha(null);
  };

  const localDateTimeIso = `${birthDate}T${birthTime.length === 5 ? `${birthTime}:00` : birthTime}`;

  // Unified debounced TZ resolution + WASM calculation (eliminates double compute + drops stale responses)
  useEffect(() => {
    if (!birthDate || !birthTime) return;
    const seq = ++calcSeqRef.current;

    const timer = window.setTimeout(async () => {
      try {
        let effectiveOffset = utcOffsetMinutes;

        if (ianaTimezone && ianaTimezone !== 'UTC') {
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
        setCalcState((prev) => {
          const { error: _drop, ...rest } = prev;
          return { ...rest, loading: true };
        });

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
      } catch (err) {
        if (seq !== calcSeqRef.current) return;
        setCalcState({
          loading: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }, 120);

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
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [cityQuery, cityDropdownOpen]);

  const handleSelectCity = (city: CityRecord) => {
    const display = city.nameRu
      ? `${city.nameRu}, ${city.country}`
      : `${city.nameEn}, ${city.country}`;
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
    setLatitude(nextLat);
    setLongitude(nextLon);
    setRegionCode(undefined);
    if (!isManualOffset && Number.isFinite(nextLat) && Number.isFinite(nextLon)) {
      const tz = lookupTimezoneByCoords(nextLat, nextLon);
      if (tz && tz !== 'UTC') {
        setIanaTimezone(tz);
      }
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

  const handleSaveChart = async () => {
    const saved = await chartRepository.save(buildCurrentRecord());
    const list = await chartRepository.list();
    setSavedCharts(list);
    showToast(
      locale === 'ru'
        ? `Карта «${saved.name}» сохранена локально`
        : `Saved "${saved.name}" locally`,
    );
  };

  const handleNewChart = () => {
    setActiveId(createChartId());
    setChartName(t.newChart);
    setBirthDate(getLocalTodayDateStr());
    setBirthTime(getLocalNowTimeStr());
    setCalendar('auto');
    setTagsInput('');
    setNotes('');
    setIsManualOffset(false);
    setSelectedGraha(null);
  };

  const handleDeleteChart = async (rec: SavedChartRecord) => {
    await chartRepository.softDelete(rec.id);
    const list = await chartRepository.list();
    setSavedCharts(list);
    if (rec.id === activeId && list[0]) {
      loadChartIntoEditor(list[0]);
    }
    showToast(`${t.deletedToast}: «${rec.name}»`, {
      undoLabel: t.undo,
      ms: 5200,
      onUndo: () => {
        void (async () => {
          await chartRepository.restore(rec);
          const refreshed = await chartRepository.list();
          setSavedCharts(refreshed);
          loadChartIntoEditor(rec);
          showToast(t.restoredToast);
        })();
      },
    });
  };

  const handleImportJhd = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseJhdFile(text, file.name);
      const detectedTz = lookupTimezoneByCoords(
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
    const safeName = (anonymize ? 'native' : chartName).replace(/[^a-zA-Zа-яА-Я0-9_-]+/g, '_');
    downloadTextFile(`${safeName}.jhd`, jhd);
  };

  const handleExportJson = async () => {
    const json = await chartRepository.exportJson();
    downloadTextFile(`jyotish-backup-${getLocalTodayDateStr()}.json`, json, 'application/json');
  };

  const handleImportJson = async (file: File) => {
    try {
      const count = await chartRepository.importJson(await file.text());
      const list = await chartRepository.list();
      setSavedCharts(list);
      showToast(locale === 'ru' ? `Импортировано карт: ${count}` : `Imported ${count} charts`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JSON import error');
    }
  };

  const handleShareLink = async () => {
    const hash = encodeChartToHash(buildCurrentRecord(), anonymize);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    const ok = await safeCopyText(url);
    showToast(ok ? t.copiedLinkToast : t.clipboardErrorToast);
  };

  const switchMobileSection = (sec: MobileSection, tab?: CenterTab) => {
    setMobileSection(sec);
    if (tab) setCenterTab(tab);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const res = calcState.result;
  const nowJd = useMemo(() => nowAsJdUt(), []);
  const displayChartTitle = anonymize ? t.nativeAnon : chartName;
  const displayPlace = anonymize ? '' : locationName;
  const birthYear = parseInt(birthDate.slice(0, 4), 10) || 2000;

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

  const renderLayersPopover = (align: 'left' | 'right' = 'left') => (
    <InfoPopover
      title={locale === 'ru' ? 'Слои поверх карты' : 'Chart Overlays'}
      ariaLabel={t.layersBtn}
      align={align}
      width={300}
      triggerClassName="btn layer-chip-btn"
      trigger={
        <>
          <Layers size={12.5} />
          <span>{t.layersBtn}</span>
          {layers.moonHouses && <span style={{ color: 'var(--moon-layer)' }}>☾</span>}
        </>
      }
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 8 }}>
        {(
          [
            ['degrees', t.layerDegrees],
            ['statuses', t.layerStatuses],
            ['upagrahas', t.layerUpagrahas],
            ['chalitShift', t.layerChalit],
            ['moonHouses', t.layerMoonHouses],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`btn layer-chip-btn ${layers[key] ? 'btn-active' : ''}`}
            onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
          >
            {label}
          </button>
        ))}
        <button
          type="button"
          className={`btn layer-chip-btn ${compactCharts ? 'btn-active' : ''}`}
          onClick={() => setCompactOverride(!compactCharts)}
        >
          {t.compactLabel}
        </button>
      </div>
      <p style={{ fontSize: 11.3, color: 'var(--muted)', marginBottom: 5 }}>
        <strong>{t.layerMoonHouses}:</strong> {TERM_EXPLANATIONS[locale].moonOverlay}
      </p>
      <p style={{ fontSize: 11.3, color: 'var(--muted)', marginBottom: 5 }}>
        <strong>{t.layerChalit}:</strong> {TERM_EXPLANATIONS[locale].chalitShift}
      </p>
      <p style={{ fontSize: 11, color: 'var(--muted)' }}>{t.stelliumCompressedHint}</p>
    </InfoPopover>
  );

  return (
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
        accept=".json"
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
            <div className="brand-title">{t.appTitle}</div>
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
                  <select
                    className="select"
                    style={{ width: 'auto', padding: '4px 7px', fontSize: 12 }}
                    value={terminology}
                    onChange={(e) => setTerminology(e.target.value as TerminologyStyle)}
                  >
                    <option value="localized">{locale === 'ru' ? 'Привычные' : 'English'}</option>
                    <option value="sanskrit">{locale === 'ru' ? 'Санскрит' : 'Sanskrit'}</option>
                    <option value="dual">{locale === 'ru' ? 'Оба' : 'Dual'}</option>
                  </select>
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
                          ? 'Графит'
                          : 'Graphite'
                        : locale === 'ru'
                          ? 'Бумага'
                          : 'Paper'}
                    </span>
                  </button>
                </div>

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

                <button
                  type="button"
                  className="btn"
                  style={{ width: '100%', justifyContent: 'flex-start' }}
                  disabled={!res}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    window.print();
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

      {/* DEDICATED PRINT-ONLY A4 SUMMARY */}
      {res && (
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
          layers={layers}
          locale={locale}
          terminology={terminology}
          nowJdUt={nowJd}
          sunriseStr={sunriseStr}
          sunsetStr={sunsetStr}
        />
      )}

      {/* MAIN WIDESCREEN WORKSPACE */}
      <div
        className={`workspace no-print ${chartLayout === '2x2' ? 'layout-2x2' : 'layout-2'} ${
          activeDrawer && drawerPinned ? 'drawer-pinned' : ''
        }`}
        onClick={() => {
          if (mobileMenuOpen) setMobileMenuOpen(false);
        }}
      >
        {/* DESKTOP 56px LABELED ACTIVITY RAIL */}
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
            <PenLine size={17} />
            <span>{t.railInput}</span>
          </button>

          <button
            type="button"
            className={`rail-btn ${activeDrawer === 'db' ? 'active' : ''}`}
            onClick={() => setActiveDrawer((d) => (d === 'db' ? null : 'db'))}
            aria-label={t.chartsDb}
            aria-pressed={activeDrawer === 'db'}
          >
            <Database size={17} />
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
            <Plus size={17} />
            <span>{t.railNew}</span>
          </button>

          <div className="rail-spacer" />

          <button
            type="button"
            className={`rail-btn ${calcConfig.presetId === 'custom' ? 'has-dot' : ''}`}
            onClick={() => setSettingsModalOpen(true)}
            aria-label={t.calcSettingsTitle}
          >
            <SlidersHorizontal size={17} />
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
        {activeDrawer && !drawerPinned && (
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
              ? drawerPinned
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

            <div className="row-2">
              <div className="field">
                <label>{locale === 'ru' ? 'Дата' : 'Date'}</label>
                <input
                  className="input tabular"
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label>{locale === 'ru' ? 'Время' : 'Time'}</label>
                <input
                  className="input tabular"
                  type="time"
                  step={1}
                  value={birthTime}
                  onChange={(e) => setBirthTime(e.target.value)}
                />
              </div>
            </div>

            {birthYear < 1925 && (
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
                onBlur={() => window.setTimeout(() => setCityDropdownOpen(false), 180)}
              />
              {cityDropdownOpen && (
                <div className="city-results">
                  {citiesIndexing && cityResults.length === 0 && (
                    <div className="city-option" style={{ color: 'var(--muted)', cursor: 'default' }}>
                      <span>{t.indexingCities}</span>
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
                  type={anonymize ? 'text' : 'number'}
                  step="0.0001"
                  disabled={anonymize}
                  value={anonymize ? '••.••••' : latitude}
                  onChange={(e) => handleManualCoordsChange(parseFloat(e.target.value) || 0, longitude)}
                />
              </div>
              <div className="field">
                <label>{locale === 'ru' ? 'Долгота (E+)' : 'Longitude'}</label>
                <input
                  className="input tabular"
                  type={anonymize ? 'text' : 'number'}
                  step="0.0001"
                  disabled={anonymize}
                  value={anonymize ? '••.••••' : longitude}
                  onChange={(e) => handleManualCoordsChange(latitude, parseFloat(e.target.value) || 0)}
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
              <div style={{ display: 'flex', gap: 5 }}>
                <input
                  className="input tabular"
                  type="text"
                  value={offsetText}
                  placeholder="+03:00"
                  aria-label="UTC offset ±HH:MM"
                  onChange={(e) => {
                    const val = e.target.value;
                    setOffsetText(val);
                    const parsed = parseOffsetHm(val);
                    if (parsed !== null) {
                      setIsManualOffset(true);
                      setUtcOffsetMinutes(parsed);
                    }
                  }}
                  onBlur={() => setOffsetText(formatOffsetHm(utcOffsetMinutes))}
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
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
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
                          className={`btn ${isCurrent ? 'btn-active' : ''}`}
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

          {/* SAVED CHARTS LIST (separate drawer on desktop; below form on mobile) */}
          {(isMobileViewport || activeDrawer === 'db') && (
            <div className="panel drawer-panel drawer-db-panel">
              <div className="panel-title">
                <span>
                  {t.chartsDb} ({savedCharts.length})
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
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
                  ↓ JSON
                </button>
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '3px 7px', fontSize: 11.2 }}
                  onClick={() => jsonInputRef.current?.click()}
                  title={t.importJson}
                >
                  ↑ JSON
                </button>
              </div>

              <input
                className="input"
                style={{ marginBottom: 8, padding: '5px 8px', fontSize: 12.5 }}
                placeholder={
                  locale === 'ru' ? 'Поиск по имени, городу, тегам...' : 'Search name, city, tags...'
                }
                value={dbFilter}
                onChange={(e) => setDbFilter(e.target.value)}
              />

              <div className="saved-list">
                {filteredSaved.map((c) => (
                  <div
                    key={c.id}
                    className={`saved-item ${c.id === activeId ? 'active' : ''}`}
                    onClick={() => {
                      loadChartIntoEditor(c);
                      switchMobileSection('charts');
                      if (!drawerPinned) setActiveDrawer(null);
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="saved-item-name">{anonymize ? t.native : c.name}</div>
                      <div className="saved-item-sub tabular">
                        {c.localDateTime.replace('T', ' ').slice(0, 16)}
                        {!anonymize && c.locationName ? ` · ${c.locationName}` : ` · ${formatOffsetStr(c.utcOffsetMinutes)}`}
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
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* CENTER PURE CHARTS STAGE (0px vertical header chrome on desktop!) */}
        <section className={`charts-stage ${mobileSection !== 'charts' ? 'mobile-hide' : ''}`}>
          {/* Mobile-only chart header & quick style/layers bar */}
          <div className="panel mobile-only-block" style={{ marginBottom: 8 }}>
            <div className="chart-toolbar" style={{ marginBottom: 6 }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                <strong style={{ fontSize: 14.5 }}>{displayChartTitle}</strong>
                <span className="tabular chart-meta-inline">
                  {birthDate} {birthTime} ({formatOffsetStr(utcOffsetMinutes)})
                  {displayPlace ? ` · ${displayPlace}` : ''}
                </span>
              </div>
              {renderSensitivityBadge()}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {renderLayersPopover('left')}
                <button
                  type="button"
                  className={`btn layer-chip-btn ${layers.moonHouses ? 'btn-active' : ''}`}
                  onClick={() => setLayers((prev) => ({ ...prev, moonHouses: !prev.moonHouses }))}
                >
                  {t.layerMoonHouses}
                </button>
              </div>
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${chartStyle === 'north' ? 'active' : ''}`}
                  onClick={() => setChartStyle('north')}
                >
                  {t.northStyle}
                </button>
                <button
                  type="button"
                  className={`chip ${chartStyle === 'south' ? 'active' : ''}`}
                  onClick={() => setChartStyle('south')}
                >
                  {t.southStyle}
                </button>
              </div>
            </div>
          </div>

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

                <div className={`charts-pair ${chartLayout === '2x2' ? 'grid-2x2' : 'grid-2'}`}>
                  {(isMobileViewport
                    ? [mobileSlotIdx]
                    : chartLayout === '2x2'
                      ? ([0, 1, 2, 3] as const)
                      : ([0, 1] as const)
                  ).map((slotIdx) => {
                    const viewId = chartSlots[slotIdx];
                    return (
                      <div key={slotIdx} className="chart-card">
                        <div className="chart-card-head">
                          <select
                            className="select chart-slot-select"
                            value={viewId}
                            onChange={(e) => setChartSlot(slotIdx, e.target.value as ChartViewId)}
                            aria-label={`Chart slot ${slotIdx + 1}`}
                          >
                            {renderChartOptions()}
                          </select>
                          <span className="tabular chart-slot-ref">
                            {formatSlotRefCaption(res, viewId)}
                          </span>
                        </div>
                        <div className="chart-svg-wrap">
                          <VedicChartSvg
                            chart={res}
                            varga={viewId}
                            style={chartStyle}
                            layers={layers}
                            locale={locale}
                            terminology={terminology}
                            selectedGraha={selectedGraha}
                            onSelectGraha={setSelectedGraha}
                            compact={compactCharts}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </section>

        {/* RIGHT ANALYTICS PANE (Independently scrollable beside fixed 2x2 charts!) */}
        <div className="right-pane">
          {/* COMPACT DESKTOP CONTEXT & ACTIONS HEADER */}
          <section className="panel context-card desktop-only">
            <div className="context-top-row">
              <button
                type="button"
                className="context-title-btn"
                onClick={() => setActiveDrawer('input')}
                title={locale === 'ru' ? 'Редактировать данные рождения' : 'Edit birth data'}
              >
                <strong className="context-title">{displayChartTitle}</strong>
                <PenLine size={12.5} className="context-edit-ico" />
              </button>

              <div className="context-actions">
                <button
                  type="button"
                  className="btn btn-primary context-ai-btn"
                  onClick={() => setAiModalOpen(true)}
                  disabled={!res}
                  title={t.askAi}
                >
                  <Sparkles size={13} />
                  <span>{locale === 'ru' ? 'ИИ' : 'AI'}</span>
                </button>
                <button
                  type="button"
                  className={`btn btn-icon context-icon-btn ${anonymize ? 'btn-active' : ''}`}
                  onClick={() => setAnonymize((a) => !a)}
                  title={t.anonymize}
                  aria-label={t.anonymize}
                >
                  {anonymize ? <EyeOff size={13.5} /> : <Eye size={13.5} />}
                </button>
                <button
                  type="button"
                  className="btn btn-icon context-icon-btn"
                  onClick={() => void handleShareLink()}
                  title={t.shareLink}
                  aria-label={t.shareLink}
                >
                  <Link2 size={13.5} />
                </button>
                <button
                  type="button"
                  className="btn btn-icon context-icon-btn"
                  onClick={() => window.print()}
                  disabled={!res}
                  title={t.printA4}
                  aria-label={t.printA4}
                >
                  <Printer size={13.5} />
                </button>
              </div>
            </div>

            <div className="context-meta-row tabular">
              <span className="chart-meta-inline">
                {birthDate} {birthTime} ({formatOffsetStr(utcOffsetMinutes)})
                {displayPlace ? ` · ${displayPlace}` : ''}
              </span>
            </div>

            <div className="context-controls-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {renderSensitivityBadge()}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                {renderLayersPopover('right')}
                <button
                  type="button"
                  className={`btn layer-chip-btn ${layers.moonHouses ? 'btn-active' : ''}`}
                  onClick={() => setLayers((prev) => ({ ...prev, moonHouses: !prev.moonHouses }))}
                  title={TERM_EXPLANATIONS[locale].moonOverlay}
                  aria-label={t.layerMoonHouses}
                >
                  ☾
                </button>
                <div className="chip-group compact-chips" role="group" aria-label="Chart grid layout">
                  <button
                    type="button"
                    className={`chip ${chartLayout === '2' ? 'active' : ''}`}
                    onClick={() => setChartLayout('2')}
                  >
                    {t.layout2}
                  </button>
                  <button
                    type="button"
                    className={`chip ${chartLayout === '2x2' ? 'active' : ''}`}
                    onClick={() => setChartLayout('2x2')}
                  >
                    {t.layout2x2}
                  </button>
                </div>
              </div>
            </div>

            {calcState.error && (
              <div
                className="notice-warn"
                style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)', marginBottom: 0 }}
              >
                {calcState.error}
              </div>
            )}
            {res?.ephemerisSource === 'moshier' && (
              <div className="notice-warn" style={{ marginBottom: 0 }}>
                {t.moshierWarning}
              </div>
            )}
            {res?.chalit.hasDegenerateHouses && (
              <div className="notice-warn" style={{ marginBottom: 0 }}>
                {t.degenerateChalitWarning}
              </div>
            )}
          </section>

          {/* GRAHA INSPECTOR */}
          <aside
            className={`inspector-col ${
              mobileSection === 'db' || selectedGraha !== null ? 'mobile-hide' : ''
            }`}
          >
            <div className="panel inspector-panel">
              {res ? (
                <GrahaInspector
                  chart={res}
                  selectedGraha={selectedGraha}
                  focusVarga={activeFourthVarga}
                  locale={locale}
                  terminology={terminology}
                  onClose={() => setSelectedGraha(null)}
                />
              ) : (
                <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                  {locale === 'ru' ? 'Загрузка эфемерид...' : 'Loading ephemeris...'}
                </p>
              )}
            </div>
          </aside>

          {/* TABBED DETAILS: GRAHAS / VIMSHOTTARI / PANCHANGA / NOTES */}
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
                    onClick={() => setCenterTab('panchanga')}
                  >
                    {t.panchangaTab}
                  </button>
                  <button
                    type="button"
                    className={`chip ${centerTab === 'notes' ? 'active' : ''}`}
                    onClick={() => setCenterTab('notes')}
                  >
                    {t.notesTab}
                  </button>
                </div>
                {selectedGraha && (
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '2px 7px', fontSize: 11.2 }}
                    onClick={() => setSelectedGraha(null)}
                  >
                    {locale === 'ru' ? 'Сбросить' : 'Clear'}
                  </button>
                )}
              </div>

              {centerTab === 'table' && (
                <>
                  <div className="table-wrap tabular">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>{locale === 'ru' ? 'Граха' : 'Graha'}</th>
                          <th>D-1</th>
                          <th>{locale === 'ru' ? 'Градусы' : 'Deg'}</th>
                          <th>{locale === 'ru' ? 'Дом' : 'H'}</th>
                          <th>{locale === 'ru' ? 'Чалит' : 'Ch'}</th>
                          <th>D-9</th>
                          <th>D-10</th>
                          <th>{t.nakshatra}</th>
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
                              onClick={() =>
                                setSelectedGraha(selectedGraha === body ? null : body)
                              }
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
                                  <span style={{ color: 'var(--warn-ink)', fontWeight: 700 }}>
                                    *
                                  </span>
                                )}
                              </td>
                              <td>
                                {formatRashiName(
                                  res.vargas.D9.grahas[body].signIndex,
                                  locale,
                                  terminology,
                                )}
                              </td>
                              <td>
                                {formatRashiName(
                                  res.vargas.D10.grahas[body].signIndex,
                                  locale,
                                  terminology,
                                )}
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
                                    {formatDignity(g.dignity, locale)}
                                  </span>
                                )}
                                {g.isVargottama && <span className="badge benefic">▫</span>}
                                {g.isRetrograde && body !== 'Rahu' && body !== 'Ketu' && (
                                  <span className="badge">R</span>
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
                      className="btn"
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
                              <th>{locale === 'ru' ? 'Начало (Сандхи)' : 'Start (Sandhi)'}</th>
                              <th>{locale === 'ru' ? 'Середина (Мадхья)' : 'Midpoint (Madhya)'}</th>
                              <th>{locale === 'ru' ? 'Конец (Сандхи)' : 'End (Sandhi)'}</th>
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
                                    <strong>H{h.house}</strong>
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
              )}

              {centerTab === 'dasha' && (
                <DashaTree
                  vimshottari={res.vimshottari}
                  birthJdUt={res.jdUt}
                  moonLongitude={res.grahas.Moon.longitude}
                  nowJdUt={nowJd}
                  locale={locale}
                  terminology={terminology}
                />
              )}

              {centerTab === 'panchanga' && (
                <div>
                  <div
                    className="tabular"
                    style={{ fontSize: 11.5, color: 'var(--muted)', marginBottom: 8 }}
                  >
                    {t.ayanamsha}: {formatDms(res.ayanamshaDeg)} ({res.config.ayanamsha})
                  </div>
                  <div className="panchanga-grid tabular">
                    <div className="panchanga-cell">
                      <div className="panchanga-k">{t.tithi}</div>
                      <div className="panchanga-v">{res.panchanga.tithi[locale]}</div>
                      <div className="panchanga-sub">
                        {(res.panchanga.tithi.remainingFraction * 100).toFixed(0)}%{' '}
                        {locale === 'ru' ? 'ост.' : 'left'}
                      </div>
                    </div>
                    <div className="panchanga-cell">
                      <div className="panchanga-k" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <span>{t.vara}</span>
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
                      <div className="panchanga-v">{res.panchanga.vara[locale]}</div>
                      <div className="panchanga-sub">
                        {res.panchanga.vara.sanskrit} (
                        {formatGrahaName(res.panchanga.vara.lord, locale, terminology)})
                      </div>
                    </div>
                    <div className="panchanga-cell">
                      <div className="panchanga-k">{t.nakshatra}</div>
                      <div className="panchanga-v">
                        {res.panchanga.nakshatra.info[locale]} ({res.panchanga.nakshatra.pada})
                      </div>
                      <div className="panchanga-sub">
                        {formatGrahaName(res.panchanga.nakshatra.info.lord, locale, terminology)} ·{' '}
                        {(res.panchanga.nakshatra.remainingFraction * 100).toFixed(0)}%
                      </div>
                    </div>
                    <div className="panchanga-cell">
                      <div className="panchanga-k">
                        {t.yoga} / {t.karana}
                      </div>
                      <div className="panchanga-v">{res.panchanga.yoga[locale]}</div>
                      <div className="panchanga-sub">{res.panchanga.karana[locale]}</div>
                    </div>
                    <div className="panchanga-cell">
                      <div className="panchanga-k" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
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
                        {locale === 'ru'
                          ? 'Граха-юддха (планетная война):'
                          : 'Graha Yuddha (Planetary War):'}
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
              )}

              {centerTab === 'notes' && (
                <div>
                  <textarea
                    className="textarea"
                    rows={6}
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
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => void handleSaveChart()}
                    >
                      <Save size={14} /> {t.saveChart}
                    </button>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>

      {/* MOBILE BOTTOM SHEET FOR SELECTED GRAHA INSPECTOR */}
      {res && selectedGraha && (
        <div
          className="mobile-sheet-backdrop no-print"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedGraha(null)}
        >
          <div className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
            <GrahaInspector
              chart={res}
              selectedGraha={selectedGraha}
              focusVarga={activeFourthVarga}
              locale={locale}
              terminology={terminology}
              onClose={() => setSelectedGraha(null)}
            />
          </div>
        </div>
      )}

      {/* MODALS */}
      {res && (
        <AskAiModal
          open={aiModalOpen}
          onClose={() => setAiModalOpen(false)}
          chart={res}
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
          onToast={(msg) => showToast(msg)}
        />
      )}

      <CalcSettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        config={calcConfig}
        onChangeConfig={setCalcConfig}
        calendar={calendar}
        onChangeCalendar={setCalendar}
        chartStyle={chartStyle}
        onChangeChartStyle={setChartStyle}
        theme={theme}
        onChangeTheme={setTheme}
        locale={locale}
        onChangeLocale={setLocale}
        terminology={terminology}
        onChangeTerminology={setTerminology}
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
          className={`mobile-nav-btn ${mobileSection === 'db' ? 'active' : ''}`}
          onClick={() => switchMobileSection('db')}
        >
          <Database size={18} />
          <span>{t.inputAndDb}</span>
        </button>
      </nav>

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
  );
}
