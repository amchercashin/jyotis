import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_GRAHAS,
  PRESET_CLASSIC_RU,
  PRESET_JHORA_SJC,
  SHODASHAVARGAS,
  STORAGE_SCHEMA_VERSION,
  decodeChartFromHash,
  encodeChartToHash,
  formatDms,
  localToUtDateTime,
  parseJhdFile,
  serializeChartForAi,
  serializeToJhd,
  type CalculationConfig,
  type CelestialBody,
  type FullChartResult,
  type SavedChartRecord,
  type VargaId,
} from '@jyotish/core';
import type { CityRecord, TimezoneResolution } from '@jyotish/geo';
import {
  Database,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Layers,
  Link2,
  Moon,
  Printer,
  Save,
  Sparkles,
  Sun,
  Table2,
  Timer,
  Trash2,
} from 'lucide-react';
import { LocalWorkerComputeService } from './services/computeService.ts';
import {
  deleteChartRecord,
  ensureSeedCharts,
  exportAllChartsJson,
  importChartsJson,
  saveChartRecord,
} from './services/chartDb.ts';
import {
  ensureOfflineCitiesIndexed,
  resolveHistoricalTimezone,
  searchOfflineCities,
  searchOnlineOsm,
} from './services/geoService.ts';
import {
  UI_TEXT,
  formatDignity,
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from './i18n/terms.ts';
import {
  VedicChartSvg,
  type ChartLayers,
  type ChartStyle,
} from './components/VedicChartSvg.tsx';
import { DashaTree } from './components/DashaTree.tsx';
import { GrahaInspector } from './components/GrahaInspector.tsx';

type Theme = 'paper' | 'graphite';
type CenterTab = 'table' | 'dasha' | 'notes';
type MobileSection = 'charts' | 'table' | 'dasha' | 'db';

const PRESET_MAP: Record<string, CalculationConfig> = {
  classic_ru: PRESET_CLASSIC_RU,
  jhora_sjc: PRESET_JHORA_SJC,
};

function formatOffsetStr(minutes: number): string {
  const sign = minutes >= 0 ? '+' : '-';
  const abs = Math.abs(minutes);
  const hh = String(Math.floor(abs / 60)).padStart(2, '0');
  const mm = String(abs % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

function jdToLocalTimeStr(jdUt: number | null, offsetMinutes: number): string {
  if (jdUt === null) return '—';
  const localJd = jdUt + offsetMinutes / 1440;
  const frac = (localJd + 0.5) - Math.floor(localJd + 0.5);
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
  const compute = useMemo(() => new LocalWorkerComputeService(), []);

  // UI preferences
  const [theme, setTheme] = useState<Theme>('paper');
  const [locale, setLocale] = useState<Locale>('ru');
  const [terminology, setTerminology] = useState<TerminologyStyle>('localized');
  const [chartStyle, setChartStyle] = useState<ChartStyle>('north');
  const [leftVarga, setLeftVarga] = useState<VargaId>('D1');
  const [rightVarga, setRightVarga] = useState<VargaId>('D9');
  const [layers, setLayers] = useState<ChartLayers>({
    degrees: true,
    statuses: true,
    upagrahas: false,
    chalitShift: true,
  });
  const [anonymize, setAnonymize] = useState(false);
  const [centerTab, setCenterTab] = useState<CenterTab>('table');
  const [mobileSection, setMobileSection] = useState<MobileSection>('charts');
  const [selectedGraha, setSelectedGraha] = useState<CelestialBody | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Saved charts database state
  const [savedCharts, setSavedCharts] = useState<SavedChartRecord[]>([]);
  const [dbFilter, setDbFilter] = useState('');

  // Active editable chart form state
  const [activeId, setActiveId] = useState<string>('demo-moscow-1986');
  const [chartName, setChartName] = useState('Пример · Москва (1986)');
  const [birthDate, setBirthDate] = useState('1986-07-14');
  const [birthTime, setBirthTime] = useState('14:25:00');
  const [locationName, setLocationName] = useState('Москва, RU');
  const [latitude, setLatitude] = useState(55.7522);
  const [longitude, setLongitude] = useState(37.6156);
  const [ianaTimezone, setIanaTimezone] = useState('Europe/Moscow');
  const [utcOffsetMinutes, setUtcOffsetMinutes] = useState(240);
  const [isManualOffset, setIsManualOffset] = useState(false);
  const [tzResolution, setTzResolution] = useState<TimezoneResolution | null>(null);
  const [presetId, setPresetId] = useState<string>('classic_ru');
  const [notes, setNotes] = useState('');

  // City search dropdown
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CityRecord[]>([]);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [osmSearching, setOsmSearching] = useState(false);

  // Calculation state
  const [calcState, setCalcState] = useState<{
    loading: boolean;
    error?: string;
    version?: string;
    computeMs?: number;
    result?: FullChartResult;
  }>({ loading: true });

  const jhdInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const t = UI_TEXT[locale];

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => () => compute.dispose(), [compute]);

  // Seed IndexedDB + start background GeoNames indexing + check URL hash share
  useEffect(() => {
    void ensureOfflineCitiesIndexed().catch(() => {});

    ensureSeedCharts().then((list) => {
      setSavedCharts(list);
      const shared = decodeChartFromHash(window.location.hash);
      if (shared) {
        const { date, time } = splitIsoLocal(shared.dt);
        setActiveId(`shared-${Date.now()}`);
        setChartName(shared.n);
        setBirthDate(date);
        setBirthTime(time);
        setLocationName(shared.loc);
        setLatitude(shared.lat);
        setLongitude(shared.lon);
        setIanaTimezone(shared.ia);
        setUtcOffsetMinutes(shared.tz);
        setIsManualOffset(true);
        setPresetId(shared.p in PRESET_MAP ? shared.p : 'classic_ru');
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
    setLocationName(rec.locationName);
    setLatitude(rec.coordinates.latitude);
    setLongitude(rec.coordinates.longitude);
    setIanaTimezone(rec.ianaTimezone);
    setUtcOffsetMinutes(rec.utcOffsetMinutes);
    setIsManualOffset(rec.isManualOffset);
    setPresetId(rec.presetId in PRESET_MAP ? rec.presetId : 'classic_ru');
    setNotes(rec.notes);
    setSelectedGraha(null);
  };

  // Auto-resolve historical IANA timezone offset when date/time/timezone changes (unless manually overridden)
  const localDateTimeIso = `${birthDate}T${birthTime.length === 5 ? `${birthTime}:00` : birthTime}`;

  useEffect(() => {
    if (isManualOffset || !ianaTimezone || !birthDate || !birthTime) return;
    let active = true;
    resolveHistoricalTimezone(ianaTimezone, localDateTimeIso, longitude)
      .then((res) => {
        if (!active) return;
        setTzResolution(res);
        setUtcOffsetMinutes(res.utcOffsetMinutes);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ianaTimezone, localDateTimeIso, longitude, isManualOffset, birthDate, birthTime]);

  // Run full calculation in Web Worker whenever inputs or preset change
  useEffect(() => {
    if (!birthDate || !birthTime) return;
    let active = true;
    const config = PRESET_MAP[presetId] ?? PRESET_CLASSIC_RU;
    const ut = localToUtDateTime(localDateTimeIso, utcOffsetMinutes, 'auto');

    setCalcState((prev) => ({ ...prev, loading: true }));
    compute
      .calcFullChart(ut, { latitude, longitude }, config)
      .then((res) => {
        if (!active) return;
        setCalcState({
          loading: false,
          version: res.version,
          computeMs: res.computeMs,
          result: res.result,
        });
      })
      .catch((err) => {
        if (!active) return;
        setCalcState({
          loading: false,
          error: err instanceof Error ? err.message : String(err),
        });
      });

    return () => {
      active = false;
    };
  }, [compute, localDateTimeIso, utcOffsetMinutes, latitude, longitude, presetId]);

  // City search effect
  useEffect(() => {
    if (!cityDropdownOpen) return;
    let active = true;
    searchOfflineCities(cityQuery, 10)
      .then((res) => {
        if (active) setCityResults(res);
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
        setLatitude(Number(first.latitude.toFixed(4)));
        setLongitude(Number(first.longitude.toFixed(4)));
        setCityDropdownOpen(false);
        setCityQuery('');
        showToast(
          locale === 'ru'
            ? `Координаты загружены из OSM (${first.name}). Проверьте часовой пояс.`
            : `Coordinates loaded from OSM (${first.name}). Verify timezone.`,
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

  const buildCurrentRecord = (): SavedChartRecord => {
    const nowIso = new Date().toISOString();
    return {
      id: activeId,
      schemaVersion: STORAGE_SCHEMA_VERSION,
      name: chartName.trim() || 'Без имени',
      localDateTime: localDateTimeIso,
      calendar: 'auto',
      locationName,
      coordinates: { latitude, longitude },
      ianaTimezone,
      utcOffsetMinutes,
      isManualOffset,
      ...(tzResolution?.historicalNote ? { historicalNote: tzResolution.historicalNote } : {}),
      tags: [],
      notes,
      presetId,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  };

  const handleSaveChart = async () => {
    const rec = buildCurrentRecord();
    await saveChartRecord(rec);
    const list = await ensureSeedCharts();
    setSavedCharts(list);
    showToast(locale === 'ru' ? `Карта «${rec.name}» сохранена локально` : `Saved "${rec.name}" locally`);
  };

  const handleNewChart = () => {
    const id = `chart-${Date.now()}`;
    setActiveId(id);
    setChartName(locale === 'ru' ? 'Новая карта' : 'New Chart');
    const now = new Date();
    setBirthDate(now.toISOString().slice(0, 10));
    setBirthTime(now.toTimeString().slice(0, 8));
    setNotes('');
    setIsManualOffset(false);
    setSelectedGraha(null);
  };

  const handleDeleteChart = async (id: string) => {
    await deleteChartRecord(id);
    const list = await ensureSeedCharts();
    setSavedCharts(list);
    if (id === activeId && list[0]) {
      loadChartIntoEditor(list[0]);
    }
  };

  const handleImportJhd = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseJhdFile(text, file.name);
      const id = `jhd-${Date.now()}`;
      const rec: SavedChartRecord = {
        id,
        schemaVersion: STORAGE_SCHEMA_VERSION,
        name: parsed.name,
        localDateTime: parsed.localDateTime,
        calendar: 'auto',
        locationName: [parsed.locationName, parsed.countryName].filter(Boolean).join(', ') || 'JHora Import',
        coordinates: parsed.coordinates,
        ianaTimezone: 'UTC',
        utcOffsetMinutes: parsed.utcOffsetMinutes,
        isManualOffset: true,
        tags: ['jhd'],
        notes: `Импортировано из ${file.name}`,
        presetId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      await saveChartRecord(rec);
      const list = await ensureSeedCharts();
      setSavedCharts(list);
      loadChartIntoEditor(rec);
      showToast(locale === 'ru' ? `Импортирован файл ${file.name}` : `Imported ${file.name}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JHD parse error');
    }
  };

  const handleExportJhd = () => {
    const jhd = serializeToJhd({
      localDateTime: localDateTimeIso,
      utcOffsetMinutes,
      coordinates: { latitude, longitude },
      locationName,
    });
    const safeName = (anonymize ? 'native' : chartName).replace(/[^a-zA-Zа-яА-Я0-9_-]+/g, '_');
    downloadTextFile(`${safeName}.jhd`, jhd);
  };

  const handleExportJson = async () => {
    const json = await exportAllChartsJson();
    downloadTextFile(`jyotish-backup-${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
  };

  const handleImportJson = async (file: File) => {
    try {
      const count = await importChartsJson(await file.text());
      const list = await ensureSeedCharts();
      setSavedCharts(list);
      showToast(locale === 'ru' ? `Импортировано карт: ${count}` : `Imported ${count} charts`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JSON import error');
    }
  };

  const handleShareLink = async () => {
    const hash = encodeChartToHash(buildCurrentRecord(), anonymize);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    await navigator.clipboard.writeText(url);
    showToast(t.copiedLinkToast);
  };

  const handleAskAi = async () => {
    if (!calcState.result) return;
    const passport = serializeChartForAi(calcState.result, {
      name: chartName,
      localDateTime: localDateTimeIso,
      locationName,
      utcOffsetMinutes,
      anonymize,
    });
    if (navigator.share && window.innerWidth < 820) {
      try {
        await navigator.share({ title: 'Jyotish Chart Passport', text: passport });
        return;
      } catch {
        // Fallback to clipboard below
      }
    }
    await navigator.clipboard.writeText(passport);
    showToast(t.copiedAiToast);
  };

  const res = calcState.result;
  const nowJd = useMemo(() => nowAsJdUt(), []);
  const displayChartTitle = anonymize
    ? locale === 'ru'
      ? 'Натив (обезличено)'
      : 'Native (Anonymized)'
    : chartName;
  const displayPlace = anonymize ? formatOffsetStr(utcOffsetMinutes) : locationName;

  const filteredSaved = savedCharts.filter((c) =>
    c.name.toLowerCase().includes(dbFilter.trim().toLowerCase()) ||
    c.locationName.toLowerCase().includes(dbFilter.trim().toLowerCase()),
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

      {/* TOP BAR */}
      <header className="topbar">
        <div className="brand">
          <img src={`${import.meta.env.BASE_URL}icon.svg`} alt="" className="brand-mark" />
          <div>
            <div className="brand-title">{t.appTitle}</div>
            <div className="brand-sub">
              {t.subtitle}
              {calcState.version ? ` · Swe ${calcState.version}` : ''}
              {calcState.computeMs !== undefined ? ` · ${calcState.computeMs.toFixed(1)} ms` : ''}
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          <select
            className="select"
            style={{ width: 'auto', padding: '5px 8px', fontSize: 12.5 }}
            value={presetId}
            onChange={(e) => setPresetId(e.target.value)}
            aria-label="Calculation preset"
          >
            <option value="classic_ru">{t.presetClassic}</option>
            <option value="jhora_sjc">{t.presetJhora}</option>
          </select>

          <button
            className={`btn ${anonymize ? 'btn-active' : ''}`}
            onClick={() => setAnonymize((a) => !a)}
            title={t.anonymize}
          >
            {anonymize ? <EyeOff size={14} /> : <Eye size={14} />}
            <span className="mobile-hide">{t.anonymize}</span>
          </button>

          <button className="btn btn-primary" onClick={() => void handleAskAi()} disabled={!res}>
            <Sparkles size={14} />
            <span>{t.askAi}</span>
          </button>

          <button className="btn mobile-hide" onClick={() => void handleShareLink()}>
            <Link2 size={14} />
            <span>{t.shareLink}</span>
          </button>

          <button className="btn mobile-hide" onClick={() => window.print()} disabled={!res}>
            <Printer size={14} />
            <span>{t.printA4}</span>
          </button>

          <div className="chip-group">
            <button
              className={`chip ${locale === 'ru' ? 'active' : ''}`}
              onClick={() => setLocale('ru')}
            >
              RU
            </button>
            <button
              className={`chip ${locale === 'en' ? 'active' : ''}`}
              onClick={() => setLocale('en')}
            >
              EN
            </button>
          </div>

          <select
            className="select mobile-hide"
            style={{ width: 'auto', padding: '4px 7px', fontSize: 12 }}
            value={terminology}
            onChange={(e) => setTerminology(e.target.value as TerminologyStyle)}
            aria-label="Terminology style"
          >
            <option value="localized">{locale === 'ru' ? 'Привычные' : 'English'}</option>
            <option value="sanskrit">{locale === 'ru' ? 'Санскрит' : 'Sanskrit'}</option>
            <option value="dual">{locale === 'ru' ? 'Оба' : 'Dual'}</option>
          </select>

          <button
            className="btn btn-icon"
            onClick={() => setTheme((th) => (th === 'paper' ? 'graphite' : 'paper'))}
            aria-label="Toggle theme"
            title={theme === 'paper' ? 'Графитовая тема' : 'Светлая «Тёплая бумага»'}
          >
            {theme === 'paper' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
        </div>
      </header>

      {/* PRINT-ONLY A4 HEADER */}
      <div className="print-only" style={{ paddingBottom: '8pt', borderBottom: '1pt solid #999', marginBottom: '10pt' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <strong style={{ fontSize: '14pt' }}>{displayChartTitle}</strong>
          <span style={{ fontSize: '9.5pt', color: '#444' }}>
            {birthDate} {birthTime} ({formatOffsetStr(utcOffsetMinutes)}) · {displayPlace}
          </span>
        </div>
        {res && (
          <div style={{ fontSize: '9pt', color: '#444', marginTop: '3pt' }}>
            {t.ayanamsha}: {res.config.ayanamsha} ({formatDms(res.ayanamshaDeg)}) · {t.lagna}:{' '}
            {formatRashiName(res.lagna.signIndex, locale, terminology)}{' '}
            {formatDms(res.lagna.degreeInSign)} · {res.panchanga.tithi[locale]} ·{' '}
            {res.panchanga.vara[locale]}
          </div>
        )}
      </div>

      {/* MAIN 3-COLUMN WORKSPACE */}
      <div className="workspace">
        {/* LEFT SIDEBAR: Birth Form & Saved Charts DB */}
        <aside className={`sidebar-col ${mobileSection !== 'db' ? 'mobile-hide' : ''}`}>
          <div className="panel" style={{ marginBottom: 14 }}>
            <div className="panel-title">
              <span>{locale === 'ru' ? 'Данные карты' : 'Birth Data'}</span>
              <button className="btn" style={{ padding: '3px 7px', fontSize: 11.5 }} onClick={handleNewChart}>
                + {t.newChart}
              </button>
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

            <div className="field city-dropdown">
              <label>{locale === 'ru' ? 'Город рождения (офлайн 34k)' : 'Birth City (34k offline)'}</label>
              <input
                className="input"
                value={cityDropdownOpen ? cityQuery : displayPlace}
                placeholder={t.searchCityPlaceholder}
                onFocus={() => {
                  setCityQuery('');
                  setCityDropdownOpen(true);
                }}
                onChange={(e) => {
                  setCityQuery(e.target.value);
                  setCityDropdownOpen(true);
                }}
                onBlur={() => window.setTimeout(() => setCityDropdownOpen(false), 180)}
              />
              {cityDropdownOpen && (
                <div className="city-results">
                  {cityResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="city-option"
                      onMouseDown={() => handleSelectCity(c)}
                    >
                      <span>{c.nameRu ? `${c.nameRu} (${c.nameEn})` : c.nameEn}</span>
                      <span className="city-option-meta">
                        {c.country} · {c.ianaTimezone.split('/').pop()}
                      </span>
                    </button>
                  ))}
                  {cityQuery.trim().length >= 2 && (
                    <button
                      type="button"
                      className="city-option"
                      style={{ color: 'var(--accent)', fontWeight: 600 }}
                      onMouseDown={() => void handleSearchOsm()}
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
                  type="number"
                  step="0.0001"
                  value={latitude}
                  onChange={(e) => setLatitude(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div className="field">
                <label>{locale === 'ru' ? 'Долгота (E+)' : 'Longitude'}</label>
                <input
                  className="input tabular"
                  type="number"
                  step="0.0001"
                  value={longitude}
                  onChange={(e) => setLongitude(parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>

            <div className="field">
              <label>
                {locale === 'ru' ? 'Смещение UTC (мин)' : 'UTC Offset (min)'} ·{' '}
                <strong className="tabular">{formatOffsetStr(utcOffsetMinutes)}</strong>{' '}
                <span style={{ fontWeight: 400 }}>({ianaTimezone})</span>
              </label>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  className="input tabular"
                  type="number"
                  step={15}
                  value={utcOffsetMinutes}
                  onChange={(e) => {
                    setIsManualOffset(true);
                    setUtcOffsetMinutes(parseInt(e.target.value, 10) || 0);
                  }}
                />
                {isManualOffset && (
                  <button
                    className="btn"
                    type="button"
                    onClick={() => setIsManualOffset(false)}
                    title="Вернуть авто-определение по IANA tzdb"
                  >
                    Авто
                  </button>
                )}
              </div>
            </div>

            {tzResolution?.isAmbiguousDst && tzResolution.ambiguousOffsets && (
              <div className="notice-warn">
                <div>{tzResolution.historicalNote}</div>
                <div style={{ display: 'flex', gap: 6, marginTop: 5 }}>
                  {tzResolution.ambiguousOffsets.map((opt) => (
                    <button
                      key={`${opt.utcOffsetMinutes}-${opt.isDst}`}
                      className={`btn ${utcOffsetMinutes === opt.utcOffsetMinutes ? 'btn-active' : ''}`}
                      style={{ padding: '3px 7px', fontSize: 11.5 }}
                      onClick={() => {
                        setIsManualOffset(true);
                        setUtcOffsetMinutes(opt.utcOffsetMinutes);
                      }}
                    >
                      {formatOffsetStr(opt.utcOffsetMinutes)} {opt.isDst ? '(Летнее)' : '(Зимнее)'}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {tzResolution && !tzResolution.isAmbiguousDst && tzResolution.historicalNote && (
              <div className="notice-warn">{tzResolution.historicalNote}</div>
            )}

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 8 }}>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => void handleSaveChart()}>
                <Save size={14} />
                <span>{t.saveChart}</span>
              </button>
              <button className="btn" onClick={handleExportJhd} title={t.exportJhd}>
                <Download size={14} /> .jhd
              </button>
            </div>
          </div>

          {/* SAVED CHARTS LIST */}
          <div className="panel">
            <div className="panel-title">
              <span>
                {t.chartsDb} ({savedCharts.length})
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button
                  className="btn"
                  style={{ padding: '3px 6px', fontSize: 11 }}
                  onClick={() => jhdInputRef.current?.click()}
                  title={t.importJhd}
                >
                  <FileUp size={12} /> .jhd
                </button>
                <button
                  className="btn"
                  style={{ padding: '3px 6px', fontSize: 11 }}
                  onClick={() => void handleExportJson()}
                  title={t.exportJson}
                >
                  JSON
                </button>
                <button
                  className="btn"
                  style={{ padding: '3px 6px', fontSize: 11 }}
                  onClick={() => jsonInputRef.current?.click()}
                  title="Импорт JSON"
                >
                  ↑
                </button>
              </div>
            </div>

            <input
              className="input"
              style={{ marginBottom: 8, padding: '5px 8px', fontSize: 12.5 }}
              placeholder={locale === 'ru' ? 'Поиск в базе...' : 'Search saved charts...'}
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
                    setMobileSection('charts');
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div className="saved-item-name">{anonymize ? 'Натив' : c.name}</div>
                    <div className="saved-item-sub tabular">
                      {c.localDateTime.replace('T', ' ').slice(0, 16)} · {anonymize ? c.ianaTimezone : c.locationName}
                    </div>
                  </div>
                  <button
                    className="btn btn-icon"
                    style={{ border: 'none', background: 'transparent', padding: 4 }}
                    aria-label="Delete"
                    onClick={(e) => {
                      e.stopPropagation();
                      void handleDeleteChart(c.id);
                    }}
                  >
                    <Trash2 size={13} color="var(--muted)" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* CENTER COCKPIT */}
        <main className="center-stack">
          {/* SVG CHARTS PANEL */}
          <section className={`panel ${mobileSection !== 'charts' ? 'mobile-hide' : ''}`}>
            <div className="chart-toolbar no-print">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <strong style={{ fontSize: 15 }}>{displayChartTitle}</strong>
                <span className="tabular" style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  {birthDate} {birthTime} ({formatOffsetStr(utcOffsetMinutes)}) · {displayPlace}
                </span>
              </div>

              <div className="chip-group">
                <button
                  className={`chip ${chartStyle === 'north' ? 'active' : ''}`}
                  onClick={() => setChartStyle('north')}
                >
                  {t.northStyle}
                </button>
                <button
                  className={`chip ${chartStyle === 'south' ? 'active' : ''}`}
                  onClick={() => setChartStyle('south')}
                >
                  {t.southStyle}
                </button>
              </div>
            </div>

            {/* LAYER TOGGLES BAR */}
            <div className="layers-bar no-print" style={{ marginBottom: 12 }}>
              <span style={{ fontSize: 11.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 4, marginRight: 2 }}>
                <Layers size={13} /> {t.layersLabel}
              </span>
              {(
                [
                  ['degrees', t.layerDegrees],
                  ['statuses', t.layerStatuses],
                  ['upagrahas', t.layerUpagrahas],
                  ['chalitShift', t.layerChalit],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  className={`btn ${layers[key] ? 'btn-active' : ''}`}
                  style={{ padding: '3px 8px', fontSize: 11.5 }}
                  onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                >
                  {label}
                </button>
              ))}
            </div>

            {calcState.error && (
              <div className="notice-warn" style={{ borderColor: 'var(--malefic)', color: 'var(--malefic)' }}>
                {calcState.error}
              </div>
            )}

            {res && (
              <div className="charts-pair">
                {/* LEFT VARGA (default D-1) */}
                <div className="chart-card">
                  <div className="chart-card-head">
                    <select
                      className="select no-print"
                      style={{ width: 'auto', padding: '4px 8px', fontSize: 12.5, fontWeight: 600 }}
                      value={leftVarga}
                      onChange={(e) => setLeftVarga(e.target.value as VargaId)}
                    >
                      {SHODASHAVARGAS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.id} · {locale === 'ru' ? v.ru : v.en}
                        </option>
                      ))}
                    </select>
                    <span className="print-only" style={{ fontWeight: 700, fontSize: '10pt' }}>
                      {leftVarga}
                    </span>
                    <span className="tabular" style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {t.lagna}: {formatRashiName(res.vargas[leftVarga].lagnaSign, locale, terminology)}
                      {leftVarga === 'D1' ? ` ${formatDms(res.lagna.degreeInSign)}` : ''}
                    </span>
                  </div>
                  <div className="chart-svg-wrap">
                    <VedicChartSvg
                      chart={res}
                      varga={leftVarga}
                      style={chartStyle}
                      layers={layers}
                      locale={locale}
                      terminology={terminology}
                      selectedGraha={selectedGraha}
                      onSelectGraha={setSelectedGraha}
                    />
                  </div>
                </div>

                {/* RIGHT VARGA (default D-9) */}
                <div className="chart-card">
                  <div className="chart-card-head">
                    <select
                      className="select no-print"
                      style={{ width: 'auto', padding: '4px 8px', fontSize: 12.5, fontWeight: 600 }}
                      value={rightVarga}
                      onChange={(e) => setRightVarga(e.target.value as VargaId)}
                    >
                      {SHODASHAVARGAS.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.id} · {locale === 'ru' ? v.ru : v.en}
                        </option>
                      ))}
                    </select>
                    <span className="print-only" style={{ fontWeight: 700, fontSize: '10pt' }}>
                      {rightVarga}
                    </span>
                    <span className="tabular" style={{ fontSize: 12, color: 'var(--muted)' }}>
                      {t.lagna}: {formatRashiName(res.vargas[rightVarga].lagnaSign, locale, terminology)}
                    </span>
                  </div>
                  <div className="chart-svg-wrap">
                    <VedicChartSvg
                      chart={res}
                      varga={rightVarga}
                      style={chartStyle}
                      layers={layers}
                      locale={locale}
                      terminology={terminology}
                      selectedGraha={selectedGraha}
                      onSelectGraha={setSelectedGraha}
                    />
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* PANCHANGA STRIP */}
          {res && (
            <section className={`panel ${mobileSection !== 'charts' && mobileSection !== 'table' ? 'mobile-hide' : ''}`}>
              <div className="panel-title">
                <span>{t.panchanga}</span>
                <span className="tabular" style={{ fontWeight: 500, fontSize: 11.5 }}>
                  {t.ayanamsha}: {formatDms(res.ayanamshaDeg)} ({res.config.ayanamsha})
                </span>
              </div>

              {res.sunRiseSet.polarCondition !== 'normal' && (
                <div className="notice-warn">{t.polarWarning}</div>
              )}
              {res.panchanga.vara.isBeforeSunrise && (
                <div className="notice-warn">{t.preSunriseNote}</div>
              )}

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
                  <div className="panchanga-k">{t.vara}</div>
                  <div className="panchanga-v">{res.panchanga.vara[locale]}</div>
                  <div className="panchanga-sub">
                    {res.panchanga.vara.sanskrit} ({formatGrahaName(res.panchanga.vara.lord, locale, terminology)})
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
                  <div className="panchanga-k">{t.yoga} / {t.karana}</div>
                  <div className="panchanga-v">{res.panchanga.yoga[locale]}</div>
                  <div className="panchanga-sub">{res.panchanga.karana[locale]}</div>
                </div>
                <div className="panchanga-cell">
                  <div className="panchanga-k">{t.sunrise}</div>
                  <div className="panchanga-v">
                    {jdToLocalTimeStr(res.sunRiseSet.sunriseJdUt, utcOffsetMinutes)} /{' '}
                    {jdToLocalTimeStr(res.sunRiseSet.sunsetJdUt, utcOffsetMinutes)}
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
                  <strong>{locale === 'ru' ? 'Граха-юддха (планетная война):' : 'Graha Yuddha (Planetary War):'}</strong>{' '}
                  {res.planetaryWars
                    .map(
                      (w) =>
                        `${formatGrahaName(w.winner, locale, terminology)} побеждает ${formatGrahaName(w.loser, locale, terminology)} (Δ${w.separationDeg.toFixed(2)}°)`,
                    )
                    .join(' · ')}
                </div>
              )}
            </section>
          )}

          {/* TABBED DETAILS: GRAHAS TABLE / VIMSHOTTARI / NOTES */}
          {res && (
            <section
              className={`panel ${
                mobileSection !== 'table' && mobileSection !== 'dasha' ? 'mobile-hide' : ''
              }`}
            >
              <div className="chart-toolbar no-print">
                <div className="chip-group">
                  <button
                    className={`chip ${centerTab === 'table' ? 'active' : ''}`}
                    onClick={() => {
                      setCenterTab('table');
                      setMobileSection('table');
                    }}
                  >
                    {t.tableTab}
                  </button>
                  <button
                    className={`chip ${centerTab === 'dasha' ? 'active' : ''}`}
                    onClick={() => {
                      setCenterTab('dasha');
                      setMobileSection('dasha');
                    }}
                  >
                    {t.dashaTab} (5 ур.)
                  </button>
                  <button
                    className={`chip ${centerTab === 'notes' ? 'active' : ''}`}
                    onClick={() => setCenterTab('notes')}
                  >
                    {locale === 'ru' ? 'Заметки' : 'Notes'}
                  </button>
                </div>
                {selectedGraha && (
                  <button
                    className="btn"
                    style={{ padding: '3px 8px', fontSize: 11.5 }}
                    onClick={() => setSelectedGraha(null)}
                  >
                    {locale === 'ru' ? 'Сбросить выбор' : 'Clear selection'}
                  </button>
                )}
              </div>

              {centerTab === 'table' && (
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
                                <span style={{ color: 'var(--warn-ink)', fontWeight: 700 }}>*</span>
                              )}
                            </td>
                            <td>{formatRashiName(res.vargas.D9.grahas[body].signIndex, locale, terminology)}</td>
                            <td>{formatRashiName(res.vargas.D10.grahas[body].signIndex, locale, terminology)}</td>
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
                              {g.isGandanta && <span className="badge malefic">Ганд.</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {centerTab === 'dasha' && (
                <DashaTree
                  vimshottari={res.vimshottari}
                  birthJdUt={res.jdUt}
                  nowJdUt={nowJd}
                  locale={locale}
                  terminology={terminology}
                />
              )}

              {centerTab === 'notes' && (
                <div>
                  <textarea
                    className="textarea"
                    rows={6}
                    placeholder={
                      locale === 'ru'
                        ? 'Рабочие заметки по карте (хранятся только на вашем устройстве в IndexedDB)...'
                        : 'Consultation notes (stored locally in IndexedDB)...'
                    }
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                  <div style={{ marginTop: 8 }}>
                    <button className="btn btn-primary" onClick={() => void handleSaveChart()}>
                      <Save size={14} /> {t.saveChart}
                    </button>
                  </div>
                </div>
              )}

              {/* Print-only Mahadasha summary below table */}
              <div className="print-only" style={{ marginTop: '10pt' }}>
                <strong style={{ fontSize: '9.5pt' }}>Вимшоттари-даша (Махадаши):</strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4pt', fontSize: '8.5pt', marginTop: '4pt' }}>
                  {res.vimshottari.mahadashas.slice(0, 9).map((md) => (
                    <div key={`${md.lord}-${md.rawStartJd}`}>
                      <strong>{formatGrahaName(md.lord, locale, terminology)}:</strong> {md.startDate} — {md.endDate}
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}
        </main>

        {/* RIGHT INSPECTOR COLUMN */}
        <aside className={`inspector-col ${mobileSection === 'db' ? 'mobile-hide' : ''}`}>
          <div className="panel" style={{ position: 'sticky', top: 68 }}>
            {res ? (
              <GrahaInspector
                chart={res}
                selectedGraha={selectedGraha}
                locale={locale}
                terminology={terminology}
              />
            ) : (
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>
                {locale === 'ru' ? 'Загрузка эфемерид...' : 'Loading ephemeris...'}
              </p>
            )}
          </div>
        </aside>
      </div>

      {/* MOBILE BOTTOM NAVIGATION */}
      <nav className="mobile-nav no-print" aria-label="Mobile navigation">
        <button
          className={`mobile-nav-btn ${mobileSection === 'charts' ? 'active' : ''}`}
          onClick={() => setMobileSection('charts')}
        >
          <Layers size={18} />
          <span>{t.chartsTab}</span>
        </button>
        <button
          className={`mobile-nav-btn ${mobileSection === 'table' ? 'active' : ''}`}
          onClick={() => {
            setMobileSection('table');
            setCenterTab('table');
          }}
        >
          <Table2 size={18} />
          <span>{locale === 'ru' ? 'Грахи' : 'Grahas'}</span>
        </button>
        <button
          className={`mobile-nav-btn ${mobileSection === 'dasha' ? 'active' : ''}`}
          onClick={() => {
            setMobileSection('dasha');
            setCenterTab('dasha');
          }}
        >
          <Timer size={18} />
          <span>{t.dashaTab}</span>
        </button>
        <button
          className={`mobile-nav-btn ${mobileSection === 'db' ? 'active' : ''}`}
          onClick={() => setMobileSection('db')}
        >
          <Database size={18} />
          <span>{t.chartsDb}</span>
        </button>
      </nav>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
