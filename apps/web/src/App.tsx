import type { CelestialBody, RashiIndex } from '@jyotish/core';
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
import {
  AppOverlays,
  DayOverlay,
  loadPrintSheet,
  PediaHost,
  PrintOverlay,
} from './components/AppOverlays.tsx';
import { AppSidebar, loadBirthDataDrawer } from './components/AppSidebar.tsx';
import { ChartsStage } from './components/ChartsStage.tsx';
import { ChunkErrorBoundary } from './components/ChunkErrorBoundary.tsx';
import type { InspectorYogaChip } from './components/GrahaInspector.tsx';
import { MobileTopbar } from './components/MobileTopbar.tsx';
import { SensitivityPopover } from './components/SensitivityPopover.tsx';
import { TermContextProvider } from './components/TermContext.tsx';
import type { ChartLayers, ChartViewId } from './components/VedicChartSvg.tsx';
import { useAppWindowEffects } from './hooks/useAppWindowEffects.ts';
import { useChartCalculation } from './hooks/useChartCalculation.ts';
import { useChartEditor } from './hooks/useChartEditor.ts';
import { useChartHydration, useSharedChartHashListener } from './hooks/useChartHydration.ts';
import { useChartPersistence } from './hooks/useChartPersistence.ts';
import { useFocusTrap } from './hooks/useFocusTrap.ts';
import { getInitialPediaRoute, usePediaNavigation } from './hooks/usePediaNavigation.ts';
import { usePwaInstall } from './hooks/usePwaInstall.ts';
import { useStorageHealth } from './hooks/useStorageHealth.ts';
import { useToast } from './hooks/useToast.ts';
import { useTransitState } from './hooks/useTransitState.ts';
import { useUiPreferences } from './hooks/useUiPreferences.ts';
import { UI_TEXT } from './i18n/terms.ts';
import { sharedAppUpdater } from './services/appUpdater.ts';
import { DEMO_CHARTS } from './services/chartDb.ts';
import type { ExperienceMode, TableView } from './services/uiPrefs.ts';
import {
  type DashaSystemId,
  WORKFLOW_PRESETS,
  type WorkflowPreset,
} from './services/workflowPresets.ts';
import {
  type CenterTab,
  type DrawerTab,
  jdToLocalTimeStr,
  type MobileSection,
  shiftIsoLocalDateTimeSeconds,
  splitIsoLocal,
} from './utils/chartHelpers.ts';
import {
  formatIsoDateForDisplay,
  formatIsoTimeForDisplay,
  getDateFormatSpec,
} from './utils/dateTimeInput.ts';
import {
  buildActiveChartKnowledgeIds,
  buildTzCompactSummary,
  buildTzUncertainty,
  buildYogaCountByLensSign,
} from './utils/tzPresentation.ts';

