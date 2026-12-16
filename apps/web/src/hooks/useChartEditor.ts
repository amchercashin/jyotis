import {
  type CalculationConfig,
  type CalendarSystem,
  PRESET_CLASSIC_RU,
  resolveChartConfig,
  type SavedChartRecord,
  type SharedChartPayload,
  STORAGE_SCHEMA_VERSION,
} from '@jyotish/core';
import type { TimezoneResolution } from '@jyotish/geo';
import type { CityRecord } from '@jyotish/geo/cities';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { type FamousChartEntry, famousChartToSavedRecord } from '../data/roddenMeta.ts';
import { type Locale, UI_TEXT } from '../i18n/terms.ts';
import { createChartId, DEMO_CHARTS } from '../services/chartDb.ts';
import {
  type ChartDraft,
  clearChartDraft,
  writeChartDraft,
  writeChartRecoveryDraft,
} from '../services/chartDraft.ts';
import {
  lookupTimezoneByCoords,
  searchOfflineCities,
  searchOnlineOsm,
} from '../services/geoService.ts';
import {
  formatOffsetHm,
  getLocalNowTimeStr,
  getLocalTodayDateStr,
  makeEditorDraftSignature,
  makeRecordDraftSignature,
  splitIsoLocal,
} from '../utils/chartHelpers.ts';

const INITIAL_DEMO = DEMO_CHARTS[0]!;
const INITIAL_DEMO_DT = splitIsoLocal(INITIAL_DEMO.localDateTime);

/**
 * Estimates today's modern UTC offset for a carried-over IANA zone so creating
 * a new chart from a pre-standard-time historical record (e.g. 1879 LMT +00:39:57)
 * never leaks fractional LMT seconds into a 2026 chart or its offline recovery button.
 */
function estimateModernZoneOffsetMinutes(ianaTimezone: string, fallbackMinutes: number): number {
  if (!ianaTimezone || ianaTimezone === 'UTC') return 0;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: ianaTimezone,
      timeZoneName: 'shortOffset',
    }).formatToParts(new Date());
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
    if (tzPart === 'GMT' || tzPart === 'UTC') return 0;
    const match = tzPart.match(/^(?:GMT|UTC)([+-])(\d{1,2})(?::(\d{2}))?$/);
    if (match) {
      const sign = match[1] === '-' ? -1 : 1;
      const hours = Number.parseInt(match[2]!, 10);
      const mins = match[3] ? Number.parseInt(match[3], 10) : 0;
      return sign * (hours * 60 + mins);
    }
  } catch {
    // Ignore unsupported IANA / Intl implementations and fall back below.
  }
  return Math.abs(fallbackMinutes - Math.round(fallbackMinutes)) > 1e-6
    ? Math.round(fallbackMinutes / 15) * 15
    : fallbackMinutes;
}

interface UseChartEditorParams {
  locale: Locale;
  showToast: (
    message: string,
    opts?: { undoLabel?: string; onUndo?: () => void; ms?: number },
  ) => void;
  onChartSwitched: () => void;
}

