import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PRESET_CLASSIC_RU,
  STORAGE_SCHEMA_VERSION,
  type CalculationConfig,
  type CalendarSystem,
  type SavedChartRecord,
} from '@jyotish/core';
import type { CityRecord } from '@jyotish/geo/cities';
import type { TimezoneResolution } from '@jyotish/geo';
import {
  famousChartToSavedRecord,
  type FamousChartEntry,
} from '../data/roddenMeta.ts';
import { UI_TEXT, type Locale } from '../i18n/terms.ts';
import { DEMO_CHARTS, createChartId } from '../services/chartDb.ts';
import {
  lookupTimezoneByCoords,
  searchOfflineCities,
  searchOnlineOsm,
} from '../services/geoService.ts';
import {
  PRESET_MAP,
  formatOffsetHm,
  getLocalNowTimeStr,
  getLocalTodayDateStr,
  makeEditorDraftSignature,
  makeRecordDraftSignature,
  splitIsoLocal,
} from '../utils/chartHelpers.ts';

const INITIAL_DEMO = DEMO_CHARTS[0]!;
const INITIAL_DEMO_DT = splitIsoLocal(INITIAL_DEMO.localDateTime);

interface UseChartEditorParams {
  locale: Locale;
  showToast: (message: string, opts?: { undoLabel?: string; onUndo?: () => void; ms?: number }) => void;
  onChartSwitched: () => void;
}

