import {
  type CelestialBody,
  decodeChartFromHash,
  fromJd,
  type RashiIndex,
  type SavedChartRecord,
  type TransitResult,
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
import { Database, Layers, Plus, Table2, Timer, X } from 'lucide-react';
import {
  type CSSProperties,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ActivityRail } from './components/ActivityRail.tsx';
import { AnalyticsWorkspace } from './components/AnalyticsWorkspace.tsx';
import { ChartsStage } from './components/ChartsStage.tsx';
import { ChunkErrorBoundary } from './components/ChunkErrorBoundary.tsx';
import { GrahaInspector, type InspectorYogaChip } from './components/GrahaInspector.tsx';
import { MobileTopbar } from './components/MobileTopbar.tsx';
import { PwaUpdateBanner } from './components/PwaUpdateBanner.tsx';
import { SensitivityPopover } from './components/SensitivityPopover.tsx';
import { TermContextProvider } from './components/TermContext.tsx';
import type { ChartLayers, ChartViewId } from './components/VedicChartSvg.tsx';
import {
  FAMOUS_CHARTS_COUNT,
  type FamousChartCategory,
  type FamousChartEntry,
  matchesFamousQuery,
} from './data/roddenMeta.ts';
import { STARTER_CHARTS_BY_ID } from './data/starterCharts.ts';
import { useChartCalculation } from './hooks/useChartCalculation.ts';
import { useChartEditor } from './hooks/useChartEditor.ts';
import { useChartPersistence } from './hooks/useChartPersistence.ts';
import { NOW_AT_BIRTHPLACE, useEventTime } from './hooks/useEventTime.ts';
import { useFocusTrap } from './hooks/useFocusTrap.ts';
import { usePwaInstall } from './hooks/usePwaInstall.ts';
import { useStorageHealth } from './hooks/useStorageHealth.ts';
import { useUiPreferences } from './hooks/useUiPreferences.ts';
import { UI_TEXT } from './i18n/terms.ts';
import { type AppUpdateSnapshot, sharedAppUpdater } from './services/appUpdater.ts';
import { registerServiceWorkerDeferred } from './services/bootProgress.ts';
import { channelTitle } from './services/channel.ts';
import { chartRepository, DEMO_CHARTS, subscribeChartChanges } from './services/chartDb.ts';
import { clearChartDraft, readChartDraft } from './services/chartDraft.ts';
import { safeCopyText } from './services/clipboard.ts';
import { sharedComputeService } from './services/computeService.ts';
import { ensureOfflineCitiesIndexed } from './services/geoService.ts';
import type { ExperienceMode, TableView } from './services/uiPrefs.ts';
import {
  type DashaSystemId,
  WORKFLOW_PRESETS,
  type WorkflowPreset,
} from './services/workflowPresets.ts';
import {
  buildPrintDocumentTitle,
  type CenterTab,
  type DbPanelTab,
  type DrawerTab,
  formatOffsetStr,
  jdToLocalTimeStr,
  type MobileSection,
  nowAsJdUt,
  shiftIsoLocalDateTimeSeconds,
  splitIsoLocal,
  type ToastState,
} from './utils/chartHelpers.ts';
import {
  formatIsoDateForDisplay,
  formatIsoTimeForDisplay,
  getDateFormatSpec,
} from './utils/dateTimeInput.ts';
import { periodDisplay, shiftEventTime } from './utils/periodDates.ts';
import { buildSimpleTodayQuery } from './utils/simpleToday.ts';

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
const loadBirthDataDrawer = () =>
  import('./components/BirthDataDrawer.tsx').then((m) => ({ default: m.BirthDataDrawer }));
const loadChartsDbDrawer = () =>
  import('./components/ChartsDbDrawer.tsx').then((m) => ({ default: m.ChartsDbDrawer }));
const loadPwaInstallModal = () =>
  import('./components/PwaInstallModal.tsx').then((m) => ({ default: m.PwaInstallModal }));
const loadStorageStatusCard = () =>
  import('./components/StorageStatusCard.tsx').then((m) => ({ default: m.StorageStatusCard }));
const loadAppVersionCard = () =>
  import('./components/AppVersionCard.tsx').then((m) => ({ default: m.AppVersionCard }));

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
const SimpleReadingWorkspace = lazy(() => import('./components/SimpleReadingWorkspace.tsx'));
const AskAiModal = lazy(loadAskAiModal);
const CalcSettingsModal = lazy(loadCalcSettingsModal);
const PrintSheet = lazy(loadPrintSheet);
const JyotishpediaWorkspace = lazy(loadJyotishpediaWorkspace);
const BirthDataDrawer = lazy(loadBirthDataDrawer);
const ChartsDbDrawer = lazy(loadChartsDbDrawer);
const PwaInstallModal = lazy(loadPwaInstallModal);
const StorageStatusCard = lazy(loadStorageStatusCard);
const AppVersionCard = lazy(loadAppVersionCard);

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
  // Capture the one-shot chart hash during the first render. StrictMode runs
  // mount effects twice; the first run consumes the hash via replaceState, so
  // re-decoding window.location.hash in the second run would lose the chart.
  const [initialSharedChart] = useState(() =>
    typeof window !== 'undefined' ? decodeChartFromHash(window.location.hash) : null,
  );
  const [pediaOpen, setPediaOpen] = useState(() => Boolean(initialHashPedia));
  const [pediaRoute, setPediaRoute] = useState<PediaRoute>(
    () => initialHashPedia ?? { view: 'glossary' },
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileDbTab, setMobileDbTab] = useState<'data' | 'saved' | 'library'>('data');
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
  const activePresetId = prefs.activePresetId;
  const setActivePresetId = prefs.setActivePresetId;
  const presetCustom = prefs.presetCustom;
  const setPresetCustom = prefs.setPresetCustom;
  const isMobileViewport = layout.isMobileViewport;
  const t = UI_TEXT[locale];

  // Form / birth data editor state
  const [dateValid, setDateValid] = useState(true);
  const [timeValid, setTimeValid] = useState(true);
  const [inspectedHouse, setInspectedHouse] = useState<number | null>(null);
  const [event, setEvent] = useState(NOW_AT_BIRTHPLACE);
  const [birthTimeShiftSec, setBirthTimeShiftSec] = useState(0);
  const [rotatedD1Sign, setRotatedD1Sign] = useState<RashiIndex | null>(null);
  const [dashaSystem, setDashaSystem] = useState<DashaSystemId>('vimshottari');
  const [autoOpenTransits, setAutoOpenTransits] = useState(false);

  // If prefs predate persisted preset state (or slots/layers survived from an
  // older session), never claim that the default task still applies.
  const presetCheckDoneRef = useRef(false);
  useEffect(() => {
    if (presetCheckDoneRef.current) return;
    presetCheckDoneRef.current = true;
    if (prefs.presetCustom || prefs.activePresetId !== 'reading') return;
    const reading = WORKFLOW_PRESETS.find((p) => p.id === 'reading');
    if (!reading) return;
    const slotsMatch =
      !reading.slots || reading.slots.every((slot, i) => slot === prefs.chartSlots[i]);
    const tableMatch = !reading.tableView || reading.tableView === prefs.tableView;
    const layersMatch =
      !reading.layersPatch ||
      Object.entries(reading.layersPatch).every(
        ([key, value]) => Boolean(prefs.layers[key as keyof ChartLayers]) === value,
      );
    if (!slotsMatch || !tableMatch || !layersMatch) setPresetCustom(true);
    // Run once on mount: prefs are loaded synchronously above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const clearSelection = useCallback(() => {
    setEvent(NOW_AT_BIRTHPLACE);
    setBirthTimeShiftSec(0);
    setRotatedD1Sign(null);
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

  // Reset preview time shift whenever the user directly edits birth date/time
  const rawBirthIsoRef = useRef(editor.localDateTimeIso);
  if (rawBirthIsoRef.current !== editor.localDateTimeIso) {
    rawBirthIsoRef.current = editor.localDateTimeIso;
    if (birthTimeShiftSec !== 0) {
      setBirthTimeShiftSec(0);
    }
  }
  const effectiveLocalDateTimeIso =
    birthTimeShiftSec !== 0
      ? shiftIsoLocalDateTimeSeconds(editor.localDateTimeIso, birthTimeShiftSec)
      : editor.localDateTimeIso;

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

  const openAiModal = useCallback(() => {
    if (birthTimeShiftSec !== 0) {
      showToast(
        locale === 'ru'
          ? 'Пробный сдвиг времени не применён. Нажмите «Применить к карте» или «Сбросить».'
          : 'The time-shift preview is not applied. Click “Apply to chart” or “Reset”.',
      );
      return;
    }
    setAiModalOpen(true);
  }, [birthTimeShiftSec, locale, showToast]);

  // WASM Swiss Ephemeris calculation + historical TZ + lazy yogas
  const { calcState, tzResolution, zoneFailed, validDate, epheStatus, epheSyncBanner, yogaReport } =
    useChartCalculation({
      subjectKey: `${editor.activeId}/${editor.formResetSeq}`,
      localDateTimeIso: effectiveLocalDateTimeIso,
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
  const timeShiftActive = birthTimeShiftSec !== 0;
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
    incomplete ||
      zoneProblem ||
      timeShiftActive ||
      calcState.loading ||
      editor.lookingUpZone ||
      editor.osmSearching,
  );
  const canExport = Boolean(res && !saveBlocked);
  const draftRef = useRef(editor.currentDraftSignature);
  draftRef.current = editor.currentDraftSignature;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const savedUpdatedAtRef = useRef<string | null>(editor.savedUpdatedAt);
  savedUpdatedAtRef.current = editor.savedUpdatedAt;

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
  const loadDraftRef = useRef(editor.loadDraftIntoEditor);
  loadDraftRef.current = editor.loadDraftIntoEditor;
  const markDraftHydratedRef = useRef(editor.markDraftHydrated);
  markDraftHydratedRef.current = editor.markDraftHydrated;

  useEffect(() => {
    let cancelled = false;
    const shared = initialSharedChart;
    const draft = shared ? null : readChartDraft();
    if (shared) {
      // Consume the one-shot link hash before loading, otherwise the stale
      // snapshot would win over IndexedDB on every subsequent reload.
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      clearChartDraft();
      loadSharedRef.current(shared);
    } else if (draft) {
      loadDraftRef.current(draft);
    }
    markDraftHydratedRef.current();
    const initialId = activeIdRef.current;
    chartRepository
      .list()
      .then((list) => {
        if (cancelled) return;
        setStorageError(null);
        setSavedCharts(list);
        if (shared) return;
        if (draft) {
          const undoLabel = locale === 'ru' ? 'Сбросить черновик' : 'Discard draft';
          showToast(
            locale === 'ru' ? 'Восстановлен несохранённый черновик' : 'Restored an unsaved draft',
            {
              undoLabel,
              ms: 12000,
              onUndo: () => {
                clearChartDraft();
                const saved = list.find((c) => c.id === draft.record.id) ?? list[0];
                if (saved) loadChartRef.current(saved);
                else newChartRef.current();
              },
            },
          );
          return;
        }
        if (!dirtyRef.current && activeIdRef.current === initialId) {
          if (list[0]) loadChartRef.current(list[0]);
          else newChartRef.current();
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setStorageError(err instanceof Error ? err.message : String(err));
        if (draft) {
          showToast(
            locale === 'ru'
              ? 'Восстановлен несохранённый черновик, но список карт недоступен'
              : 'An unsaved draft was restored, but the chart list is unavailable',
            {
              undoLabel: locale === 'ru' ? 'Сбросить черновик' : 'Discard draft',
              ms: 12000,
              onUndo: () => {
                clearChartDraft();
                newChartRef.current();
              },
            },
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Browser-level guard for unsaved edits. Draft autosave already protects the
  // data, but the native prompt prevents an accidental silent reload/close.
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      // App-triggered updates/reloads already asked the user (or saved the
      // chart); do not show a second browser prompt on top of that flow.
      if (sharedAppUpdater.getSnapshot().status === 'applying') return;
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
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

  // On-demand transit sky synced with EventControls for the SVG transit overlay (event date).
  const transitOverlayQuery = useMemo(
    () =>
      prefs.layers.transits && res && eventClock.targetJd !== null
        ? {
            request: {
              jdUt: eventClock.targetJd,
              observer: eventClock.observer,
              config: res.config,
            },
            ephe: epheStatus.status,
          }
        : null,
    [prefs.layers.transits, res, eventClock.targetJd, eventClock.observer, epheStatus.status],
  );
  const [transitOverlayState, setTransitOverlayState] = useState<{
    query: NonNullable<typeof transitOverlayQuery>;
    sky: TransitResult | null;
  } | null>(null);
  useEffect(() => {
    if (!transitOverlayQuery) return;
    let active = true;
    void sharedComputeService.calcTransits(transitOverlayQuery.request).then(
      ({ result }) => {
        if (active) setTransitOverlayState({ query: transitOverlayQuery, sky: result });
      },
      () => {
        if (active) setTransitOverlayState({ query: transitOverlayQuery, sky: null });
      },
    );
    return () => {
      active = false;
    };
  }, [transitOverlayQuery]);
  const chartTransitSky =
    transitOverlayQuery && transitOverlayState?.query === transitOverlayQuery
      ? transitOverlayState.sky
      : null;

  // Simple mode's "Фон сегодняшнего дня" always uses the real current instant,
  // independently from the event date chosen for the dasha lookup.
  const simpleTodayQuery = useMemo(
    () =>
      buildSimpleTodayQuery({
        experienceMode: prefs.experienceMode,
        chartReady: Boolean(res),
        nowJd,
        observer: eventClock.observer,
        config: res?.config as NonNullable<typeof res>['config'],
        ephe: epheStatus.status,
      }),
    [prefs.experienceMode, res, nowJd, eventClock.observer, epheStatus.status],
  );
  const [simpleTodayState, setSimpleTodayState] = useState<{
    query: NonNullable<typeof simpleTodayQuery>;
    sky: TransitResult | null;
  } | null>(null);
  useEffect(() => {
    if (!simpleTodayQuery) return;
    let active = true;
    void sharedComputeService.calcTransits(simpleTodayQuery.request).then(
      ({ result }) => {
        if (active) setSimpleTodayState({ query: simpleTodayQuery, sky: result });
      },
      () => {
        if (active) setSimpleTodayState({ query: simpleTodayQuery, sky: null });
      },
    );
    return () => {
      active = false;
    };
  }, [simpleTodayQuery]);
  const simpleTodaySky =
    simpleTodayQuery && simpleTodayState?.query === simpleTodayQuery ? simpleTodayState.sky : null;

  const simpleTodayDate = useMemo(() => {
    const zone = event.city?.ianaTimezone ?? editor.ianaTimezone;
    try {
      return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', {
        ...(zone ? { timeZone: zone } : {}),
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(fromJd(nowJd));
    } catch {
      return undefined;
    }
  }, [nowJd, locale, event.city?.ianaTimezone, editor.ianaTimezone]);

  const simpleTodayPlace = anonymize
    ? undefined
    : event.city
      ? locale === 'ru'
        ? event.city.nameRu || event.city.nameEn
        : event.city.nameEn || event.city.nameRu
      : editor.locationName || undefined;
  const chartTransitLabel =
    eventClock.targetJd !== null ? formatPeriod(eventClock.targetJd, true) : undefined;
  const handleShiftTransit = useCallback(
    (unit: 'day' | 'month' | 'year', delta: number) => {
      const next = shiftEventTime(eventClock.date, unit, delta);
      if (next) setEvent((prev) => ({ ...prev, time: next, fold: null }));
    },
    [eventClock.date],
  );
  const handleResetTransitNow = useCallback(() => {
    setEvent((prev) => ({ ...prev, time: null, fold: null }));
  }, []);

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

  // Any manual change to the working layout makes the active task preset
  // "custom" instead of pretending the chosen scenario still applies.
  const markPresetCustom = useCallback(() => setPresetCustom(true), []);
  const handleChangeChartSlot = useCallback(
    (idx: 0 | 1 | 2 | 3, view: ChartViewId) => {
      markPresetCustom();
      prefs.setChartSlot(idx, view);
    },
    [markPresetCustom, prefs.setChartSlot],
  );
  const handleToggleLayer = useCallback(
    (key: keyof ChartLayers) => {
      markPresetCustom();
      prefs.toggleLayer(key);
    },
    [markPresetCustom, prefs.toggleLayer],
  );
  const handleChangeTableView = useCallback(
    (view: TableView) => {
      markPresetCustom();
      prefs.setTableView(view);
    },
    [markPresetCustom, prefs.setTableView],
  );
  const handleChangeDashaSystem = useCallback(
    (next: DashaSystemId) => {
      markPresetCustom();
      setDashaSystem(next);
    },
    [markPresetCustom],
  );
  const handleChangeExperienceMode = useCallback(
    (next: ExperienceMode) => {
      if (next === prefs.experienceMode) return;
      if (next === 'astrologer') {
        // Leaving Simple via a mode switch must not leave a stale preset label.
        // If Simple itself was selected as the preset, the old layout is now a
        // custom state instead of "Базовый разбор".
        if (activePresetId === 'simple' && !presetCustom) setPresetCustom(true);
        prefs.setExperienceMode('astrologer');
      } else {
        prefs.setExperienceMode('simple');
      }
      if (isMobileViewport) switchMobileSection('charts');
    },
    [
      prefs.experienceMode,
      prefs.setExperienceMode,
      activePresetId,
      presetCustom,
      isMobileViewport,
      switchMobileSection,
    ],
  );
  const handleMobileNav = useCallback(
    (sec: MobileSection, tab?: CenterTab) => {
      if ((sec === 'table' || sec === 'dasha') && prefs.experienceMode === 'simple') {
        const sectionName =
          sec === 'table'
            ? locale === 'ru'
              ? 'Таблицы'
              : 'Tables'
            : locale === 'ru'
              ? 'Даши'
              : 'Dashas';
        showToast(
          locale === 'ru'
            ? `${sectionName} открываются в режиме астролога.`
            : `${sectionName} open in Astrologer mode.`,
          {
            undoLabel: locale === 'ru' ? 'Открыть' : 'Open',
            onUndo: () => {
              handleChangeExperienceMode('astrologer');
              switchMobileSection(sec, tab);
            },
            ms: 8000,
          },
        );
        return;
      }
      switchMobileSection(sec, tab);
    },
    [prefs.experienceMode, locale, showToast, handleChangeExperienceMode, switchMobileSection],
  );

  // Keep the planet highlighted while making the whole chart visible. The
  // same inspector stays available immediately below the chart on phones.
  const returnToMobileChart = useCallback(() => {
    setInlineOnPhone(true);
    switchMobileSection('charts');
    window.requestAnimationFrame(() => mobileChartButton.current?.focus({ preventScroll: true }));
  }, [switchMobileSection]);

  const displayChartTitle = anonymize ? t.nativeAnon : editor.chartName;

  // CRUD, import/export, print & share handlers (extracted to useChartPersistence)
  const {
    canLeaveChart,
    handleSaveChart,
    handleSaveAndApplyUpdate,
    handleCheckForUpdates,
    handleSaveFamousToMyCharts,
    openSavedChart,
    handleOpenFamousChart,
    handleDeleteChart,
    handleImportJhd,
    handleExportJhd,
    handleExportJson,
    handleImportJson,
    handleRequestStorageProtection,
    handleOpenInstall,
    handleShareLink,
    handlePrint,
  } = useChartPersistence({
    locale,
    anonymize,
    displayChartTitle,
    editor,
    tzResolution,
    saveBlocked,
    canExport,
    zoneProblem,
    incomplete,
    timeShiftActive,
    savedCharts,
    setSavedCharts,
    setStorageError,
    storageHealth,
    pwaInstall,
    setInstallModalOpen,
    activeIdRef,
    draftRef,
    dirtyRef,
    effectiveDrawerPinned,
    setActiveDrawer,
    switchMobileSection,
    printReady,
    setPrintReady,
    loadPrintSheet,
    showToast,
  });

  // Reload paths (lazy-chunk errors, DayPanel fallback) must never discard an
  // unsaved draft silently: ask the same canLeaveChart confirmation first.
  const handleSafeReloadApp = () => {
    if (!canLeaveChart()) return;
    void sharedAppUpdater.applyUpdate();
  };

  // Support pasting/opening a new #chart=... link in an already open tab.
  // The hash is consumed immediately so reload no longer reopens the snapshot.
  useEffect(() => {
    const onHashChange = () => {
      const shared = decodeChartFromHash(window.location.hash);
      if (!shared) return;
      const consume = () =>
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}`,
        );
      if (!canLeaveChart()) {
        consume();
        return;
      }
      consume();
      clearChartDraft();
      setDayOpen(false);
      setPediaOpen(false);
      loadSharedRef.current(shared);
      switchMobileSection('charts');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [canLeaveChart, switchMobileSection]);

  // Cross-tab synchronization: refresh the saved list when another tab writes.
  // If the active chart changed/deleted elsewhere, converge when clean or keep
  // the draft and warn when dirty (Save will then offer a separate copy).
  useEffect(() => {
    let disposed = false;
    let timer: number | null = null;
    const refresh = async () => {
      let list: SavedChartRecord[];
      try {
        list = await chartRepository.list();
      } catch (err) {
        if (!disposed) setStorageError(err instanceof Error ? err.message : String(err));
        return;
      }
      if (disposed) return;
      setStorageError(null);
      setSavedCharts(list);
      const activeId = activeIdRef.current;
      const previousUpdatedAt = savedUpdatedAtRef.current;
      const rec = list.find((c) => c.id === activeId);
      const ru = locale === 'ru';
      if (rec) {
        if (previousUpdatedAt !== null && rec.updatedAt !== previousUpdatedAt) {
          if (!dirtyRef.current) {
            loadChartRef.current(rec);
            showToast(ru ? 'Карта обновлена в другой вкладке' : 'Chart updated in another tab');
          } else {
            showToast(
              ru
                ? 'Карта изменена в другой вкладке. Правки не потеряны — при сохранении будет предложена отдельная копия.'
                : 'This chart changed in another tab. Your edits are safe — Save will offer a separate copy.',
              { ms: 7000 },
            );
          }
        }
      } else if (previousUpdatedAt !== null) {
        if (!dirtyRef.current) {
          if (list[0]) loadChartRef.current(list[0]);
          else newChartRef.current();
          showToast(ru ? 'Карта удалена в другой вкладке' : 'Chart deleted in another tab');
        } else {
          showToast(
            ru
              ? 'Карта удалена в другой вкладке. Правки не потеряны — при сохранении будет предложена отдельная копия.'
              : 'This chart was deleted in another tab. Your edits are safe — Save will offer a separate copy.',
            { ms: 7000 },
          );
        }
      }
    };
    const schedule = () => {
      if (timer !== null) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        timer = null;
        void refresh();
      }, 80);
    };
    const unsubscribe = subscribeChartChanges(schedule);
    return () => {
      disposed = true;
      unsubscribe();
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [locale, setSavedCharts, setStorageError, showToast]);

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
        markPresetCustom();
        prefs.setChartSlot(3, yoga.lens);
        if (isMobileViewport) setMobileSlotIdx(3);
      }
      if (isMobileViewport) {
        setSelectedGraha(null);
        switchMobileSection('charts');
      }
    },
    [
      prefs.chartSlots,
      prefs.setChartSlot,
      markPresetCustom,
      isMobileViewport,
      switchMobileSection,
      setSelectedGraha,
    ],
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
        (c.folder ?? '').toLowerCase().includes(q) ||
        c.locationName.toLowerCase().includes(q) ||
        c.notes.toLowerCase().includes(q) ||
        c.tags.some((tag) => tag.toLowerCase().includes(q)),
    );
  }, [savedCharts, dbFilter]);

  const existingFolders = useMemo(() => {
    const set = new Set<string>();
    for (const c of savedCharts) {
      if (c.folder?.trim()) set.add(c.folder.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, locale));
  }, [savedCharts, locale]);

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
    prefs.tableView === 'shadbala'
      ? 'shadbala'
      : prefs.tableView === 'vargas'
        ? 'vargas'
        : prefs.tableView === 'houses'
          ? 'houses'
          : prefs.tableView === 'chakra'
            ? 'nakshatras'
            : prefs.tableView === 'ashtakavarga'
              ? 'ashtakavarga'
              : 'positions';

  const applyWorkflowPreset = useCallback(
    (preset: WorkflowPreset) => {
      setActivePresetId(preset.id);
      setPresetCustom(false);
      if (preset.experienceMode === 'simple') {
        prefs.setExperienceMode('simple');
        return;
      }
      prefs.setExperienceMode('astrologer');
      setRotatedD1Sign(null);
      if (preset.slots) prefs.setChartSlots(preset.slots);
      if (preset.layersPatch) {
        prefs.setLayers((prev) => ({ ...prev, ...preset.layersPatch }));
      }
      if (preset.centerTab) {
        setCenterTab(preset.centerTab);
        if (isMobileViewport) {
          switchMobileSection(preset.centerTab === 'dasha' ? 'dasha' : 'table', preset.centerTab);
        }
      }
      if (preset.tableView) prefs.setTableView(preset.tableView);
      if (preset.dashaSystem) setDashaSystem(preset.dashaSystem);
      setAutoOpenTransits(preset.id === 'forecast');
      setInspectedHouse(preset.focusHouse ?? null);
      showToast(locale === 'ru' ? `Сценарий: ${preset.labelRu}` : `Focus: ${preset.labelEn}`);
    },
    [prefs, isMobileViewport, switchMobileSection, showToast, locale],
  );
  const shiftedDisplayTime = useMemo(() => {
    if (birthTimeShiftSec === 0) return undefined;
    const { time } = splitIsoLocal(effectiveLocalDateTimeIso);
    const fmt = formatIsoTimeForDisplay(time, prefs.effectiveClockFormat);
    return prefs.effectiveClockFormat === '12h' ? `${fmt.text} ${fmt.meridiem}` : fmt.text;
  }, [birthTimeShiftSec, effectiveLocalDateTimeIso, prefs.effectiveClockFormat]);

  const handleApplyBirthTimeShift = useCallback(() => {
    if (birthTimeShiftSec === 0) return;
    const { date, time } = splitIsoLocal(effectiveLocalDateTimeIso);
    editor.setBirthDate(date);
    editor.setBirthTime(time);
    setBirthTimeShiftSec(0);
    showToast(
      locale === 'ru'
        ? `Сдвиг применён (${time}). Нажмите «Сохранить карту», чтобы зафиксировать.`
        : `Shift applied (${time}). Click "Save chart" to persist.`,
    );
  }, [birthTimeShiftSec, effectiveLocalDateTimeIso, editor, locale, showToast]);

  const focusUtcField = useCallback(() => {
    // Wait for the lazy input drawer / mobile data tab to mount, then take the user
    // straight to the problematic UTC field instead of just re-opening a panel.
    void loadBirthDataDrawer();
    let attempts = 0;
    const tryFocus = () => {
      const input = document.querySelector<HTMLInputElement>('[data-utc-offset-input]');
      if (input) {
        input.focus({ preventScroll: true });
        input.scrollIntoView({ block: 'center', behavior: 'auto' });
        return;
      }
      if (++attempts < 30) {
        window.requestAnimationFrame(tryFocus);
      }
    };
    window.requestAnimationFrame(() => window.requestAnimationFrame(tryFocus));
  }, []);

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
          onClick={() => {
            if (isMobileViewport) {
              setMobileDbTab('data');
              switchMobileSection('db');
            } else {
              setActiveDrawer('input');
            }
            focusUtcField();
          }}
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
        timeShiftSeconds={birthTimeShiftSec}
        {...(shiftedDisplayTime ? { shiftedTimeLabel: shiftedDisplayTime } : {})}
        onShiftTimeSeconds={(delta) => setBirthTimeShiftSec((prev) => prev + delta)}
        onResetTimeShift={() => setBirthTimeShiftSec(0)}
        onApplyTimeShift={handleApplyBirthTimeShift}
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
    focusUtcField,
    birthTimeShiftSec,
    shiftedDisplayTime,
    handleApplyBirthTimeShift,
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
      onReloadApp={handleSafeReloadApp}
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

  const isDemoChart = useMemo(
    () => DEMO_CHARTS.some((d) => d.id === editor.activeId),
    [editor.activeId],
  );

  const openNewChartFlow = useCallback(() => {
    setDayOpen(false);
    if (pediaOpen && pediaPresentation === 'workspace') closePedia();
    if (!canLeaveChart()) return;
    editor.handleNewChart();
    if (isMobileViewport) {
      setMobileDbTab('data');
      switchMobileSection('db');
    } else {
      setActiveDrawer('input');
    }
  }, [
    pediaOpen,
    pediaPresentation,
    closePedia,
    canLeaveChart,
    editor,
    isMobileViewport,
    switchMobileSection,
  ]);

  const demoWelcomeBanner =
    isDemoChart &&
    storageHealth.ownCount === 0 &&
    !prefs.dismissedHints.demoWelcome &&
    !anonymize ? (
      <div
        className="demo-welcome-banner"
        role="region"
        aria-label={locale === 'ru' ? 'Демо-карта' : 'Demo chart'}
      >
        <span className="demo-welcome-copy">
          <strong>{locale === 'ru' ? 'Открыт пример карты.' : 'Demo chart open.'}</strong>{' '}
          {locale === 'ru'
            ? 'Постройте свою или попробуйте упрощённый обзор.'
            : 'Build your own chart or try Simple mode.'}
        </span>
        <div className="demo-welcome-actions">
          <button type="button" className="btn btn-primary" onClick={openNewChartFlow}>
            <Plus size={12.5} /> {locale === 'ru' ? 'Построить свою карту' : 'Build your chart'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => handleChangeExperienceMode('simple')}
          >
            {locale === 'ru' ? 'Простой режим' : 'Simple mode'}
          </button>
          <button
            type="button"
            className="btn"
            aria-label={t.close}
            title={t.close}
            onClick={prefs.dismissDemoWelcome}
          >
            <X size={12} />
          </button>
        </div>
      </div>
    ) : null;

  const dayChartCity = useMemo(() => {
    if (anonymize || !editor.locationName.trim()) return null;
    const shortName = editor.locationName.split(',')[0]?.trim() || editor.locationName.trim();
    return {
      nameRu: shortName,
      nameEn: shortName,
      country: editor.countryCode ?? '',
      latitude: editor.latitude,
      longitude: editor.longitude,
      ianaTimezone: editor.ianaTimezone,
    };
  }, [
    anonymize,
    editor.locationName,
    editor.countryCode,
    editor.latitude,
    editor.longitude,
    editor.ianaTimezone,
  ]);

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

  const showBirthDrawer = isMobileViewport
    ? mobileSection === 'db' && mobileDbTab === 'data'
    : activeDrawer === 'input' || incomplete;
  const showDbDrawer = isMobileViewport
    ? mobileSection === 'db' && mobileDbTab !== 'data'
    : activeDrawer === 'db';

  return (
    <TermContextProvider value={termContextValue}>
      <div className="app-shell">
        <a className="skip-link" href="#main-workspace">
          {locale === 'ru' ? 'Перейти к содержанию' : 'Skip to content'}
        </a>
        <h1 className="sr-only">
          {locale === 'ru'
            ? 'Jyotish Workbench — рабочая область'
            : 'Jyotish Workbench — workspace'}
        </h1>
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
            onReloadApp={handleSafeReloadApp}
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
                chartCity={dayChartCity}
                natalMoon={
                  res
                    ? {
                        signIndex: res.grahas.Moon.signIndex,
                        nakshatraIndex: res.grahas.Moon.nakshatra.index,
                        chartTitle: anonymize
                          ? locale === 'ru'
                            ? 'текущая карта'
                            : 'current chart'
                          : chartHeading,
                      }
                    : null
                }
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
          experienceMode={prefs.experienceMode}
          onChangeExperienceMode={handleChangeExperienceMode}
          canSwitchMode={Boolean(res)}
          mobileSection={mobileSection}
          displayChartTitle={chartHeading}
          birthDate={chartDate}
          birthTime={chartTime}
          utcOffsetMinutes={editor.utcOffsetMinutes}
          displayPlace={displayPlace}
          landscapeBadge={
            layout.isMobileLandscape && mobileSection !== 'db' ? sensitivityBadge : null
          }
          hasChart={canExport}
          dirty={dirty}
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
          onOpenAi={openAiModal}
          onOpenPedia={() => openPedia()}
          onOpenSettings={() => setSettingsModalOpen(true)}
          onShareLink={() => void handleShareLink()}
          onOpenInstall={handleOpenInstall}
          onPrint={handlePrint}
        />

        {/* DEDICATED PRINT-ONLY A4 SUMMARY */}
        {res && canExport && printReady && (
          <ChunkErrorBoundary locale={locale} onReloadApp={handleSafeReloadApp}>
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
        <main
          id="main-workspace"
          tabIndex={-1}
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
            experienceMode={prefs.experienceMode}
            onChangeExperienceMode={handleChangeExperienceMode}
            canSwitchMode={Boolean(res)}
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
            onOpenAi={openAiModal}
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
            {isMobileViewport && mobileSection === 'db' && (
              <div
                className="mobile-db-tabs"
                role="group"
                aria-label={locale === 'ru' ? 'Данные и база карт' : 'Birth data and chart library'}
              >
                {(
                  [
                    ['data', locale === 'ru' ? 'Данные' : 'Birth data'],
                    ['saved', locale === 'ru' ? 'Сохранённые' : 'Saved'],
                    ['library', locale === 'ru' ? 'Библиотека' : 'Library'],
                  ] as const
                ).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    className={`mobile-db-tab ${mobileDbTab === tab ? 'active' : ''}`}
                    aria-pressed={mobileDbTab === tab}
                    onClick={() => {
                      setMobileDbTab(tab);
                      if (tab !== 'data') setDbView(tab);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}

            {showBirthDrawer && (
              <ChunkErrorBoundary locale={locale} onReloadApp={handleSafeReloadApp}>
                <Suspense
                  fallback={
                    <div className="panel" style={{ padding: 12 }} role="status">
                      {locale === 'ru' ? 'Загрузка формы…' : 'Loading form…'}
                    </div>
                  }
                >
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
                    locationCarriedOver={editor.locationCarriedOver}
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
                    folder={editor.folder}
                    onChangeFolder={editor.setFolder}
                    existingFolders={existingFolders}
                    tagsInput={editor.tagsInput}
                    onChangeTagsInput={editor.setTagsInput}
                    onSaveChart={() => void handleSaveChart()}
                    onExportJhd={handleExportJhd}
                  />
                </Suspense>
              </ChunkErrorBoundary>
            )}

            {showDbDrawer && (
              <ChunkErrorBoundary locale={locale} onReloadApp={handleSafeReloadApp}>
                <Suspense
                  fallback={
                    <div className="panel" style={{ padding: 12 }} role="status">
                      {locale === 'ru' ? 'Загрузка базы карт…' : 'Loading chart library…'}
                    </div>
                  }
                >
                  <ChartsDbDrawer
                    hideViewTabs={isMobileViewport}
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
                </Suspense>
              </ChunkErrorBoundary>
            )}
          </aside>

          {/* CENTERED ADAPTIVE WORKSPACE CANVAS */}
          <div className="workspace-canvas" hidden={isPediaFullscreen}>
            {prefs.experienceMode === 'simple' &&
            res &&
            (!isMobileViewport || mobileSection !== 'db') ? (
              <ChunkErrorBoundary locale={locale} onReloadApp={handleSafeReloadApp}>
                <Suspense
                  fallback={
                    <div className="panel" style={{ margin: 16, padding: 16 }} role="status">
                      {locale === 'ru' ? 'Загрузка простого режима…' : 'Loading Simple mode…'}
                    </div>
                  }
                >
                  <SimpleReadingWorkspace
                    chart={res}
                    displayChartTitle={chartHeading}
                    birthDate={chartDate}
                    birthTime={chartTime}
                    utcOffsetMinutes={editor.utcOffsetMinutes}
                    displayPlace={displayPlace}
                    corridorMinutes={timeCorridorMin}
                    nowJdUt={nowJd}
                    locale={locale}
                    terminology={terminology}
                    chartStyle={prefs.chartStyle}
                    retroStyle={prefs.retroStyle}
                    selectedGraha={selectedGraha}
                    onSelectGraha={setSelectedGraha}
                    isDemoChart={isDemoChart}
                    transitSky={simpleTodaySky}
                    todayDateLabel={simpleTodayDate}
                    todayPlaceLabel={simpleTodayPlace}
                    showChartHighlightHint={!prefs.dismissedHints.chartHighlight}
                    onDismissChartHighlightHint={prefs.dismissChartHighlightHint}
                    onCreateNewChart={openNewChartFlow}
                    onOpenInput={() => {
                      if (isMobileViewport) {
                        setMobileDbTab('data');
                        switchMobileSection('db');
                      } else setActiveDrawer('input');
                    }}
                    onOpenDb={() => {
                      if (isMobileViewport) {
                        setMobileDbTab('saved');
                        setDbView('saved');
                        switchMobileSection('db');
                      } else setActiveDrawer('db');
                    }}
                    onOpenAi={openAiModal}
                    onSwitchToAstrologer={(opts) => {
                      const leavesThroughHouse = Boolean(opts?.openHouse);
                      // A round-trip through Simple never claims that the old
                      // layout is still "Базовый разбор": if Simple was chosen
                      // as a preset (or a house was carried over), mark the
                      // working layout as custom.
                      if (leavesThroughHouse || (activePresetId === 'simple' && !presetCustom)) {
                        setPresetCustom(true);
                      }
                      prefs.setExperienceMode('astrologer');
                      if (opts?.openHouse) {
                        setInspectedHouse(opts.openHouse);
                        prefs.setTableView('houses');
                        setCenterTab('table');
                        if (isMobileViewport) switchMobileSection('table', 'table');
                      }
                    }}
                  />
                </Suspense>
              </ChunkErrorBoundary>
            ) : (
              <>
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
                  onChangeChartSlot={handleChangeChartSlot}
                  mobileSlotIdx={mobileSlotIdx}
                  onChangeMobileSlotIdx={setMobileSlotIdx}
                  chartStyle={prefs.chartStyle}
                  retroStyle={prefs.retroStyle}
                  layers={prefs.layers}
                  onToggleLayer={handleToggleLayer}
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
                  transitSky={chartTransitSky}
                  {...(chartTransitLabel ? { transitLabel: chartTransitLabel } : {})}
                  transitIsNow={event.time === null}
                  onShiftTransit={handleShiftTransit}
                  onResetTransitNow={handleResetTransitNow}
                  showTransitOverlayHint={!prefs.dismissedHints.transitOverlay}
                  onDismissTransitOverlayHint={prefs.dismissTransitOverlay}
                  rotatedD1Sign={rotatedD1Sign}
                  onRotateD1Sign={setRotatedD1Sign}
                  showChartRotationHint={!prefs.dismissedHints.chartRotation}
                  onDismissChartRotationHint={prefs.dismissChartRotation}
                  showRashiDrishtiHint={!prefs.dismissedHints.rashiDrishti}
                  onDismissRashiDrishtiHint={prefs.dismissRashiDrishti}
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
                  demoWelcomeBanner={demoWelcomeBanner}
                  showChakrasTable={prefs.showChakrasTable}
                  ashtakavargaHint={!prefs.dismissedHints.ashtakavarga}
                  onDismissAshtakavargaHint={() => prefs.dismissTableHint('ashtakavarga')}
                  nakshatrasHint={!prefs.dismissedHints.nakshatras}
                  onDismissNakshatrasHint={() => prefs.dismissTableHint('nakshatras')}
                  yogasHint={!prefs.dismissedHints.yogas}
                  onDismissYogasHint={prefs.dismissYogasHint}
                  presetCustom={presetCustom}
                  activePresetId={activePresetId}
                  onApplyWorkflowPreset={applyWorkflowPreset}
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
                    dashaSystem,
                    onChangeDashaSystem: handleChangeDashaSystem,
                    autoOpenTransits,
                    inspect: (body) => {
                      setInspectorFirst(true);
                      setSelectedGraha(body);
                    },
                  }}
                  positions={{
                    view: prefs.tableView,
                    houseLookup: { value: inspectedHouse, onChange: setInspectedHouse },
                    onView: handleChangeTableView,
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
                      if (existing < 0) {
                        markPresetCustom();
                        prefs.setChartSlot(3, id);
                      }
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
                      markPresetCustom();
                      prefs.setChartSlot(3, y.lens);
                    }
                  }}
                  onShowYogaOnChart={handleShowYogaOnChart}
                  onOpenPedia={openPedia}
                  notes={editor.notes}
                  onChangeNotes={editor.setNotes}
                  onSaveChart={() => void handleSaveChart()}
                  onReloadApp={handleSafeReloadApp}
                />
              </>
            )}
          </div>

          {(isPediaFullscreen || isPediaDocked) &&
            renderPediaWorkspace(isPediaDocked ? 'docked' : 'workspace')}
        </main>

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
            onReloadApp={handleSafeReloadApp}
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
            onReloadApp={handleSafeReloadApp}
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
                experienceMode={prefs.experienceMode}
                onChangeExperienceMode={prefs.setExperienceMode}
                showChakrasTable={prefs.showChakrasTable}
                onChangeShowChakrasTable={prefs.setShowChakrasTable}
                chartStyle={prefs.chartStyle}
                onChangeChartStyle={prefs.setChartStyle}
                retroStyle={prefs.retroStyle}
                onChangeRetroStyle={prefs.setRetroStyle}
                layers={prefs.layers}
                onToggleLayer={handleToggleLayer}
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

        {installModalOpen && (
          <ChunkErrorBoundary
            modal
            locale={locale}
            onReloadApp={handleSafeReloadApp}
            onDismiss={() => setInstallModalOpen(false)}
          >
            <Suspense fallback={null}>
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
            </Suspense>
          </ChunkErrorBoundary>
        )}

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
            onClick={() => handleMobileNav('charts')}
          >
            <Layers size={18} />
            <span>{t.chartsTab}</span>
          </button>
          <button
            type="button"
            aria-current={mobileSection === 'table' ? 'page' : undefined}
            className={`mobile-nav-btn ${mobileSection === 'table' ? 'active' : ''}`}
            onClick={() => handleMobileNav('table', 'table')}
          >
            <Table2 size={18} />
            <span>{t.tableTab}</span>
          </button>
          <button
            type="button"
            aria-current={mobileSection === 'dasha' ? 'page' : undefined}
            className={`mobile-nav-btn ${mobileSection === 'dasha' ? 'active' : ''}`}
            onClick={() => handleMobileNav('dasha', 'dasha')}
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
            {(storageHealth.showReminder || storageError) && (
              <span className="sr-only">
                {locale === 'ru' ? 'Есть напоминание о резервной копии' : 'Backup reminder'}
              </span>
            )}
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