export function useChartEditor({ locale, showToast, onChartSwitched }: UseChartEditorParams) {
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
  const [folder, setFolder] = useState(INITIAL_DEMO.folder ?? '');
  const [tagsInput, setTagsInput] = useState(INITIAL_DEMO.tags.join(', '));
  const [notes, setNotes] = useState(INITIAL_DEMO.notes);
  const [savedDraftSignature, setSavedDraftSignature] = useState<string>(() =>
    makeRecordDraftSignature(INITIAL_DEMO),
  );
  /** `updatedAt` of the saved record this editor is based on; null for new/shared charts. */
  const [savedUpdatedAt, setSavedUpdatedAt] = useState<string | null>(INITIAL_DEMO.updatedAt);
  const [draftHydrated, setDraftHydrated] = useState(false);
  const writeDraftRef = useRef<(opts?: { recovery?: boolean }) => boolean>(() => false);
  /** A new chart explicitly carries the previous location until the user changes it. */
  const [locationCarriedOver, setLocationCarriedOver] = useState(false);

  // City search state
  const [cityQuery, setCityQuery] = useState('');
  const [cityResults, setCityResults] = useState<CityRecord[]>([]);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [cityActiveIdx, setCityActiveIdx] = useState(0);
  const [citiesIndexing, setCitiesIndexing] = useState(true);
  const [citiesError, setCitiesError] = useState<string | null>(null);
  const [citiesRetrySeq, setCitiesRetrySeq] = useState(0);
  const [lookingUpZone, setLookingUpZone] = useState(false);
  const [osmSearching, setOsmSearching] = useState(false);

  const latFocusedRef = useRef(false);
  const lonFocusedRef = useRef(false);
  const offsetFocusedRef = useRef(false);
  const cityBlurTimerRef = useRef<number | null>(null);
  const manualOffsetRef = useRef(isManualOffset);
  manualOffsetRef.current = isManualOffset;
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
    void citiesRetrySeq;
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

  const currentDraftFields = useMemo(
    () => ({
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
      calcConfig,
      elevationMeters,
      regionCode,
      countryCode,
      folder,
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
      calcConfig,
      elevationMeters,
      regionCode,
      countryCode,
      folder,
      tagsInput,
      notes,
    ],
  );
  const currentDraftSignature = useMemo(
    () => makeEditorDraftSignature(currentDraftFields),
    [currentDraftFields],
  );
  const hasUnsavedEdits = currentDraftSignature !== savedDraftSignature;
  const autoOffsetSyncRef = useRef({
    isPristineNewChart: false,
    draftFields: currentDraftFields,
  });
  autoOffsetSyncRef.current = {
    isPristineNewChart: savedUpdatedAt === null && !hasUnsavedEdits,
    draftFields: currentDraftFields,
  };

  // Automatic timezone resolution for a brand-new untouched chart (e.g. after
  // clicking "New chart" from a historical LMT record) must update the baseline
  // signature too so async tzdb completion never marks an unedited form dirty.
  const syncAutoUtcOffset = useCallback((nextOffset: number) => {
    setUtcOffsetMinutes(nextOffset);
    if (autoOffsetSyncRef.current.isPristineNewChart) {
      setSavedDraftSignature(
        makeEditorDraftSignature({
          ...autoOffsetSyncRef.current.draftFields,
          utcOffsetMinutes: nextOffset,
        }),
      );
    }
  }, []);

  // Pending timezone / city responses belong to the previous chart or location.
  const resetCitySearch = useCallback(() => {
    ++manualTzSeqRef.current;
    setLookingUpZone(false);
    setOsmSearching(false);
    setCityQuery('');
    setCityResults([]);
    setCityDropdownOpen(false);
  }, []);

  const loadChartIntoEditor = useCallback(
    (rec: SavedChartRecord, opts?: { unsaved?: boolean }) => {
      resetCitySearch();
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
      const restored = resolveChartConfig(rec.presetId, rec.calcConfig);
      const nextCfg = restored ?? PRESET_CLASSIC_RU;
      if (!restored) {
        showToastRef.current(
          locale === 'ru'
            ? 'В записи нет параметров расчёта. Выбран классический профиль. Проверьте настройки.'
            : 'Calculation settings are missing. Classic is selected. Please check the settings.',
          { ms: 7500 },
        );
      }
      setCalcConfig((prev) => (JSON.stringify(prev) === JSON.stringify(nextCfg) ? prev : nextCfg));
      setFolder(rec.folder ?? '');
      setTagsInput(rec.tags.join(', '));
      setNotes(rec.notes);
      // A shared-link snapshot / restored draft is not a saved record: keep it
      // dirty so autosave arms the draft and beforeunload protects a reload
      // even before the user explicitly presses Save.
      setSavedDraftSignature(
        opts?.unsaved ? '' : makeRecordDraftSignature({ ...rec, presetId: nextCfg.presetId }),
      );
      setSavedUpdatedAt(opts?.unsaved ? null : rec.updatedAt);
      setLocationCarriedOver(false);
      onChartSwitchedRef.current();
    },
    [locale, resetCitySearch],
  );

  const loadSharedChart = useCallback(
    (shared: SharedChartPayload) => {
      const now = new Date().toISOString();
      loadChartIntoEditor(
        {
          id: createChartId(),
          schemaVersion: STORAGE_SCHEMA_VERSION,
          name: shared.n,
          localDateTime: shared.dt,
          calendar: shared.c ?? 'auto',
          locationName: shared.loc,
          ...(shared.rc ? { regionCode: shared.rc } : {}),
          coordinates: {
            latitude: shared.lat,
            longitude: shared.lon,
            ...(shared.el !== undefined ? { elevationMeters: shared.el } : {}),
          },
          ianaTimezone: shared.ia,
          utcOffsetMinutes: shared.tz,
          isManualOffset: true,
          presetId: shared.p,
          ...(shared.cfg ? { calcConfig: shared.cfg } : {}),
          tags: [],
          notes: '',
          createdAt: now,
          updatedAt: now,
        },
        { unsaved: true },
      );
    },
    [loadChartIntoEditor],
  );

  const loadDraftIntoEditor = useCallback(
    (draft: ChartDraft) => {
      // Load the full draft state first, then restore the base signatures so
      // the restored draft is correctly marked unsaved relative to the record
      // (or to an empty base for a never-saved chart).
      loadChartIntoEditor(draft.record, { unsaved: true });
      setSavedDraftSignature(draft.baseSignature ?? '');
      setSavedUpdatedAt(draft.baseUpdatedAt);
      setLocationCarriedOver(false);
    },
    [loadChartIntoEditor],
  );

  const markDraftHydrated = useCallback(() => setDraftHydrated(true), []);

  const handleNewChart = useCallback(() => {
    resetCitySearch();
    const t = UI_TEXT[locale];
    const nextId = createChartId();
    const nextDate = getLocalTodayDateStr();
    const nextTime = getLocalNowTimeStr();
    // A new chart needs a valid location for calculation. Keeping the previous
    // city is convenient, but it must never be silent: the city stays visible
    // in the form and we flag it as carried over until the user changes it.
    // A fixed UTC offset belongs to the previous record and must not leak into
    // an automatic lookup when the IANA zone is simply 'UTC'.
    const hasPriorLocation = Boolean(locationName.trim() || countryCode || regionCode);
    const nextUtcOffsetMinutes =
      !ianaTimezone || ianaTimezone === 'UTC'
        ? 0
        : isManualOffset
          ? estimateModernZoneOffsetMinutes(ianaTimezone, utcOffsetMinutes)
          : utcOffsetMinutes;
    setActiveId(nextId);
    setFormResetSeq((s) => s + 1);
    setChartName(t.newChart);
    setBirthDate(nextDate);
    setBirthTime(nextTime);
    setCalendar('auto');
    setFolder('');
    setTagsInput('');
    setNotes('');
    setIsManualOffset(false);
    setSavedUpdatedAt(null);
    if (nextUtcOffsetMinutes !== utcOffsetMinutes) setUtcOffsetMinutes(nextUtcOffsetMinutes);
    setLocationCarriedOver(hasPriorLocation);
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
        utcOffsetMinutes: nextUtcOffsetMinutes,
        isManualOffset: false,
        presetId: calcConfig.presetId,
        calcConfig,
        elevationMeters,
        regionCode,
        countryCode,
        folder: '',
        tagsInput: '',
        notes: '',
      }),
    );
    if (hasPriorLocation) {
      const label = locationName.trim() || `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`;
      showToastRef.current(
        locale === 'ru'
          ? `Локация «${label}» перенесена из предыдущей карты. Проверьте город для новой карты.`
          : `Location “${label}” was carried over from the previous chart. Check the city for the new chart.`,
        { ms: 6500 },
      );
    }
    onChartSwitchedRef.current();
  }, [
    locale,
    locationName,
    countryCode,
    regionCode,
    elevationMeters,
    latitude,
    longitude,
    ianaTimezone,
    utcOffsetMinutes,
    isManualOffset,
    calcConfig,
    resetCitySearch,
  ]);

  const handleSelectCity = useCallback(
    (city: CityRecord) => {
      resetCitySearch();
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
      setLocationCarriedOver(false);
    },
    [locale, resetCitySearch],
  );

  const handleSearchOsm = useCallback(async () => {
    if (!cityQuery.trim()) return;
    const seq = ++manualTzSeqRef.current;
    setLookingUpZone(false);
    setOsmSearching(true);
    try {
      const results = await searchOnlineOsm(cityQuery.trim());
      if (seq !== manualTzSeqRef.current) return;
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
        setLocationCarriedOver(false);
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
      if (seq !== manualTzSeqRef.current) return;
      showToastRef.current(
        locale === 'ru' ? 'Нет сети для поиска в OSM' : 'Offline: cannot query OSM',
      );
    } finally {
      if (seq === manualTzSeqRef.current) setOsmSearching(false);
    }
  }, [cityQuery, locale]);

  const handleManualCoordsChange = useCallback((nextLat: number, nextLon: number) => {
    const seq = ++manualTzSeqRef.current;
    setOsmSearching(false);
    const clampedLat = Math.max(-90, Math.min(90, nextLat));
    const clampedLon = Math.max(-180, Math.min(180, nextLon));
    setLatitude(clampedLat);
    setLongitude(clampedLon);
    setRegionCode(undefined);
    setElevationMeters(undefined);
    setLocationCarriedOver(false);
    if (Number.isFinite(clampedLat) && Number.isFinite(clampedLon)) {
      setLookingUpZone(true);
      void lookupTimezoneByCoords(clampedLat, clampedLon).then((tz) => {
        if (seq !== manualTzSeqRef.current) return;
        setIanaTimezone(tz || 'UTC');
        if (tz === 'UTC' && !manualOffsetRef.current) setUtcOffsetMinutes(0);
        setLookingUpZone(false);
      });
    }
  }, []);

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
        ...(folder.trim() ? { folder: folder.trim().slice(0, 64) } : {}),
        tags,
        notes,
        presetId: calcConfig.presetId,
        ...(calcConfig.presetId === 'custom' ? { calcConfig } : {}),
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
      folder,
      notes,
      calcConfig,
    ],
  );

  const reLocalizeFamousIfUntouched = useCallback(
    (entry: FamousChartEntry | undefined, nextLocale: Locale) => {
      if (
        entry &&
        !hasUnsavedEdits &&
        (['ru', 'en'] as const).some(
          (language) =>
            currentDraftSignature ===
            makeRecordDraftSignature(famousChartToSavedRecord(entry, language)),
        )
      ) {
        const nextRec = famousChartToSavedRecord(entry, nextLocale);
        setChartName(nextRec.name);
        setLocationName(nextRec.locationName);
        setTagsInput(nextRec.tags.join(', '));
        setNotes(nextRec.notes);
        setSavedDraftSignature(makeRecordDraftSignature(nextRec));
      }
    },
    [hasUnsavedEdits, currentDraftSignature],
  );

  writeDraftRef.current = (opts) => {
    if (!draftHydrated || !hasUnsavedEdits) return false;
    const draft = {
      savedAt: new Date().toISOString(),
      record: buildCurrentRecord(null),
      baseSignature: savedDraftSignature,
      baseUpdatedAt: savedUpdatedAt,
    };
    const written = writeChartDraft(draft);
    if (written && opts?.recovery) writeChartRecoveryDraft(draft);
    return written;
  };

  // Debounced autosave of the active draft. Saving / discarding / switching a
  // chart makes the editor clean and clears the stored draft immediately.
  useEffect(() => {
    void currentDraftSignature;
    void savedDraftSignature;
    void savedUpdatedAt;
    if (!draftHydrated) return;
    if (!hasUnsavedEdits) {
      clearChartDraft();
      return;
    }
    const timer = window.setTimeout(() => {
      writeDraftRef.current();
    }, 350);
    return () => window.clearTimeout(timer);
  }, [draftHydrated, hasUnsavedEdits, currentDraftSignature, savedDraftSignature, savedUpdatedAt]);

  // A tab can close or be hidden before the debounce fires: flush synchronously
  // on pagehide / beforeunload / visibilitychange. beforeunload itself is
  // guarded in App, so the browser shows its unsaved-changes prompt.
  useEffect(() => {
    const flush = () => {
      writeDraftRef.current({ recovery: true });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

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
    syncAutoUtcOffset,
    offsetText,
    setOffsetText,
    offsetFocusedRef,
    isManualOffset,
    setIsManualOffset,
    calcConfig,
    setCalcConfig,
    folder,
    setFolder,
    tagsInput,
    setTagsInput,
    notes,
    setNotes,
    savedDraftSignature,
    setSavedDraftSignature,
    savedUpdatedAt,
    setSavedUpdatedAt,
    locationCarriedOver,
    hasUnsavedEdits,
    currentDraftSignature,
    lookingUpZone,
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
    loadDraftIntoEditor,
    markDraftHydrated,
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