export function useChartEditor({
  locale,
  showToast,
  onChartSwitched,
}: UseChartEditorParams) {
  const [activeId, setActiveId] = useState<string>(INITIAL_DEMO.id);
  const [formResetSeq, setFormResetSeq] = useState(0);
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
  const [isManualOffset, setIsManualOffset] = useState(INITIAL_DEMO.isManualOffset);
  const [calcConfig, setCalcConfig] = useState<CalculationConfig>(() => ({ ...PRESET_CLASSIC_RU }));
  const [tagsInput, setTagsInput] = useState(INITIAL_DEMO.tags.join(', '));
  const [notes, setNotes] = useState(INITIAL_DEMO.notes);
  const [savedDraftSignature, setSavedDraftSignature] = useState<string>(() =>
    makeRecordDraftSignature(INITIAL_DEMO),
  );

  // City search state
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CityRecord[]>([]);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [cityActiveIdx, setCityActiveIdx] = useState(0);
  const [citiesIndexing, setCitiesIndexing] = useState(true);
  const [citiesError, setCitiesError] = useState<string | null>(null);
  const [citiesRetrySeq, setCitiesRetrySeq] = useState(0);
  const [osmSearching, setOsmSearching] = useState(false);

  const latFocusedRef = useRef(false);
  const lonFocusedRef = useRef(false);
  const offsetFocusedRef = useRef(false);
  const cityBlurTimerRef = useRef<number | null>(null);
  const manualTzSeqRef = useRef(0);
  const onChartSwitchedRef = useRef(onChartSwitched);
  onChartSwitchedRef.current = onChartSwitched;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;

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
      if (cityBlurTimerRef.current !== null) window.clearTimeout(cityBlurTimerRef.current);
    };
  }, []);

  // Offline city search effect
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

  const localDateTimeIso = `${birthDate}T${birthTime.length === 5 ? `${birthTime}:00` : birthTime}`;
  const birthYear = parseInt(birthDate.slice(0, 4), 10) || 2000;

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

  const loadChartIntoEditor = useCallback((rec: SavedChartRecord) => {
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
    onChartSwitchedRef.current();
  }, []);

  const loadSharedChart = useCallback(
    (shared: {
      n: string;
      dt: string;
      loc: string;
      rc?: string;
      lat: number;
      lon: number;
      ia: string;
      tz: number;
      p: string;
    }) => {
      const { date, time } = splitIsoLocal(shared.dt);
      const sharedId = createChartId();
      const sharedPreset = PRESET_MAP[shared.p] ?? PRESET_CLASSIC_RU;
      setActiveId(sharedId);
      setFormResetSeq((s) => s + 1);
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
    },
    [],
  );

  const handleNewChart = useCallback(() => {
    const t = UI_TEXT[locale];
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
    onChartSwitchedRef.current();
  }, [locale, locationName, latitude, longitude, ianaTimezone, utcOffsetMinutes, calcConfig.presetId]);

  const handleSelectCity = useCallback(
    (city: CityRecord) => {
      const cityLabel = locale === 'ru' ? city.nameRu || city.nameEn : city.nameEn;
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
    },
    [locale],
  );

  const handleSearchOsm = useCallback(async () => {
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
        showToastRef.current(
          locale === 'ru'
            ? `Загружено из OSM: ${first.name} (${first.ianaTimezone}${first.regionCode ? ` · ${first.regionCode}` : ''})`
            : `Loaded from OSM: ${first.name} (${first.ianaTimezone}${first.regionCode ? ` · ${first.regionCode}` : ''})`,
        );
      } else {
        showToastRef.current(
          locale === 'ru' ? 'В OpenStreetMap ничего не найдено' : 'No OSM results found',
        );
      }
    } catch {
      showToastRef.current(
        locale === 'ru' ? 'Нет сети для поиска в OSM' : 'Offline: cannot query OSM',
      );
    } finally {
      setOsmSearching(false);
    }
  }, [cityQuery, locale]);

  const handleManualCoordsChange = useCallback(
    (nextLat: number, nextLon: number) => {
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
    },
    [isManualOffset],
  );

  const retryCitiesIndex = useCallback(() => {
    setCitiesError(null);
    setCitiesIndexing(true);
    setCitiesRetrySeq((s) => s + 1);
  }, []);

  const scheduleCloseCityDropdown = useCallback(() => {
    if (cityBlurTimerRef.current !== null) {
      window.clearTimeout(cityBlurTimerRef.current);
    }
    cityBlurTimerRef.current = window.setTimeout(() => {
      cityBlurTimerRef.current = null;
      setCityDropdownOpen(false);
    }, 180);
  }, []);

  const buildCurrentRecord = useCallback(
    (tzResolution: TimezoneResolution | null): SavedChartRecord => {
      const nowIso = new Date().toISOString();
      const t = UI_TEXT[locale];
      const tags = tagsInput
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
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
        tags,
        notes,
        presetId: calcConfig.presetId,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
    },
    [
      locale,
      tagsInput,
      activeId,
      chartName,
      localDateTimeIso,
      calendar,
      locationName,
      countryCode,
      regionCode,
      latitude,
      longitude,
      elevationMeters,
      ianaTimezone,
      utcOffsetMinutes,
      isManualOffset,
      notes,
      calcConfig.presetId,
    ],
  );

  const reLocalizeFamousIfUntouched = useCallback(
    (entry: FamousChartEntry | undefined, nextLocale: Locale) => {
      if (
        entry &&
        !hasUnsavedEdits &&
        localDateTimeIso === entry.localDateTime &&
        Math.abs(latitude - entry.coordinates.latitude) < 1e-3 &&
        Math.abs(longitude - entry.coordinates.longitude) < 1e-3
      ) {
        const nextRec = famousChartToSavedRecord(entry, nextLocale);
        setChartName(nextRec.name);
        setLocationName(nextRec.locationName);
        setTagsInput(nextRec.tags.join(', '));
        setNotes(nextRec.notes);
        setSavedDraftSignature(makeRecordDraftSignature(nextRec));
      }
    },
    [hasUnsavedEdits, localDateTimeIso, latitude, longitude],
  );

  return {
    activeId,
    formResetSeq,
    chartName,
    setChartName,
    birthDate,
    setBirthDate,
    birthTime,
    setBirthTime,
    calendar,
    setCalendar,
    locationName,
    countryCode,
    regionCode,
    elevationMeters,
    latitude,
    longitude,
    latText,
    setLatText,
    lonText,
    setLonText,
    latFocusedRef,
    lonFocusedRef,
    ianaTimezone,
    utcOffsetMinutes,
    setUtcOffsetMinutes,
    offsetText,
    setOffsetText,
    offsetFocusedRef,
    isManualOffset,
    setIsManualOffset,
    calcConfig,
    setCalcConfig,
    tagsInput,
    setTagsInput,
    notes,
    setNotes,
    savedDraftSignature,
    setSavedDraftSignature,
    hasUnsavedEdits,
    localDateTimeIso,
    birthYear,
    cityQuery,
    setCityQuery,
    cityResults,
    cityDropdownOpen,
    setCityDropdownOpen,
    cityActiveIdx,
    setCityActiveIdx,
    citiesIndexing,
    setCitiesIndexing,
    citiesError,
    setCitiesError,
    osmSearching,
    loadChartIntoEditor,
    loadSharedChart,
    handleNewChart,
    handleSelectCity,
    handleSearchOsm,
    handleManualCoordsChange,
    retryCitiesIndex,
    scheduleCloseCityDropdown,
    buildCurrentRecord,
    reLocalizeFamousIfUntouched,
  };
}
