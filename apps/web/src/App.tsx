import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  STORAGE_SCHEMA_VERSION,
  decodeChartFromHash,
  encodeChartToHash,
  parseJhdFile,
  toAutoLocalDateTime,
  isValidIsoLocalDateTime,
  serializeToJhd,
  type CelestialBody,
  type RashiIndex,
  type SavedChartRecord,
  type TzUncertaintyContext,
} from '@jyotish/core';
import { formatOffsetSeconds } from '@jyotish/geo/format';
import { KNOWLEDGE_COUNTS } from '@jyotish/knowledge/meta';
import {
  buildStandalonePediaUrl,
  decodePediaHash,
  encodePediaHash,
  type PediaRoute,
} from '@jyotish/knowledge/routing';
import type { DetectedYoga, YogaLens } from '@jyotish/rules';
import { Database, Layers, Table2, Timer } from 'lucide-react';
import { ActivityRail } from './components/ActivityRail.tsx';
import { AnalyticsWorkspace } from './components/AnalyticsWorkspace.tsx';
import { AppVersionCard } from './components/AppVersionCard.tsx';
import { BirthDataDrawer } from './components/BirthDataDrawer.tsx';
import { ChartsDbDrawer } from './components/ChartsDbDrawer.tsx';
import { ChartsStage } from './components/ChartsStage.tsx';
import { ChunkErrorBoundary } from './components/ChunkErrorBoundary.tsx';
import { GrahaInspector, type InspectorYogaChip } from './components/GrahaInspector.tsx';
import { MobileTopbar } from './components/MobileTopbar.tsx';
import { PwaInstallModal } from './components/PwaInstallModal.tsx';
import { PwaUpdateBanner } from './components/PwaUpdateBanner.tsx';
import { SensitivityPopover } from './components/SensitivityPopover.tsx';
import { StorageStatusCard } from './components/StorageStatusCard.tsx';
import { TermContextProvider } from './components/TermContext.tsx';
import {
  FAMOUS_CHARTS_COUNT,
  famousChartToSavedRecord,
  matchesFamousQuery,
  type FamousChartCategory,
  type FamousChartEntry,
} from './data/roddenMeta.ts';
import { STARTER_CHARTS_BY_ID } from './data/starterCharts.ts';
import { useChartCalculation } from './hooks/useChartCalculation.ts';
import { useEventTime, NOW_AT_BIRTHPLACE } from './hooks/useEventTime.ts';
import { periodDisplay } from './utils/periodDates.ts';
import { useChartEditor } from './hooks/useChartEditor.ts';
import { useFocusTrap } from './hooks/useFocusTrap.ts';
import { usePwaInstall } from './hooks/usePwaInstall.ts';
import { useStorageHealth } from './hooks/useStorageHealth.ts';
import {
  formatIsoDateForDisplay,
  formatIsoTimeForDisplay,
  getDateFormatSpec,
} from './utils/dateTimeInput.ts';
import { useUiPreferences } from './hooks/useUiPreferences.ts';
import { UI_TEXT } from './i18n/terms.ts';
import { channelTitle } from './services/channel.ts';
import { sharedAppUpdater, type AppUpdateSnapshot } from './services/appUpdater.ts';
import { registerServiceWorkerDeferred } from './services/bootProgress.ts';
import { chartRepository, createChartId, isUntouchedDemoChart } from './services/chartDb.ts';
import { safeCopyText } from './services/clipboard.ts';
import { ensureOfflineCitiesIndexed, lookupTimezoneByCoords } from './services/geoService.ts';
import {
  buildPrintDocumentTitle,
  downloadTextFile,
  formatOffsetStr,
  getLocalTodayDateStr,
  jdToLocalTimeStr,
  makeRecordDraftSignature,
  nowAsJdUt,
  type CenterTab,
  type DbPanelTab,
  type DrawerTab,
  type MobileSection,
  type ToastState,
} from './utils/chartHelpers.ts';

const loadAskAiModal = () =>
  import('./components/AskAiModal.tsx').then((m) => ({ default: m.AskAiModal }));
const loadCalcSettingsModal = () =>
  import('./components/CalcSettingsModal.tsx').then((m) => ({ default: m.CalcSettingsModal }));
const loadPrintSheet = () =>
  import('./components/PrintSheet.tsx').then((m) => ({ default: m.PrintSheet }));
const loadJyotishpediaWorkspace = () =>
  import('./components/JyotishpediaWorkspace.tsx').then((m) => ({
    default: m.JyotishpediaWorkspace,
  }));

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

const DayPanel = lazy(() => import('./components/DayPanel.tsx'));
const AskAiModal = lazy(loadAskAiModal);
const CalcSettingsModal = lazy(loadCalcSettingsModal);
const PrintSheet = lazy(loadPrintSheet);
const JyotishpediaWorkspace = lazy(loadJyotishpediaWorkspace);