const SimpleReadingWorkspace = lazy(() => import('./components/SimpleReadingWorkspace.tsx'));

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
  const [pediaOpen, setPediaOpen] = useState(() => Boolean(getInitialPediaRoute()));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileDbTab, setMobileDbTab] = useState<'data' | 'saved' | 'library'>('data');
  const [printReady, setPrintReady] = useState(false);

  const { toast, showToast, clearToast } = useToast();
  const jhdInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const mobileSheetRef = useRef<HTMLDivElement>(null);

  // UI preferences & responsive layout mode
  const prefs = useUiPreferences(activeDrawer, pediaOpen);
  const anonymize = prefs.hideIdentity;
  const [dayOpen, setDayOpen] = useState(() => prefs.startWithDay && !window.location.hash);
  const { locale, terminology, layout, effectiveDrawerPinned, pediaPresentation } = prefs;
  const activePresetId = prefs.activePresetId;
  const setActivePresetId = prefs.setActivePresetId;
  const presetCustom = prefs.presetCustom;
  const setPresetCustom = prefs.setPresetCustom;
  const isMobileViewport = layout.isMobileViewport;
  const t = UI_TEXT[locale];

  // Jyotishpedia navigation & hash sync
  const {
    pediaRoute,
    setPediaRoute,
    isPediaDocked,
    isPediaFullscreen,
    isPediaMobileScreen,
    openPedia,
    closePedia,
    togglePediaFromRail,
    handleTogglePediaDock,
    handleCopyPediaLink,
    handleOpenPediaPopout,
  } = usePediaNavigation({
    pediaOpen,
    setPediaOpen,
    pediaPresentation,
    setPediaDockMode: prefs.setPediaDockMode,
    setActiveDrawer,
    locale,
    clipboardErrorToast: t.clipboardErrorToast,
    showToast,
  });

  const showDay = () => {
    setMobileMenuOpen(false);
    if (pediaOpen) closePedia();
    setDayOpen(true);
  };

  // Form / birth data editor state
  const [dateValid, setDateValid] = useState(true);
  const [timeValid, setTimeValid] = useState(true);
  const [inspectedHouse, setInspectedHouse] = useState<number | null>(null);
  const [birthTimeShiftSec, setBirthTimeShiftSec] = useState(0);
  const [rotatedD1Sign, setRotatedD1Sign] = useState<RashiIndex | null>(null);
  const [dashaSystem, setDashaSystem] = useState<DashaSystemId>('vimshottari');
  const [autoOpenTransits, setAutoOpenTransits] = useState(false);

  // If prefs predate persisted preset state (or slots/layers survived from an
  // older session), never claim that the default task still applies.
  const initialPresetCheckRef = useRef({
    done: false,
    presetCustom: prefs.presetCustom,
    activePresetId: prefs.activePresetId,
    chartSlots: prefs.chartSlots,
    tableView: prefs.tableView,
    layers: prefs.layers,
  });
  useEffect(() => {
    const snap = initialPresetCheckRef.current;
    if (snap.done) return;
    snap.done = true;
    if (snap.presetCustom || snap.activePresetId !== 'reading') return;
    const reading = WORKFLOW_PRESETS.find((p) => p.id === 'reading');
    if (!reading) return;
    const slotsMatch =
      !reading.slots || reading.slots.every((slot, i) => slot === snap.chartSlots[i]);
    const tableMatch = !reading.tableView || reading.tableView === snap.tableView;
    const layersMatch =
      !reading.layersPatch ||
      Object.entries(reading.layersPatch).every(
        ([key, value]) => Boolean(snap.layers[key as keyof ChartLayers]) === value,
      );
    if (!slotsMatch || !tableMatch || !layersMatch) setPresetCustom(true);
  }, [setPresetCustom]);

  const resetEventSelectionRef = useRef<() => void>(() => {});
  const clearSelection = useCallback(() => {
    resetEventSelectionRef.current();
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
      onSyncUtcOffset: editor.syncAutoUtcOffset,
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
  const activeIdRef = useRef(editor.activeId);
  activeIdRef.current = editor.activeId;

  // IndexedDB hydration, Famous Library lazy load, cross-tab sync, beforeunload & deferred boot
  const hydration = useChartHydration({
    locale,
    editor,
    activeDrawer,
    isMobileViewport,
    mobileSection,
    dirtyRef,
    activeIdRef,
    savedUpdatedAtRef,
    chartReady: Boolean(res),
    epheStatus: epheStatus.status,
    loadPrintSheet,
    setPrintReady,
    showToast,
  });
  const { savedCharts, setSavedCharts, storageError, setStorageError, famousById } = hydration;

  const toggleIdentity = () => {
    prefs.setHideIdentity(!anonymize);
    if (anonymize) return;
    hydration.setDbFilter('');
    clearToast();
    editor.setCityDropdownOpen(false);
    editor.setCityQuery('');
    if (!prefs.dismissedHints.privacy) {
      showToast(
        `${t.privacyTip}${locale === 'ru' ? ' Подробнее в ⓘ у имени.' : ' See ⓘ by the name.'}`,
        {
          undoLabel: locale === 'ru' ? 'Понятно' : 'Got it',
          onUndo: prefs.dismissPrivacy,
          ms: 14000,
        },
      );
    }
  };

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

  const mobileSheetOpen = Boolean(
    res &&
      selectedGraha &&
      prefs.experienceMode !== 'simple' &&
      isMobileViewport &&
      !pediaOpen &&
      !inlineOnPhone &&
      !(layout.isMobileLandscape && mobileSection === 'charts'),
  );
  useFocusTrap(mobileSheetRef, mobileSheetOpen);

  const displayChartTitle = anonymize ? t.nativeAnon : editor.chartName;
  const closeDrawer = useCallback(() => setActiveDrawer(null), []);
  const closeMobileMenu = useCallback(() => setMobileMenuOpen(false), []);
  const closeMobileSheet = useCallback(() => setSelectedGraha(null), [setSelectedGraha]);

  const updateSnapshot = useAppWindowEffects({
    locale,
    dirty,
    displayChartTitle,
    birthDate: editor.birthDate,
    anonymize,
    activeDrawer,
    effectiveDrawerPinned,
    onCloseDrawer: closeDrawer,
    mobileMenuOpen,
    onCloseMobileMenu: closeMobileMenu,
    mobileSheetOpen,
    onCloseMobileSheet: closeMobileSheet,
    activeIdRef,
    famousById,
    reLocalizeFamousIfUntouched: editor.reLocalizeFamousIfUntouched,
  });

  // Live clock, event-date transits, and Simple mode's independent "today" sky
  const {
    nowJd,
    event,
    setEvent,
    resetEventSelection,
    eventClock,
    formatPeriod,
    chartTransitSky,
    chartTransitLabel,
    simpleTodaySky,
    simpleTodayDate,
    simpleTodayPlace,
    handleShiftTransit,
    handleResetTransitNow,
  } = useTransitState({
    chart: res,
    epheStatus: epheStatus.status,
    transitsLayerEnabled: Boolean(prefs.layers.transits),
    experienceMode: prefs.experienceMode,
    locale,
    anonymize,
    effectiveDateFormatId: prefs.effectiveDateFormatId,
    effectiveClockFormat: prefs.effectiveClockFormat,
    birthPlace: editor,
  });
  resetEventSelectionRef.current = resetEventSelection;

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
  const markPresetCustom = useCallback(() => setPresetCustom(true), [setPresetCustom]);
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
      setPresetCustom,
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

  // CRUD, import/export, print & share handlers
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

  const handleSafeReloadApp = useCallback(() => {
    if (!canLeaveChart()) return;
    void sharedAppUpdater.applyUpdate();
  }, [canLeaveChart]);

  useSharedChartHashListener({
    canLeaveChart,
    loadSharedRef: hydration.loadSharedRef,
    setDayOpen,
    setPediaOpen,
    switchMobileSection,
  });

  // Derived values for charts, yogas, TZ summary, and print title
  const activeYoga = hoveredYoga ?? pinnedYoga;
  const yogaCountByLensSign = useMemo(() => buildYogaCountByLensSign(yogaReport), [yogaReport]);
  const activeChartKnowledgeIds = useMemo(
    () => buildActiveChartKnowledgeIds(yogaReport, res),
    [yogaReport, res],
  );

  const handleShowYogaOnChart = useCallback(
    (yoga: DetectedYoga) => {
      setPinnedYoga(yoga);
      setHoveredYoga(null);
      const existingSlot = prefs.chartSlots.indexOf(yoga.lens);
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
          if (pinnedYoga?.id === y.id) setPinnedYoga(null);
          else handleShowYogaOnChart(y);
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
  const tzCompactSummary = useMemo(
    () =>
      buildTzCompactSummary(editor.isManualOffset, editor.utcOffsetMinutes, tzResolution, locale),
    [editor.isManualOffset, editor.utcOffsetMinutes, tzResolution, locale],
  );
  const tzUncertainty = useMemo(
    () => buildTzUncertainty(tzResolution, editor.utcOffsetMinutes),
    [tzResolution, editor.utcOffsetMinutes],
  );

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
    [
      setActivePresetId,
      setPresetCustom,
      prefs.setExperienceMode,
      prefs.setChartSlots,
      prefs.setLayers,
      prefs.setTableView,
      isMobileViewport,
      switchMobileSection,
      showToast,
      locale,
    ],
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

  const bookmarks = !anonymize &&
    prefs.pinnedCharts.some((id) => hydration.savedChartIds.has(id)) && (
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
                title={`${record.name} · ${record.localDateTime.replace('T', ' ')}`}
                onClick={() => openSavedChart(record)}
              >
                {record.name}
              </button>
              <button
                type="button"
                title={locale === 'ru' ? 'Убрать из закладок' : 'Remove bookmark'}
                aria-label={`${locale === 'ru' ? 'Убрать из закладок · ' : 'Remove bookmark · '}${record.name}`}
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

        <DayOverlay
          open={dayOpen}
          onClose={() => setDayOpen(false)}
          onReloadApp={handleSafeReloadApp}
          prefs={prefs}
          editor={editor}
          epheStatus={epheStatus.status}
          pediaOpen={pediaOpen}
          dayChartCity={dayChartCity}
          res={res}
          anonymize={anonymize}
          chartHeading={chartHeading}
        />

        {/* MOBILE-ONLY TOP BAR */}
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
        <PrintOverlay
          res={res}
          canExport={canExport}
          printReady={printReady}
          onReloadApp={handleSafeReloadApp}
          prefs={prefs}
          editor={editor}
          displayChartTitle={displayChartTitle}
          displayPlace={displayPlace}
          anonymize={anonymize}
          nowJd={nowJd}
          sunriseStr={sunriseStr}
          sunsetStr={sunsetStr}
          yogaReport={yogaReport}
          yogaCountByLensSign={yogaCountByLensSign}
          timeCorridorMin={timeCorridorMin}
          tzUncertainty={tzUncertainty}
          showChalitCusps={showChalitCusps}
        />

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

          <AppSidebar
            prefs={prefs}
            editor={editor}
            hydration={hydration}
            storageHealth={storageHealth}
            pwaInstall={pwaInstall}
            activeDrawer={activeDrawer}
            onCloseDrawer={closeDrawer}
            mobileSection={mobileSection}
            mobileDbTab={mobileDbTab}
            onChangeMobileDbTab={setMobileDbTab}
            incomplete={incomplete}
            anonymize={anonymize}
            displayChartTitle={displayChartTitle}
            saveBlocked={saveBlocked}
            zoneProblem={zoneProblem}
            tzResolution={tzResolution}
            tzCompactSummary={tzCompactSummary}
            tzExplanation={tzExplanation}
            tzSourceLabel={tzSourceLabel}
            onDateValidity={setDateValid}
            onTimeValidity={setTimeValid}
            onToggleIdentity={toggleIdentity}
            canLeaveChart={canLeaveChart}
            onSaveChart={() => void handleSaveChart()}
            onExportJhd={handleExportJhd}
            onRequestStorageProtection={() => void handleRequestStorageProtection()}
            onOpenInstall={handleOpenInstall}
            onImportJhdClick={() => jhdInputRef.current?.click()}
            onExportJson={() => void handleExportJson()}
            onImportJsonClick={() => jsonInputRef.current?.click()}
            onSelectSavedChart={openSavedChart}
            onDeleteChart={(c) => void handleDeleteChart(c)}
            onOpenFamousChart={handleOpenFamousChart}
            onSaveFamousToMyCharts={(entry) => void handleSaveFamousToMyCharts(entry)}
            onReloadApp={handleSafeReloadApp}
          />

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
                        hydration.setDbView('saved');
                        switchMobileSection('db');
                      } else setActiveDrawer('db');
                    }}
                    onOpenAi={openAiModal}
                    onSwitchToAstrologer={(opts) => {
                      const leavesThroughHouse = Boolean(opts?.openHouse);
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
                            : `${locale === 'ru' ? 'Уже открыта в окне ' : 'Already in slot '}${existing + 1}`,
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
                  saveBlocked={saveBlocked}
                  onSaveChart={() => void handleSaveChart()}
                  onReloadApp={handleSafeReloadApp}
                />
              </>
            )}
          </div>

          {(isPediaFullscreen || isPediaDocked) && (
            <PediaHost
              presentation={isPediaDocked ? 'docked' : 'workspace'}
              route={pediaRoute}
              returnToDay={dayOpen}
              onNavigate={setPediaRoute}
              onClose={() => {
                closePedia();
                if (isPediaMobileScreen && !dayOpen) returnToMobileChart();
              }}
              onReloadApp={handleSafeReloadApp}
              prefs={prefs}
              onToggleDock={handleTogglePediaDock}
              onOpenPopout={handleOpenPediaPopout}
              onCopyLink={(r) => void handleCopyPediaLink(r)}
              onToast={(msg) => showToast(msg)}
              activeChartKnowledgeIds={activeChartKnowledgeIds}
              activeChartTitle={displayChartTitle}
            />
          )}
        </main>

        {/* MOBILE FULL-SCREEN JYOTISHPEDIA */}
        {isPediaMobileScreen && (
          <PediaHost
            presentation="mobile-screen"
            route={pediaRoute}
            returnToDay={dayOpen}
            onNavigate={setPediaRoute}
            onClose={() => {
              closePedia();
              if (!dayOpen) returnToMobileChart();
            }}
            onReloadApp={handleSafeReloadApp}
            prefs={prefs}
            onToggleDock={handleTogglePediaDock}
            onOpenPopout={handleOpenPediaPopout}
            onCopyLink={(r) => void handleCopyPediaLink(r)}
            onToast={(msg) => showToast(msg)}
            activeChartKnowledgeIds={activeChartKnowledgeIds}
            activeChartTitle={displayChartTitle}
          />
        )}

        <AppOverlays
          prefs={prefs}
          editor={editor}
          res={res}
          yogaReport={yogaReport}
          nowJd={nowJd}
          event={event}
          eventClock={eventClock}
          timeCorridorMin={timeCorridorMin}
          anonymize={anonymize}
          dirty={dirty}
          savedChartsCount={savedCharts.length}
          storageHealth={storageHealth}
          pwaInstall={pwaInstall}
          updateSnapshot={updateSnapshot}
          selectedGraha={selectedGraha}
          onSelectGraha={setSelectedGraha}
          selectedGrahaYogaChips={selectedGrahaYogaChips}
          mobileSheetOpen={mobileSheetOpen}
          mobileSheetRef={mobileSheetRef}
          onReturnToMobileChart={returnToMobileChart}
          aiModalOpen={aiModalOpen}
          onCloseAiModal={() => setAiModalOpen(false)}
          settingsModalOpen={settingsModalOpen}
          onCloseSettingsModal={() => setSettingsModalOpen(false)}
          installModalOpen={installModalOpen}
          onCloseInstallModal={() => setInstallModalOpen(false)}
          onToggleLayer={handleToggleLayer}
          onRequestStorageProtection={() => void handleRequestStorageProtection()}
          onOpenInstall={handleOpenInstall}
          onExportJson={() => void handleExportJson()}
          onImportJsonClick={() => jsonInputRef.current?.click()}
          onCheckUpdates={handleCheckForUpdates}
          onSaveAndUpdate={handleSaveAndApplyUpdate}
          onReloadApp={handleSafeReloadApp}
          epheSyncBanner={epheSyncBanner}
          epheFraction={epheStatus.fraction}
          dayOpen={dayOpen}
          pediaOpen={pediaOpen}
          toast={toast}
          onClearToast={clearToast}
          showToast={showToast}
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
      </div>
    </TermContextProvider>
  );
}