export function App() {
  // Navigation, drawer, selection, and modal state
  const [activeDrawer, setActiveDrawer] = useState<DrawerTab>(null);
  const [mobileSlotIdx, setMobileSlotIdx] = useState<0 | 1 | 2 | 3>(0);
  const [centerTab, setCenterTab] = useState<CenterTab>('table');
  const [extraTab, setExtraTab] = useState<'panchanga' | 'yogas' | 'notes'>('panchanga');
  const [mobileSection, setMobileSection] = useState<MobileSection>('charts');
  const [inspectorFirst, setInspectorFirst] = useState(false);
  const [selectedGraha, setGraha] = useState<CelestialBody | null>(null);
  const [inlineOnPhone, setInlineOnPhone] = useState(false);
  const mobileChartButton = useRef<HTMLButtonElement>(null);
  const setSelectedGraha = useCallback((body: CelestialBody | null) => {
    setInlineOnPhone(false);
    setGraha(body);
  }, []);
  const [pinnedYoga, setPinnedYoga] = useState<DetectedYoga | null>(null);
  const [hoveredYoga, setHoveredYoga] = useState<DetectedYoga | null>(null);
  const [yogaLensFilter, setYogaLensFilter] = useState<YogaLens | 'all'>('all');
  const [showChalitCusps, setShowChalitCusps] = useState(false);
  const [timeCorridorMin, setTimeCorridorMin] = useState(5);
  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [initialHashPedia] = useState<PediaRoute | null>(() =>
    typeof window !== 'undefined' ? decodePediaHash(window.location.hash) : null,
  );
  const [pediaOpen, setPediaOpen] = useState(() => Boolean(initialHashPedia));
  const [pediaRoute, setPediaRoute] = useState<PediaRoute>(
    () => initialHashPedia ?? { view: 'glossary' },
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [printReady, setPrintReady] = useState(false);

  // Toast notifications
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback(
    (message: string, opts?: { undoLabel?: string; onUndo?: () => void; ms?: number }) => {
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
    },
    [],
  );

  // Saved charts & famous library state
  const [savedCharts, setSavedCharts] = useState<SavedChartRecord[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [dbView, setDbView] = useState<DbPanelTab>('saved');
  const [dbFilter, setDbFilter] = useState('');
  const [libraryFilter, setLibraryFilter] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<'all' | FamousChartCategory>('all');
  const [libraryOnlyVerified, setLibraryOnlyVerified] = useState(false);
  const [famousLibrary, setFamousLibrary] = useState<readonly FamousChartEntry[] | null>(null);
  const [famousById, setFamousById] =
    useState<ReadonlyMap<string, FamousChartEntry>>(STARTER_CHARTS_BY_ID);
  const [updateSnapshot, setUpdateSnapshot] = useState<AppUpdateSnapshot>(() =>
    sharedAppUpdater.getSnapshot(),
  );

  const jhdInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const deferredTasksStartedRef = useRef(false);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  // UI preferences & responsive layout mode
  const prefs = useUiPreferences(activeDrawer, pediaOpen);
  const anonymize = prefs.hideIdentity;
  const [dayOpen, setDayOpen] = useState(() => prefs.startWithDay && !window.location.hash);
  const showDay = () => {
    setMobileMenuOpen(false);
    if (pediaOpen) closePedia();
    setDayOpen(true);
  };
  const { locale, terminology, layout, effectiveDrawerPinned, pediaPresentation } = prefs;
  const isMobileViewport = layout.isMobileViewport;
  const t = UI_TEXT[locale];

  // Form / birth data editor state
  const [dateValid, setDateValid] = useState(true);
  const [timeValid, setTimeValid] = useState(true);
  const [inspectedHouse, setInspectedHouse] = useState<number | null>(null);
  const [event, setEvent] = useState(NOW_AT_BIRTHPLACE);
  const clearSelection = useCallback(() => {
    setEvent(NOW_AT_BIRTHPLACE);
    setInspectedHouse(null);
    setSelectedGraha(null);
    setPinnedYoga(null);
    setHoveredYoga(null);
  }, [setSelectedGraha]);

  const editor = useChartEditor({
    locale,
    showToast,
    onChartSwitched: clearSelection,
  });

  const toggleIdentity = () => {
    prefs.setHideIdentity(!anonymize);
    if (anonymize) return;
    setDbFilter('');
    setToast(null);
    editor.setCityDropdownOpen(false);
    editor.setCityQuery('');
    if (!prefs.dismissedHints.privacy) {
      showToast(
        t.privacyTip + (locale === 'ru' ? ' Подробнее в ⓘ у имени.' : ' See ⓘ by the name.'),
        {
          undoLabel: locale === 'ru' ? 'Понятно' : 'Got it',
          onUndo: prefs.dismissPrivacy,
          ms: 14000,
        },
      );
    }
  };

  // WASM Swiss Ephemeris calculation + historical TZ + lazy yogas
  const { calcState, tzResolution, zoneFailed, validDate, epheStatus, epheSyncBanner, yogaReport } =
    useChartCalculation({
      subjectKey: editor.activeId + '/' + editor.formResetSeq,
      localDateTimeIso: editor.localDateTimeIso,
      calendar: editor.calendar,
      ianaTimezone: editor.ianaTimezone,
      regionCode: editor.regionCode,
      utcOffsetMinutes: editor.utcOffsetMinutes,
      isManualOffset: editor.isManualOffset,
      onSyncUtcOffset: editor.setUtcOffsetMinutes,
      latitude: editor.latitude,
      longitude: editor.longitude,
      elevationMeters: editor.elevationMeters,
      calcConfig: editor.calcConfig,
      terminology,
    });
  const res = calcState.result;
  const incomplete = !dateValid || !timeValid || !validDate;
  const dirty = editor.hasUnsavedEdits || incomplete;
  const zoneProblem = editor.isManualOffset
    ? null
    : zoneFailed
      ? locale === 'ru'
        ? 'Не удалось проверить часовой пояс. Проверьте смещение UTC.'
        : 'Could not verify the time zone. Check the UTC offset.'
      : tzResolution?.isNonExistentGap
        ? locale === 'ru'
          ? 'При переводе часов такого местного времени не было. Проверьте время или укажите UTC вручную.'
          : 'This time was skipped when clocks moved forward. Check the time or set a fixed UTC offset.'
        : null;
  const saveBlocked = Boolean(
    incomplete || zoneProblem || calcState.loading || editor.lookingUpZone || editor.osmSearching,
  );
  const canExport = Boolean(res && !saveBlocked);
  const draftRef = useRef(editor.currentDraftSignature);
  draftRef.current = editor.currentDraftSignature;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;

  // PWA install & storage protection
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

  // Document lang/title & re-localize active untouched Famous Library chart on locale toggle
  const reLocalizeRef = useRef(editor.reLocalizeFamousIfUntouched);
  reLocalizeRef.current = editor.reLocalizeFamousIfUntouched;
  const famousByIdRef = useRef(famousById);
  famousByIdRef.current = famousById;
  const activeIdRef = useRef(editor.activeId);
  activeIdRef.current = editor.activeId;

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = channelTitle(UI_TEXT[locale].pageTitle, locale);
    reLocalizeRef.current(famousByIdRef.current.get(activeIdRef.current), locale);
  }, [locale]);

  // Lazy-load full 36-chart famous library when DB drawer opens or a non-starter famous chart is present
  useEffect(() => {
    if (famousLibrary) return;
    const needsLibrary =
      activeDrawer === 'db' ||
      (isMobileViewport && mobileSection === 'db') ||
      (editor.activeId.startsWith('famous-') && !STARTER_CHARTS_BY_ID.has(editor.activeId)) ||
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
  }, [famousLibrary, activeDrawer, isMobileViewport, mobileSection, editor.activeId, savedCharts]);

  // App updater & unsaved-edits guard
  useEffect(() => {
    sharedAppUpdater.init();
    return sharedAppUpdater.subscribe(setUpdateSnapshot);
  }, []);

  useEffect(() => {
    sharedAppUpdater.setHasUnsavedEdits(dirty);
  }, [dirty]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // React to #pedia/... hash navigation without disturbing chart hashes
  useEffect(() => {
    const onHashChange = () => {
      const parsed = decodePediaHash(window.location.hash);
      if (parsed) {
        setPediaRoute(parsed);
        setPediaOpen(true);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Seed IndexedDB & decode URL hash chart on mount
  const loadChartRef = useRef(editor.loadChartIntoEditor);
  loadChartRef.current = editor.loadChartIntoEditor;
  const newChartRef = useRef(editor.handleNewChart);
  newChartRef.current = editor.handleNewChart;
  const loadSharedRef = useRef(editor.loadSharedChart);
  loadSharedRef.current = editor.loadSharedChart;

  useEffect(() => {
    let cancelled = false;
    const shared = decodeChartFromHash(window.location.hash);
    if (shared) loadSharedRef.current(shared);
    const initialId = activeIdRef.current;
    chartRepository
      .list()
      .then((list) => {
        if (cancelled) return;
        setStorageError(null);
        setSavedCharts(list);
        if (!shared && !dirtyRef.current && activeIdRef.current === initialId) {
          if (list[0]) loadChartRef.current(list[0]);
          else newChartRef.current();
        }
      })
      .catch((err) => {
        if (!cancelled) setStorageError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Low-priority background tasks AFTER first chart paints & DE441 settles
  const setCitiesIndexingRef = useRef(editor.setCitiesIndexing);
  setCitiesIndexingRef.current = editor.setCitiesIndexing;
  const setCitiesErrorRef = useRef(editor.setCitiesError);
  setCitiesErrorRef.current = editor.setCitiesError;

  useEffect(() => {
    if (!res || deferredTasksStartedRef.current) return;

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
            setCitiesIndexingRef.current(false);
            setCitiesErrorRef.current(null);
          })
          .catch((err) => {
            const msg = err instanceof Error ? err.message : String(err);
            console.warn('[geo] Offline cities indexing failed:', msg);
            setCitiesIndexingRef.current(false);
            setCitiesErrorRef.current(msg);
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
  }, [res, epheStatus.status]);

  // Escape dismissal for desktop unpinned drawer, mobile menu, and mobile inspector bottom sheet
  useEffect(() => {
    if (!activeDrawer || effectiveDrawerPinned) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveDrawer(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, effectiveDrawerPinned]);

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

  const mobileSheetOpen = Boolean(
    res &&
      selectedGraha &&
      isMobileViewport &&
      !pediaOpen &&
      !inlineOnPhone &&
      !(layout.isMobileLandscape && mobileSection === 'charts'),
  );
  useFocusTrap(mobileSheetRef, mobileSheetOpen);

  useEffect(() => {
    if (!mobileSheetOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedGraha(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileSheetOpen, setSelectedGraha]);

  // Tick at the start of the minute shown in the event field. On returning
  // to a suspended tab, recalculate immediately and resynchronise the timer.
  const [nowJd, setNowJd] = useState(() => nowAsJdUt());
  useEffect(() => {
    let timer: number;
    const sync = () => {
      window.clearTimeout(timer);
      if (document.visibilityState === 'hidden') return;
      setNowJd(nowAsJdUt());
      timer = window.setTimeout(sync, 60000 - (Date.now() % 60000) + 10);
    };
    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, []);

  const eventClock = useEventTime(event, editor, nowJd);
  const formatPeriod = useMemo(
    () =>
      periodDisplay(
        locale,
        prefs.effectiveDateFormatId,
        prefs.effectiveClockFormat,
        eventClock.offset ?? editor.utcOffsetMinutes,
      ),
    [
      locale,
      prefs.effectiveDateFormatId,
      prefs.effectiveClockFormat,
      eventClock.offset,
      editor.utcOffsetMinutes,
    ],
  );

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

  // Keep the planet highlighted while making the whole chart visible. The
  // same inspector stays available immediately below the chart on phones.
  const returnToMobileChart = useCallback(() => {
    setInlineOnPhone(true);
    switchMobileSection('charts');
    window.requestAnimationFrame(() => mobileChartButton.current?.focus({ preventScroll: true }));
  }, [switchMobileSection]);

  // CRUD, import/export & share handlers
  const handleSaveChart = async (): Promise<boolean> => {
    if (saveBlocked) {
      showToast(
        zoneProblem ??
          (incomplete
            ? locale === 'ru'
              ? 'Проверьте дату и время рождения'
              : 'Check the birth date and time'
            : locale === 'ru'
              ? 'Расчёт ещё не завершён'
              : 'Calculation is still in progress'),
      );
      return false;
    }
    try {
      const saved = await chartRepository.save(editor.buildCurrentRecord(tzResolution));
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      if (activeIdRef.current === saved.id) {
        if (!editor.chartName.trim() && draftRef.current === editor.currentDraftSignature)
          editor.setChartName(saved.name);
        editor.setSavedDraftSignature(makeRecordDraftSignature(saved));
      }
      showToast(
        anonymize
          ? locale === 'ru'
            ? 'Карта сохранена локально'
            : 'Chart saved locally'
          : locale === 'ru'
            ? `Карта «${saved.name}» сохранена локально`
            : `Saved "${saved.name}" locally`,
      );
      return draftRef.current === editor.currentDraftSignature;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      showToast(
        locale === 'ru' ? `Не удалось сохранить карту: ${msg}` : `Failed to save chart: ${msg}`,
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
      showToast(locale === 'ru' ? 'Установлена последняя версия Jyotish' : 'Jyotish is up to date');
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
      showToast(anonymize ? t.addedToMyChartsToast : `${t.addedToMyChartsToast}: «${saved.name}»`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setStorageError(msg);
      showToast(msg, { ms: 5000 });
    }
  };

  const canLeaveChart = () =>
    !dirtyRef.current ||
    window.confirm(
      locale === 'ru'
        ? 'В текущей карте есть несохранённые изменения. Продолжить без сохранения?'
        : 'The current chart has unsaved changes. Continue without saving?',
    );

  const openSavedChart = (record: SavedChartRecord) => {
    if (record.id !== editor.activeId) {
      if (!canLeaveChart()) return;
      editor.loadChartIntoEditor(record);
    }
    switchMobileSection('charts');
    if (!effectiveDrawerPinned) setActiveDrawer(null);
  };

  const handleOpenFamousChart = (entry: FamousChartEntry) => {
    if (!canLeaveChart()) return;
    const existingSaved = savedCharts.find((c) => c.id === entry.id);
    if (existingSaved && !isUntouchedDemoChart(existingSaved)) {
      editor.loadChartIntoEditor(existingSaved);
    } else {
      editor.loadChartIntoEditor(famousChartToSavedRecord(entry, locale));
    }
    switchMobileSection('charts');
    if (!effectiveDrawerPinned) setActiveDrawer(null);
  };

  const handleDeleteChart = async (rec: SavedChartRecord) => {
    if (rec.id === editor.activeId && !canLeaveChart()) return;
    try {
      await chartRepository.softDelete(rec.id);
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      if (rec.id === activeIdRef.current && draftRef.current === editor.currentDraftSignature) {
        if (list[0]) editor.loadChartIntoEditor(list[0]);
        else editor.handleNewChart();
      }
      showToast(anonymize ? t.deletedToast : `${t.deletedToast}: «${rec.name}»`, {
        undoLabel: t.undo,
        ms: 5200,
        onUndo: () => {
          void (async () => {
            try {
              await chartRepository.restore(rec);
              const refreshed = await chartRepository.list();
              setSavedCharts(refreshed);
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
        presetId: editor.calcConfig.presetId,
        ...(editor.calcConfig.presetId === 'custom' ? { calcConfig: editor.calcConfig } : {}),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const saved = await chartRepository.save(rec);
      const list = await chartRepository.list();
      setSavedCharts(list);
      const keptDraft = dirtyRef.current || draftRef.current !== editor.currentDraftSignature;
      if (!keptDraft) editor.loadChartIntoEditor(saved);
      showToast(
        keptDraft
          ? locale === 'ru'
            ? 'Карта добавлена в базу. Черновик остался открыт.'
            : 'Chart imported. Your draft is still open.'
          : locale === 'ru'
            ? 'Карта из .jhd открыта'
            : 'Opened .jhd chart',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'JHD parse error');
    }
  };

  const handleExportJhd = () => {
    if (saveBlocked) return;
    const portable = toAutoLocalDateTime(editor.localDateTimeIso, editor.calendar);
    if (!isValidIsoLocalDateTime(portable)) {
      showToast(locale === 'ru' ? 'Дата вне диапазона .jhd' : 'Date is outside the .jhd range');
      return;
    }
    const jhd = serializeToJhd({
      calendar: editor.calendar,
      localDateTime: editor.localDateTimeIso,
      utcOffsetMinutes: editor.utcOffsetMinutes,
      coordinates: {
        latitude: editor.latitude,
        longitude: editor.longitude,
        ...(editor.elevationMeters !== undefined
          ? { elevationMeters: editor.elevationMeters }
          : {}),
      },
      hideIdentity: anonymize,
      locationName: editor.locationName,
      ...(editor.countryCode && !anonymize ? { countryName: editor.countryCode } : {}),
    });
    const safeName = (anonymize ? 'native' : editor.chartName).replace(
      /[^a-zA-Zа-яА-ЯёЁ0-9_-]+/g,
      '_',
    );
    downloadTextFile(`${safeName}.jhd`, jhd);
    if (portable !== editor.localDateTimeIso) {
      showToast(
        (locale === 'ru' ? 'Дата для календаря .jhd · ' : 'Date in the .jhd calendar · ') +
          portable.slice(0, 10),
      );
    }
  };

  const handleExportJson = async () => {
    if (
      anonymize &&
      !window.confirm(
        locale === 'ru'
          ? 'Полная резервная копия включает имена, места и заметки всех сохранённых карт. Скачать её на это устройство?'
          : 'A full backup includes names, places and notes for all saved charts. Download it to this device?',
      )
    )
      return;
    try {
      const json = await chartRepository.exportJson();
      downloadTextFile(
        `jyotish-backup-${getLocalTodayDateStr()}.json`,
        json,
        'application/json;charset=utf-8',
      );
      storageHealth.recordBackupExport();
      showToast(locale === 'ru' ? 'JSON-бэкап карт сохранён' : 'JSON chart backup downloaded');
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
      const text = await file.text();
      const result = await chartRepository.importJson(
        text,
        locale,
        dirtyRef.current ? activeIdRef.current : undefined,
      );
      const list = await chartRepository.list();
      setStorageError(null);
      setSavedCharts(list);
      storageHealth.recordBackupImport(hadOwnBefore);

      const updatedActive = result.records.find((r) => r.id === editor.activeId);
      if (!dirtyRef.current && draftRef.current === editor.currentDraftSignature) {
        const next = updatedActive ?? (!hadOwnBefore ? result.records[0] : undefined);
        if (next) editor.loadChartIntoEditor(next);
      }

      const details =
        locale === 'ru'
          ? [
              result.added > 0 ? `новых: ${result.added}` : '',
              result.copies > 0 ? `из них отдельных копий: ${result.copies}` : '',
              result.updated > 0 ? `обновлено: ${result.updated}` : '',
              result.skipped > 0 ? `пропущено: ${result.skipped}` : '',
            ]
              .filter(Boolean)
              .join(', ')
          : [
              result.added > 0 ? `${result.added} added` : '',
              result.copies > 0 ? `including ${result.copies} separate copies` : '',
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
      showToast(locale === 'ru' ? 'Защита от автоочистки включена' : 'Persistent storage enabled');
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
        if (outcome === null) setInstallModalOpen(true);
      });
      return;
    }
    setInstallModalOpen(true);
  };

  const handleShareLink = async () => {
    if (!canExport) return;
    const hash = encodeChartToHash(editor.buildCurrentRecord(tzResolution), anonymize, locale);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    const ok = await safeCopyText(url);
    showToast(ok ? t.copiedLinkToast : t.clipboardErrorToast);
  };

  const handlePrint = () => {
    if (!canExport) return;
    const triggerPrint = () => {
      const prevTitle = document.title;
      document.title = buildPrintDocumentTitle(
        displayChartTitle,
        editor.birthDate,
        anonymize,
        locale,
      );
      window.print();
      window.setTimeout(() => {
        if (document.title !== prevTitle) {
          document.title = channelTitle(UI_TEXT[locale].pageTitle, locale);
        }
      }, 300);
    };

    if (printReady) {
      triggerPrint();
      return;
    }
    void loadPrintSheet()
      .then(() => {
        setPrintReady(true);
        window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => triggerPrint());
        });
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

  // Derived values for charts, yogas, TZ summary, and DB filters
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

  const activeChartKnowledgeIds = useMemo<ReadonlySet<string>>(() => {
    const ids = new Set<string>();
    if (yogaReport) {
      for (const y of yogaReport.all) {
        ids.add(y.knowledgeId);
      }
    }
    if (res && res.planetaryWars.length > 0) {
      ids.add('status.graha_yuddha');
    }
    return ids;
  }, [yogaReport, res]);

  const openPedia = useCallback(
    (target?: string | PediaRoute) => {
      if (typeof target === 'string') {
        setPediaRoute({ view: 'glossary', termId: target });
      } else if (target) {
        setPediaRoute(target);
      }
      if (pediaPresentation === 'workspace') {
        setActiveDrawer(null);
      }
      setPediaOpen(true);
    },
    [pediaPresentation],
  );

  const closePedia = useCallback(() => {
    setPediaOpen(false);
    if (decodePediaHash(window.location.hash)) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    }
  }, []);

  const togglePediaFromRail = useCallback(() => {
    if (pediaOpen) {
      closePedia();
      return;
    }
    if (pediaPresentation === 'workspace') {
      setActiveDrawer(null);
    }
    setPediaOpen(true);
  }, [pediaOpen, closePedia, pediaPresentation]);

  const handleTogglePediaDock = useCallback(() => {
    prefs.setPediaDockMode(pediaPresentation === 'docked' ? 'workspace' : 'docked');
  }, [pediaPresentation, prefs.setPediaDockMode]);

  const handleCopyPediaLink = useCallback(
    async (target: PediaRoute) => {
      const url = `${window.location.origin}${window.location.pathname}${encodePediaHash(target)}`;
      const ok = await safeCopyText(url);
      showToast(
        ok
          ? locale === 'ru'
            ? 'Ссылка на раздел Джйотишпедии скопирована'
            : 'Jyotishpedia link copied'
          : t.clipboardErrorToast,
      );
    },
    [locale, showToast, t.clipboardErrorToast],
  );

  const handleOpenPediaPopout = useCallback(
    (target: PediaRoute) => {
      const url = buildStandalonePediaUrl(window.location.origin, window.location.pathname, target);
      const win = window.open(
        url,
        'jyotishpedia_reader',
        'width=1160,height=820,resizable=yes,scrollbars=yes',
      );
      if (win) {
        win.focus();
        closePedia();
      } else {
        showToast(
          locale === 'ru'
            ? 'Браузер заблокировал всплывающее окно — разрешите открытие окон или скопируйте ссылку'
            : 'Browser blocked the pop-out window — allow pop-ups or copy the direct link',
          { ms: 4800 },
        );
      }
    },
    [locale, showToast, closePedia],
  );

  const handleShowYogaOnChart = useCallback(
    (yoga: DetectedYoga) => {
      setPinnedYoga(yoga);
      setHoveredYoga(null);
      const existingSlot = prefs.chartSlots.findIndex((s) => s === yoga.lens);
      if (existingSlot >= 0) {
        if (isMobileViewport) {
          setMobileSlotIdx(existingSlot as 0 | 1 | 2 | 3);
        }
      } else {
        prefs.setChartSlot(3, yoga.lens);
        if (isMobileViewport) setMobileSlotIdx(3);
      }
      if (isMobileViewport) {
        setSelectedGraha(null);
        switchMobileSection('charts');
      }
    },
    [prefs.chartSlots, prefs.setChartSlot, isMobileViewport, switchMobileSection, setSelectedGraha],
  );

  const selectedGrahaYogaChips = useMemo<InspectorYogaChip[]>(() => {
    if (!selectedGraha || !yogaReport) return [];
    return yogaReport.all
      .filter((y) => y.grahas.includes(selectedGraha))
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

  const displayChartTitle = anonymize ? t.nativeAnon : editor.chartName;
  const displayPlace = anonymize ? '' : editor.locationName;
  const chartDate = formatIsoDateForDisplay(
    editor.birthDate,
    getDateFormatSpec(prefs.effectiveDateFormatId, locale),
  );
  const clock = formatIsoTimeForDisplay(editor.birthTime, prefs.effectiveClockFormat, true);
  const chartTime =
    prefs.effectiveClockFormat === '12h' ? `${clock.text} ${clock.meridiem}` : clock.text;
  const timeSuffix = ` (${editor.birthTime.slice(0, 5)})`;
  const chartHeading =
    editor.activeId.startsWith('famous-') && displayChartTitle.endsWith(timeSuffix)
      ? displayChartTitle.slice(0, -timeSuffix.length)
      : displayChartTitle || t.unnamed;

  // Keep PDF filename clean and privacy-safe even when invoked directly via Cmd+P / Ctrl+P
  useEffect(() => {
    const onBeforePrint = () => {
      document.title = buildPrintDocumentTitle(
        displayChartTitle,
        editor.birthDate,
        anonymize,
        locale,
      );
    };
    const onAfterPrint = () => {
      document.title = channelTitle(UI_TEXT[locale].pageTitle, locale);
    };
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [displayChartTitle, editor.birthDate, anonymize, locale]);

  const filteredSaved = useMemo(() => {
    const q = dbFilter.trim().toLowerCase();
    if (!q) return savedCharts;
    return savedCharts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.locationName.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q) ||
        c.tags.some((tag) => tag.toLowerCase().includes(q)),
    );
  }, [savedCharts, dbFilter]);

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

  const sunriseStr = res
    ? jdToLocalTimeStr(res.sunRiseSet.sunriseJdUt, editor.utcOffsetMinutes)
    : '—';
  const sunsetStr = res
    ? jdToLocalTimeStr(res.sunRiseSet.sunsetJdUt, editor.utcOffsetMinutes)
    : '—';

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
    if (editor.isManualOffset) {
      return ru
        ? `Задано вручную (${formatOffsetStr(editor.utcOffsetMinutes)})`
        : `Manual (${formatOffsetStr(editor.utcOffsetMinutes)})`;
    }
    if (!tzResolution) return undefined;
    if (tzResolution.isAmbiguousDst) {
      return ru ? 'Неоднозначный час перевода стрелок' : 'Ambiguous fall-back DST hour';
    }
    if (tzResolution.isNonExistentGap) {
      return ru ? 'Пропущенный час перевода стрелок' : 'Spring-forward DST gap';
    }
    if (tzResolution.sourceType === 'regional_override') {
      return ru
        ? `Уточнено: ${tzResolution.sourceLabelRu}`
        : `Regional: ${tzResolution.sourceLabelEn}`;
    }
    if (tzResolution.sourceType === 'city_lmt') {
      return ru ? 'LMT по долготе города' : 'City longitude LMT';
    }
    const abbrPart = tzResolution.abbr ? `${tzResolution.abbr} · ` : '';
    if (tzResolution.dstSaveSeconds !== 0) {
      const stdStr = formatOffsetSeconds(tzResolution.stdOffsetSeconds, false);
      const dstStr = formatOffsetSeconds(tzResolution.dstSaveSeconds, false);
      return ru
        ? `${abbrPart}${stdStr} + летнее ${dstStr}`
        : `${abbrPart}${stdStr} + DST ${dstStr}`;
    }
    return ru ? `${abbrPart}стандартный пояс` : `${abbrPart}standard offset`;
  }, [editor.isManualOffset, editor.utcOffsetMinutes, tzResolution, locale]);

  const tzUncertainty = useMemo<TzUncertaintyContext | undefined>(() => {
    if (!tzResolution) return undefined;
    const otherTzAlt = tzResolution.alternatives?.find(
      (a) => Math.abs(a.utcOffsetMinutes - editor.utcOffsetMinutes) >= 1,
    );
    return {
      isAmbiguousDst: tzResolution.isAmbiguousDst,
      hasAlternatives: Boolean(tzResolution.alternatives?.length),
      isRegionalOverride: tzResolution.sourceType === 'regional_override',
      currentOffsetMinutes: editor.utcOffsetMinutes,
      ...(otherTzAlt
        ? {
            alternativeOffsetMinutes: otherTzAlt.utcOffsetMinutes,
            alternativeLabelRu: otherTzAlt.labelRu,
            alternativeLabelEn: otherTzAlt.labelEn,
          }
        : {}),
    };
  }, [tzResolution, editor.utcOffsetMinutes]);

  const tableHintKey =
    prefs.tableView === 'vargas'
      ? 'vargas'
      : prefs.tableView === 'houses'
        ? 'houses'
        : prefs.tableView === 'chakra'
          ? 'nakshatras'
          : prefs.tableView === 'ashtakavarga'
            ? 'ashtakavarga'
            : 'positions';
  const sensitivityBadge = useMemo(() => {
    if (incomplete || zoneProblem) {
      const label = incomplete
        ? locale === 'ru'
          ? 'Проверить дату и время'
          : 'Check date and time'
        : locale === 'ru'
          ? 'Проверить UTC'
          : 'Check UTC';
      return (
        <button
          type="button"
          className="btn"
          style={{ color: 'var(--malefic)' }}
          title={zoneProblem ?? label}
          onClick={() => (isMobileViewport ? switchMobileSection('db') : setActiveDrawer('input'))}
        >
          {label}
        </button>
      );
    }
    if (!res) return null;
    return (
      <SensitivityPopover
        sensitivity={res.sensitivity}
        corridorMinutes={timeCorridorMin}
        onChangeCorridor={setTimeCorridorMin}
        tzUncertainty={tzUncertainty}
        locale={locale}
        terminology={terminology}
      />
    );
  }, [
    res,
    tzUncertainty,
    timeCorridorMin,
    locale,
    terminology,
    incomplete,
    zoneProblem,
    isMobileViewport,
    switchMobileSection,
  ]);

  const termContextValue = useMemo(
    () => ({
      locale,
      terminology,
      termHints: prefs.termHints,
      openPedia,
      selectGraha: setSelectedGraha,
    }),
    [locale, terminology, prefs.termHints, openPedia, setSelectedGraha],
  );

  const isPediaDocked = pediaOpen && pediaPresentation === 'docked';
  const isPediaFullscreen = pediaOpen && pediaPresentation === 'workspace';
  const isPediaMobileScreen = pediaOpen && pediaPresentation === 'mobile-screen';

  const renderPediaWorkspace = (presentation: 'mobile-screen' | 'workspace' | 'docked') => (
    <ChunkErrorBoundary
      modal={presentation === 'mobile-screen'}
      locale={locale}
      onReloadApp={() => void sharedAppUpdater.applyUpdate()}
      onDismiss={closePedia}
    >
      <Suspense
        fallback={
          <div
            className={`pedia-shell presentation-${presentation}`}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--muted)',
              fontSize: 13.5,
            }}
          >
            {locale === 'ru' ? 'Загрузка Джйотишпедии…' : 'Loading Jyotishpedia…'}
          </div>
        }
      >
        <JyotishpediaWorkspace
          route={pediaRoute}
          returnToDay={dayOpen}
          onNavigate={setPediaRoute}
          onClose={() => {
            closePedia();
            if (isPediaMobileScreen && !dayOpen) returnToMobileChart();
          }}
          presentation={presentation}
          locale={locale}
          terminology={terminology}
          canDockPedia={layout.canDockPedia}
          onToggleDock={handleTogglePediaDock}
          onOpenPopout={handleOpenPediaPopout}
          onCopyLink={(r) => void handleCopyPediaLink(r)}
          onToast={(msg) => showToast(msg)}
          readingMode={prefs.pediaReadingMode}
          onChangeReadingMode={prefs.setPediaReadingMode}
          sanskritScript={prefs.pediaSanskritScript}
          onChangeSanskritScript={prefs.setPediaSanskritScript}
          fontScale={prefs.pediaFontScale}
          onChangeFontScale={prefs.setPediaFontScale}
          activeChartKnowledgeIds={activeChartKnowledgeIds}
          activeChartTitle={displayChartTitle}
        />
      </Suspense>
    </ChunkErrorBoundary>
  );

  const bookmarks = !anonymize && prefs.pinnedCharts.some((id) => savedChartIds.has(id)) && (
    <nav
      className="chart-bookmarks no-print"
      aria-label={locale === 'ru' ? 'Закладки' : 'Bookmarked charts'}
    >
      {prefs.pinnedCharts.map((id) => {
        const record = savedCharts.find((c) => c.id === id);
        if (!record) return null;
        return (
          <div key={id} className={id === editor.activeId ? 'current' : ''}>
            <button
              type="button"
              aria-current={id === editor.activeId ? 'page' : undefined}
              title={record.name + ' · ' + record.localDateTime.replace('T', ' ')}
              onClick={() => openSavedChart(record)}
            >
              {record.name}
            </button>
            <button
              type="button"
              title={locale === 'ru' ? 'Убрать из закладок' : 'Remove bookmark'}
              aria-label={
                (locale === 'ru' ? 'Убрать из закладок · ' : 'Remove bookmark · ') + record.name
              }
              onClick={() => prefs.toggleChartPin(id)}
            >
              ×
            </button>
          </div>
        );
      })}
    </nav>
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

        {/* MOBILE-ONLY TOP BAR */}
        {dayOpen && (
          <ChunkErrorBoundary
            modal
            locale={locale}
            onDismiss={() => setDayOpen(false)}
            onReloadApp={() => window.location.reload()}
          >
            <Suspense fallback={null}>
              <DayPanel
                locale={locale}
                config={editor.calcConfig}
                ephe={epheStatus.status}
                terminology={terminology}
                dateFormatId={prefs.effectiveDateFormatId}
                suspended={pediaOpen}
                city={prefs.dayCity}
                onCity={prefs.setDayCity}
                auto={prefs.startWithDay}
                onAuto={prefs.setStartWithDay}
                onClose={() => setDayOpen(false)}
              />
            </Suspense>
          </ChunkErrorBoundary>
        )}
        <MobileTopbar
          onDay={showDay}
          onPlain={() => {
            prefs.setTableView('plain');
            switchMobileSection('table', 'table');
          }}
          mobileSection={mobileSection}
          displayChartTitle={chartHeading}
          birthDate={chartDate}
          birthTime={chartTime}
          utcOffsetMinutes={editor.utcOffsetMinutes}
          displayPlace={displayPlace}
          landscapeBadge={layout.isMobileLandscape ? sensitivityBadge : null}
          hasChart={canExport}
          mobileMenuOpen={mobileMenuOpen}
          onToggleMobileMenu={() => setMobileMenuOpen((o) => !o)}
          onCloseMobileMenu={() => setMobileMenuOpen(false)}
          locale={locale}
          onChangeLocale={prefs.setLocale}
          terminology={terminology}
          onChangeTerminology={prefs.setTerminology}
          retroStyle={prefs.retroStyle}
          onChangeRetroStyle={prefs.setRetroStyle}
          theme={prefs.theme}
          onToggleTheme={() => prefs.setTheme((th) => (th === 'paper' ? 'graphite' : 'paper'))}
          anonymize={anonymize}
          onToggleAnonymize={toggleIdentity}
          updateSnapshot={updateSnapshot}
          canShowInstallGuide={pwaInstall.canShowInstallGuide}
          platform={pwaInstall.platform}
          onOpenAi={() => setAiModalOpen(true)}
          onOpenPedia={() => openPedia()}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onShareLink={() => void handleShareLink()}
          onOpenInstall={handleOpenInstall}
          onPrint={handlePrint}
        />

        {/* DEDICATED PRINT-ONLY A4 SUMMARY */}
        {res && canExport && printReady && (
          <ChunkErrorBoundary
            locale={locale}
            onReloadApp={() => void sharedAppUpdater.applyUpdate()}
          >
            <Suspense fallback={null}>
              <PrintSheet
                chart={res}
                title={displayChartTitle}
                birthDate={editor.birthDate}
                birthTime={editor.birthTime}
                calendar={editor.calendar}
                offsetStr={formatOffsetStr(editor.utcOffsetMinutes)}
                placeStr={displayPlace}
                anonymize={anonymize}
                chartSlots={prefs.chartSlots}
                chartStyle={prefs.chartStyle}
                retroStyle={prefs.retroStyle}
                layers={prefs.layers}
                locale={locale}
                terminology={terminology}
                nowJdUt={nowJd}
                sunriseStr={sunriseStr}
                sunsetStr={sunsetStr}
                yogaReport={yogaReport}
                yogaCountByLensSign={yogaCountByLensSign}
                notes={editor.notes}
                timeCorridorMin={timeCorridorMin}
                tzUncertainty={tzUncertainty}
                showChalitCusps={showChalitCusps}
              />
            </Suspense>
          </ChunkErrorBoundary>
        )}

        {/* MAIN ADAPTIVE WORKSPACE */}
        <div
          data-layout-mode={layout.mode}
          style={
            isPediaDocked
              ? ({ '--pedia-dock-w': `${layout.pediaDockWidth}px` } as CSSProperties)
              : undefined
          }
          inert={isPediaMobileScreen}
          className={`workspace no-print ${
            layout.effectivePanorama ? 'layout-panorama' : 'layout-2x2'
          } ${layout.splitAnalytics ? 'analytics-split' : ''} ${
            effectiveDrawerPinned ? 'drawer-pinned' : ''
          } ${isPediaDocked ? 'pedia-docked' : ''} ${isPediaFullscreen ? 'pedia-fullscreen' : ''}`}
          onClick={() => {
            if (mobileMenuOpen) setMobileMenuOpen(false);
          }}
        >
          <ActivityRail
            onDay={showDay}
            locale={locale}
            activeDrawer={activeDrawer}
            onToggleDrawer={(tab) => {
              setDayOpen(false);
              if (isPediaFullscreen) closePedia();
              setActiveDrawer((d) => (d === tab ? null : tab));
            }}
            savedChartsCount={savedCharts.length}
            hasDbAttentionDot={Boolean(storageHealth.showReminder || storageError)}
            onNewChart={() => {
              setDayOpen(false);
              if (isPediaFullscreen) closePedia();
              if (!canLeaveChart()) return;
              editor.handleNewChart();
              setActiveDrawer('input');
            }}
            hasChart={canExport}
            onOpenAi={() => setAiModalOpen(true)}
            anonymize={anonymize}
            onToggleAnonymize={toggleIdentity}
            onShareLink={() => void handleShareLink()}
            onPrint={handlePrint}
            canToggleDesktopLayout={layout.canToggleDesktopLayout}
            desktopLayout={prefs.desktopLayout}
            onToggleDesktopLayout={() =>
              prefs.setDesktopLayout((m) => (m === 'studio' ? 'panorama' : 'studio'))
            }
            onChart={() => {
              setDayOpen(false);
              closePedia();
              setActiveDrawer(null);
            }}
            pediaOpen={pediaOpen}
            onOpenPedia={togglePediaFromRail}
            isCustomPreset={editor.calcConfig.presetId === 'custom'}
            updateSnapshot={updateSnapshot}
            onOpenSettings={() => setSettingsModalOpen(true)}
            {...(calcState.version !== undefined ? { calcVersion: calcState.version } : {})}
            {...(calcState.computeMs !== undefined ? { computeMs: calcState.computeMs } : {})}
          />

          {activeDrawer && !effectiveDrawerPinned && (
            <div
              className="drawer-backdrop desktop-only"
              onClick={() => setActiveDrawer(null)}
              aria-hidden="true"
            />
          )}

          <aside
            className={`sidebar-col ${mobileSection !== 'db' ? 'mobile-hide' : ''} ${
              activeDrawer
                ? effectiveDrawerPinned
                  ? 'drawer-pinned-open'
                  : 'drawer-overlay-open'
                : 'desktop-closed'
            }`}
          >
            {(isMobileViewport || activeDrawer === 'input' || incomplete) && (
              <BirthDataDrawer
                locale={locale}
                isMobileViewport={isMobileViewport}
                canPinDrawer={layout.canPinDrawer}
                drawerPinned={prefs.drawerPinned}
                onTogglePinDrawer={() => prefs.setDrawerPinned((p) => !p)}
                onCloseDrawer={() => setActiveDrawer(null)}
                onNewChart={() => {
                  if (canLeaveChart()) editor.handleNewChart();
                }}
                anonymize={anonymize}
                onShowIdentity={toggleIdentity}
                displayChartTitle={displayChartTitle}
                activeId={editor.activeId}
                formResetSeq={editor.formResetSeq}
                hidden={!isMobileViewport && activeDrawer !== 'input'}
                onDateValidity={setDateValid}
                onTimeValidity={setTimeValid}
                saveBlocked={saveBlocked}
                zoneProblem={zoneProblem}
                chartName={editor.chartName}
                onChangeChartName={editor.setChartName}
                birthDate={editor.birthDate}
                onChangeBirthDate={editor.setBirthDate}
                birthTime={editor.birthTime}
                onChangeBirthTime={editor.setBirthTime}
                birthYear={editor.birthYear}
                calendar={editor.calendar}
                onChangeCalendar={editor.setCalendar}
                effectiveDateFormatId={prefs.effectiveDateFormatId}
                effectiveClockFormat={prefs.effectiveClockFormat}
                onCycleEnDateFormat={prefs.handleCycleEnDateFormat}
                onToggleClockFormat={prefs.handleToggleClockFormat}
                locationName={editor.locationName}
                regionCode={editor.regionCode}
                latitude={editor.latitude}
                longitude={editor.longitude}
                latText={editor.latText}
                onChangeLatText={editor.setLatText}
                lonText={editor.lonText}
                onChangeLonText={editor.setLonText}
                latFocusedRef={editor.latFocusedRef}
                lonFocusedRef={editor.lonFocusedRef}
                onManualCoordsChange={editor.handleManualCoordsChange}
                ianaTimezone={editor.ianaTimezone}
                utcOffsetMinutes={editor.utcOffsetMinutes}
                onChangeUtcOffsetMinutes={editor.setUtcOffsetMinutes}
                offsetText={editor.offsetText}
                onChangeOffsetText={editor.setOffsetText}
                offsetFocusedRef={editor.offsetFocusedRef}
                isManualOffset={editor.isManualOffset}
                onChangeIsManualOffset={editor.setIsManualOffset}
                tzResolution={tzResolution}
                tzCompactSummary={
                  anonymize && !editor.isManualOffset ? undefined : tzCompactSummary
                }
                tzExplanation={tzExplanation}
                tzSourceLabel={tzSourceLabel}
                cityQuery={editor.cityQuery}
                onChangeCityQuery={editor.setCityQuery}
                cityResults={editor.cityResults}
                cityDropdownOpen={editor.cityDropdownOpen}
                onChangeCityDropdownOpen={editor.setCityDropdownOpen}
                cityActiveIdx={editor.cityActiveIdx}
                onChangeCityActiveIdx={editor.setCityActiveIdx}
                citiesIndexing={editor.citiesIndexing}
                citiesError={editor.citiesError}
                onRetryCitiesIndex={editor.retryCitiesIndex}
                osmSearching={editor.osmSearching}
                onSelectCity={editor.handleSelectCity}
                onSearchOsm={() => void editor.handleSearchOsm()}
                onScheduleCloseCityDropdown={editor.scheduleCloseCityDropdown}
                tagsInput={editor.tagsInput}
                onChangeTagsInput={editor.setTagsInput}
                onSaveChart={() => void handleSaveChart()}
                onExportJhd={handleExportJhd}
              />
            )}

            {(isMobileViewport || activeDrawer === 'db') && (
              <ChartsDbDrawer
                clockFormat={prefs.effectiveClockFormat}
                dateFormat={prefs.effectiveDateFormatId}
                locale={locale}
                terminology={terminology}
                canPinDrawer={layout.canPinDrawer}
                drawerPinned={prefs.drawerPinned}
                onTogglePinDrawer={() => prefs.setDrawerPinned((p) => !p)}
                onCloseDrawer={() => setActiveDrawer(null)}
                dbView={dbView}
                onChangeDbView={setDbView}
                anonymize={anonymize}
                activeId={editor.activeId}
                savedCharts={savedCharts}
                filteredSaved={anonymize ? savedCharts : filteredSaved}
                savedChartIds={savedChartIds}
                dbFilter={dbFilter}
                onChangeDbFilter={setDbFilter}
                famousLibrary={famousLibrary}
                famousById={famousById}
                filteredLibrary={filteredLibrary}
                libraryFilter={libraryFilter}
                onChangeLibraryFilter={setLibraryFilter}
                libraryCategory={libraryCategory}
                onChangeLibraryCategory={setLibraryCategory}
                libraryOnlyVerified={libraryOnlyVerified}
                onToggleLibraryOnlyVerified={() => setLibraryOnlyVerified((v) => !v)}
                storageStatus={storageHealth.status}
                standalone={pwaInstall.standalone}
                canNativeInstall={pwaInstall.canNativeInstall}
                canShowInstallGuide={pwaInstall.canShowInstallGuide}
                ownChartsCount={storageHealth.ownCount}
                unbackedCount={storageHealth.unbackedCount}
                lastBackupAt={storageHealth.lastBackupAt}
                onRequestStorageProtection={() => void handleRequestStorageProtection()}
                onOpenInstall={handleOpenInstall}
                onImportJhdClick={() => jhdInputRef.current?.click()}
                onExportJson={() => void handleExportJson()}
                onImportJsonClick={() => jsonInputRef.current?.click()}
                pinnedCharts={prefs.pinnedCharts}
                onToggleChartPin={prefs.toggleChartPin}
                onSelectSavedChart={openSavedChart}
                onDeleteChart={(c) => void handleDeleteChart(c)}
                onOpenFamousChart={handleOpenFamousChart}
                onSaveFamousToMyCharts={(entry) => void handleSaveFamousToMyCharts(entry)}
              />
            )}
          </aside>

          {/* CENTERED ADAPTIVE WORKSPACE CANVAS */}
          <div className="workspace-canvas" hidden={isPediaFullscreen}>
            <ChartsStage
              bookmarks={bookmarks}
              mobileSection={mobileSection}
              isMobileViewport={isMobileViewport}
              utcOffsetMinutes={editor.utcOffsetMinutes}
              displayPlace={displayPlace}
              sensitivityBadge={layout.isMobileLandscape ? null : sensitivityBadge}
              storageError={storageError}
              showStorageReminder={storageHealth.showReminder}
              reminderReason={storageHealth.reminderReason}
              ownCount={storageHealth.ownCount}
              unbackedCount={storageHealth.unbackedCount}
              canShowInstallGuide={pwaInstall.canShowInstallGuide}
              onDownloadBackup={() => void handleExportJson()}
              onOpenInstall={handleOpenInstall}
              onSnoozeReminder={storageHealth.snoozeReminder}
              chart={res}
              chartSlots={prefs.chartSlots}
              onChangeChartSlot={prefs.setChartSlot}
              mobileSlotIdx={mobileSlotIdx}
              onChangeMobileSlotIdx={setMobileSlotIdx}
              chartStyle={prefs.chartStyle}
              retroStyle={prefs.retroStyle}
              layers={prefs.layers}
              onToggleLayer={prefs.toggleLayer}
              locale={locale}
              terminology={terminology}
              selectedGraha={selectedGraha}
              onSelectGraha={(body) => {
                setInspectorFirst(true);
                setSelectedGraha(body);
              }}
              compactCharts={layout.isNarrowScreen}
              yogaReport={yogaReport}
              activeYoga={activeYoga}
              pinnedYoga={pinnedYoga}
              yogaCountByLensSign={yogaCountByLensSign}
              onHoverYoga={setHoveredYoga}
              onPinYoga={setPinnedYoga}
              onOpenAllYogas={(lens) => {
                setYogaLensFilter(lens);
                setCenterTab('yogas');
                setExtraTab('yogas');
                if (isMobileViewport) switchMobileSection('table', 'yogas');
              }}
            />

            <AnalyticsWorkspace
              mobileSheetOpen={mobileSheetOpen}
              bookmarks={bookmarks}
              periodLookup={{
                selection: event,
                clock: eventClock,
                anonymize,
                format: formatPeriod,
                onChange: setEvent,
                hint: !prefs.dismissedHints.periodLookup,
                dismiss: prefs.dismissPeriodLookup,
                transitHint: !prefs.dismissedHints.transits,
                dismissTransits: prefs.dismissTransits,
                dateFormatId: prefs.effectiveDateFormatId,
                clockFormat: prefs.effectiveClockFormat,
                inspect: (body) => {
                  setInspectorFirst(true);
                  setSelectedGraha(body);
                },
              }}
              positions={{
                view: prefs.tableView,
                houseLookup: { value: inspectedHouse, onChange: setInspectedHouse },
                onView: prefs.setTableView,
                hint: !prefs.dismissedHints[tableHintKey],
                dismiss: () => prefs.dismissTableHint(tableHintKey),
                corridorMinutes: timeCorridorMin,
                changeCorridor: setTimeCorridorMin,
                followPlanet: (body) => {
                  setInspectorFirst(false);
                  setInlineOnPhone(isMobileViewport);
                  setGraha(body);
                },
                onVarga: (id, body) => {
                  setInspectorFirst(false);
                  setGraha(body);
                  const existing = prefs.chartSlots.indexOf(id);
                  if (existing < 0) prefs.setChartSlot(3, id);
                  if (isMobileViewport) {
                    setMobileSlotIdx((existing < 0 ? 3 : existing) as 0 | 1 | 2 | 3);
                    returnToMobileChart();
                  } else {
                    showToast(
                      existing < 0
                        ? locale === 'ru'
                          ? 'Карта открыта в четвёртом окне'
                          : 'Opened in slot 4'
                        : (locale === 'ru' ? 'Уже открыта в окне ' : 'Already in slot ') +
                            (existing + 1),
                    );
                  }
                },
              }}
              layout={layout}
              activeDrawer={activeDrawer}
              effectiveDrawerPinned={effectiveDrawerPinned}
              onOpenInputDrawer={() => setActiveDrawer('input')}
              displayChartTitle={chartHeading}
              birthDate={chartDate}
              birthTime={chartTime}
              utcOffsetMinutes={editor.utcOffsetMinutes}
              dirty={dirty}
              birthYear={editor.birthYear}
              displayPlace={displayPlace}
              sensitivityBadge={sensitivityBadge}
              storageError={storageError}
              showStorageReminder={storageHealth.showReminder}
              reminderReason={storageHealth.reminderReason}
              ownCount={storageHealth.ownCount}
              unbackedCount={storageHealth.unbackedCount}
              canShowInstallGuide={pwaInstall.canShowInstallGuide}
              onDownloadBackup={() => void handleExportJson()}
              onOpenInstall={handleOpenInstall}
              onSnoozeReminder={storageHealth.snoozeReminder}
              {...(calcState.error !== undefined ? { calcError: calcState.error } : {})}
              epheStatus={epheStatus}
              chart={res}
              locale={locale}
              terminology={terminology}
              retroStyle={prefs.retroStyle}
              anonymize={anonymize}
              sunriseStr={sunriseStr}
              sunsetStr={sunsetStr}
              mobileSection={mobileSection}
              onChangeMobileSection={setMobileSection}
              centerTab={centerTab}
              onChangeCenterTab={setCenterTab}
              extraTab={extraTab}
              onChangeExtraTab={setExtraTab}
              selectedGraha={selectedGraha}
              onSelectGraha={(body) => {
                setInspectorFirst(false);
                setSelectedGraha(body);
              }}
              views={prefs.chartSlots}
              inspectorFirst={inspectorFirst}
              selectedGrahaYogaChips={selectedGrahaYogaChips}
              showChartHighlightHint={!prefs.dismissedHints.chartHighlight}
              onDismissChartHighlightHint={prefs.dismissChartHighlightHint}
              showChalitCusps={showChalitCusps}
              onToggleChalitCusps={() => setShowChalitCusps((v) => !v)}
              yogaReport={yogaReport}
              pinnedYoga={pinnedYoga}
              yogaLensFilter={yogaLensFilter}
              onChangeYogaLensFilter={setYogaLensFilter}
              onHoverYoga={setHoveredYoga}
              onPinYoga={(y) => {
                setPinnedYoga(y);
                if (y && !prefs.chartSlots.includes(y.lens)) {
                  prefs.setChartSlot(3, y.lens);
                }
              }}
              onShowYogaOnChart={handleShowYogaOnChart}
              onOpenPedia={openPedia}
              notes={editor.notes}
              onChangeNotes={editor.setNotes}
              onSaveChart={() => void handleSaveChart()}
              onReloadApp={() => void sharedAppUpdater.applyUpdate()}
            />
          </div>

          {(isPediaFullscreen || isPediaDocked) &&
            renderPediaWorkspace(isPediaDocked ? 'docked' : 'workspace')}
        </div>

        {/* MOBILE FULL-SCREEN JYOTISHPEDIA */}
        {isPediaMobileScreen && renderPediaWorkspace('mobile-screen')}

        {/* MOBILE BOTTOM SHEET FOR SELECTED GRAHA INSPECTOR */}
        {mobileSheetOpen && res && selectedGraha && (
          <div
            className="mobile-sheet-backdrop no-print"
            role="dialog"
            aria-modal="true"
            aria-label={locale === 'ru' ? 'Досье грахи' : 'Graha Dossier'}
            onClick={() => setSelectedGraha(null)}
          >
            <div ref={mobileSheetRef} className="mobile-sheet" onClick={(e) => e.stopPropagation()}>
              <GrahaInspector
                chart={res}
                selectedGraha={selectedGraha}
                views={prefs.chartSlots}
                locale={locale}
                terminology={terminology}
                retroStyle={prefs.retroStyle}
                onSelectGraha={setSelectedGraha}
                onShowOnChart={returnToMobileChart}
                onClose={() => setSelectedGraha(null)}
                grahaYogas={selectedGrahaYogaChips}
                showChartHighlightHint={!prefs.dismissedHints.chartHighlight}
                onDismissChartHighlightHint={prefs.dismissChartHighlightHint}
              />
            </div>
          </div>
        )}

        {/* CODE-SPLIT MODALS */}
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
                  name: editor.chartName,
                  calendar: editor.calendar,
                  corridorMinutes: timeCorridorMin,
                  ...(event.time !== null
                    ? { eventLocalTime: eventClock.targetJd === null ? '' : event.time }
                    : {}),
                  ...(eventClock.offset !== null ? { eventOffsetMinutes: eventClock.offset } : {}),
                  localDateTime: editor.localDateTimeIso,
                  locationName: editor.locationName,
                  utcOffsetMinutes: editor.utcOffsetMinutes,
                }}
                nowJdUt={nowJd}
                hideIdentity={anonymize}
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
                config={editor.calcConfig}
                onChangeConfig={editor.setCalcConfig}
                calendar={editor.calendar}
                onChangeCalendar={editor.setCalendar}
                chartStyle={prefs.chartStyle}
                onChangeChartStyle={prefs.setChartStyle}
                retroStyle={prefs.retroStyle}
                onChangeRetroStyle={prefs.setRetroStyle}
                layers={prefs.layers}
                onToggleLayer={prefs.toggleLayer}
                theme={prefs.theme}
                onChangeTheme={prefs.setTheme}
                locale={locale}
                onChangeLocale={prefs.setLocale}
                terminology={terminology}
                onChangeTerminology={prefs.setTerminology}
                termHints={prefs.termHints}
                onChangeTermHints={prefs.setTermHints}
                desktopLayout={prefs.desktopLayout}
                canToggleDesktopLayout={layout.canToggleDesktopLayout}
                onChangeDesktopLayout={prefs.setDesktopLayout}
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
                    hasUnsavedEdits={dirty}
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
          hasUnsavedEdits={dirty}
          onApplyUpdate={() => void sharedAppUpdater.applyUpdate()}
          onSaveAndUpdate={handleSaveAndApplyUpdate}
        />

        {/* MOBILE BOTTOM NAVIGATION */}
        <nav
          className="mobile-nav no-print"
          inert={isPediaMobileScreen}
          aria-label={locale === 'ru' ? 'Разделы' : 'Mobile navigation'}
        >
          <button
            type="button"
            ref={mobileChartButton}
            aria-current={mobileSection === 'charts' ? 'page' : undefined}
            className={`mobile-nav-btn ${mobileSection === 'charts' ? 'active' : ''}`}
            onClick={() => switchMobileSection('charts')}
          >
            <Layers size={18} />
            <span>{t.chartsTab}</span>
          </button>
          <button
            type="button"
            aria-current={mobileSection === 'table' ? 'page' : undefined}
            className={`mobile-nav-btn ${mobileSection === 'table' ? 'active' : ''}`}
            onClick={() => switchMobileSection('table', 'table')}
          >
            <Table2 size={18} />
            <span>{t.tableTab}</span>
          </button>
          <button
            type="button"
            aria-current={mobileSection === 'dasha' ? 'page' : undefined}
            className={`mobile-nav-btn ${mobileSection === 'dasha' ? 'active' : ''}`}
            onClick={() => switchMobileSection('dasha', 'dasha')}
          >
            <Timer size={18} />
            <span>{t.dashaTab}</span>
          </button>
          <button
            type="button"
            aria-current={mobileSection === 'db' ? 'page' : undefined}
            className={`mobile-nav-btn ${mobileSection === 'db' ? 'active' : ''} ${
              storageHealth.showReminder || storageError ? 'has-dot' : ''
            }`}
            onClick={() => switchMobileSection('db')}
          >
            <Database size={18} />
            <span>{t.inputAndDb}</span>
          </button>
        </nav>

        {/* QUIET BACKGROUND DE441 EPHEMERIS UPGRADE PILL */}
        {res && epheSyncBanner && !dayOpen && !pediaOpen && (
          <div className="ephe-sync-pill no-print tabular" role="status">
            <span className="ephe-sync-glyph" aria-hidden="true">
              ✦
            </span>
            <span>
              {locale === 'ru' ? 'Уточнение DE441' : 'Refining DE441'} ·{' '}
              {Math.round((epheStatus.fraction ?? 0) * 100)}%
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
