import type {
  PediaDockMode,
  PediaFontScale,
  PediaReadingMode,
  SanskritScriptMode,
} from '@jyotish/knowledge/routing';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChartLayers, ChartStyle, ChartViewId } from '../components/VedicChartSvg.tsx';
import type { Locale, RetrogradeStyle, TerminologyStyle } from '../i18n/terms.ts';
import { channelKey } from '../services/channel.ts';
import {
  type DesktopLayoutPreference,
  resolvePediaPresentation,
  resolveWorkspaceLayout,
} from '../services/layoutMode.ts';
import {
  type ClockFormatOverrides,
  type DismissedHints,
  type ExperienceMode,
  loadUiPrefs,
  saveUiPrefs,
  type Theme,
} from '../services/uiPrefs.ts';
import type { WorkflowPresetId } from '../services/workflowPresets.ts';
import {
  type ChartSlotsTuple,
  type DrawerTab,
  loadSavedChartSlots,
} from '../utils/chartHelpers.ts';
import {
  type ClockFormat,
  cycleEnDateFormatId,
  type DateFormatId,
  detectClockFormat,
  detectDateFormatId,
} from '../utils/dateTimeInput.ts';

export function useUiPreferences(activeDrawer: DrawerTab, pediaOpen = false) {
  const [initialPrefs] = useState(loadUiPrefs);
  const [experienceMode, setExperienceMode] = useState<ExperienceMode>(initialPrefs.experienceMode);
  const [activePresetId, setActivePresetId] = useState<WorkflowPresetId>(
    initialPrefs.activePresetId,
  );
  const [presetCustom, setPresetCustom] = useState(initialPrefs.presetCustom);
  const [showChakrasTable, setShowChakrasTable] = useState(initialPrefs.showChakrasTable);
  const [hideIdentity, setHideIdentity] = useState(initialPrefs.hideIdentity);
  const [dayCity, setDayCity] = useState(initialPrefs.dayCity);
  const [startWithDay, setStartWithDay] = useState(initialPrefs.startWithDay);
  const [pinnedCharts, setPinnedCharts] = useState(initialPrefs.pinnedCharts);
  const [tableView, setTableView] = useState(initialPrefs.tableView);
  const [theme, setTheme] = useState<Theme>(initialPrefs.theme);
  const [locale, setLocale] = useState<Locale>(initialPrefs.locale);
  const [terminology, setTerminology] = useState<TerminologyStyle>(initialPrefs.terminology);
  const [chartStyle, setChartStyle] = useState<ChartStyle>(initialPrefs.chartStyle);
  const [retroStyle, setRetroStyle] = useState<RetrogradeStyle>(initialPrefs.retroStyle);
  const [chartSlots, setChartSlots] = useState<ChartSlotsTuple>(() => loadSavedChartSlots());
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
  const [dismissedHints, setDismissedHints] = useState<DismissedHints>(initialPrefs.dismissedHints);
  const [pediaDockMode, setPediaDockMode] = useState<PediaDockMode>(initialPrefs.pediaDockMode);
  const [pediaReadingMode, setPediaReadingMode] = useState<PediaReadingMode>(
    initialPrefs.pediaReadingMode,
  );
  const [pediaSanskritScript, setPediaSanskritScript] = useState<SanskritScriptMode>(
    initialPrefs.pediaSanskritScript,
  );
  const [pediaFontScale, setPediaFontScale] = useState<PediaFontScale>(initialPrefs.pediaFontScale);
  const [layers, setLayers] = useState<ChartLayers>(initialPrefs.layers);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 800 },
  );

  const pediaPresentation = useMemo(
    () => resolvePediaPresentation(viewport.width, viewport.height, pediaDockMode),
    [viewport.width, viewport.height, pediaDockMode],
  );

  const hasDockedPedia = pediaOpen && pediaPresentation === 'docked';

  const layout = useMemo(
    () =>
      resolveWorkspaceLayout(
        viewport.width,
        viewport.height,
        desktopLayout,
        Boolean(activeDrawer && drawerPinned),
        hasDockedPedia,
      ),
    [viewport.width, viewport.height, desktopLayout, activeDrawer, drawerPinned, hasDockedPedia],
  );

  const effectiveDrawerPinned = Boolean(activeDrawer && drawerPinned && layout.canPinDrawer);

  const toggleLayer = useCallback(
    (key: keyof ChartLayers) => setLayers((prev) => ({ ...prev, [key]: !prev[key] })),
    [],
  );

  const setChartSlot = useCallback((idx: 0 | 1 | 2 | 3, view: ChartViewId) => {
    setChartSlots((prev) => {
      const next: ChartSlotsTuple = [...prev] as ChartSlotsTuple;
      next[idx] = view;
      return next;
    });
  }, []);

  const dismissChartHighlightHint = useCallback(() => {
    setDismissedHints((prev) => (prev.chartHighlight ? prev : { ...prev, chartHighlight: true }));
  }, []);

  const effectiveDateFormatId: DateFormatId =
    locale === 'ru' ? 'dmy-dot' : (enDateFormatOverride ?? detectDateFormatId('en'));
  const effectiveClockFormat: ClockFormat =
    clockFormatOverrides[locale] ?? detectClockFormat(locale);

  const handleCycleEnDateFormat = useCallback(() => {
    setEnDateFormatOverride(cycleEnDateFormatId(effectiveDateFormatId));
  }, [effectiveDateFormatId]);

  const handleToggleClockFormat = useCallback(() => {
    const next: ClockFormat = effectiveClockFormat === '24h' ? '12h' : '24h';
    setClockFormatOverrides((prev) => ({ ...prev, [locale]: next }));
  }, [effectiveClockFormat, locale]);

  // Sync HTML theme + meta theme-color
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'graphite' ? '#121417' : '#FAF8F4');
    }
  }, [theme]);

  // Persist UI preferences
  useEffect(() => {
    saveUiPrefs({
      experienceMode,
      activePresetId,
      presetCustom,
      showChakrasTable,
      hideIdentity,
      dayCity,
      startWithDay,
      pinnedCharts,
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
    });
  }, [
    experienceMode,
    activePresetId,
    presetCustom,
    showChakrasTable,
    hideIdentity,
    dayCity,
    startWithDay,
    pinnedCharts,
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
  ]);

  // Persist chart slot configuration
  useEffect(() => {
    try {
      window.localStorage.setItem(channelKey('jyotish_chart_slots'), JSON.stringify(chartSlots));
    } catch {
      // ignore storage errors
    }
  }, [chartSlots]);

  // Track viewport resize / orientation changes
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

  return {
    experienceMode,
    setExperienceMode,
    activePresetId,
    setActivePresetId,
    presetCustom,
    setPresetCustom,
    showChakrasTable,
    setShowChakrasTable,
    hideIdentity,
    setHideIdentity,
    dismissPrivacy: () => setDismissedHints((prev) => ({ ...prev, privacy: true })),
    theme,
    setTheme,
    tableView,
    setTableView,
    pinnedCharts,
    dayCity,
    setDayCity,
    startWithDay,
    setStartWithDay,
    toggleChartPin: (id: string) =>
      setPinnedCharts((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
      ),

    dismissTransits: () => setDismissedHints((prev) => ({ ...prev, transits: true })),
    dismissTransitOverlay: () => setDismissedHints((prev) => ({ ...prev, transitOverlay: true })),
    dismissDemoWelcome: () => setDismissedHints((prev) => ({ ...prev, demoWelcome: true })),
    dismissChartRotation: () => setDismissedHints((prev) => ({ ...prev, chartRotation: true })),
    dismissRashiDrishti: () => setDismissedHints((prev) => ({ ...prev, rashiDrishti: true })),
    dismissYogasHint: () => setDismissedHints((prev) => ({ ...prev, yogas: true })),
    dismissPeriodLookup: () => setDismissedHints((prev) => ({ ...prev, periodLookup: true })),
    dismissTableHint: (
      key: 'positions' | 'shadbala' | 'houses' | 'vargas' | 'nakshatras' | 'ashtakavarga',
    ) => setDismissedHints((prev) => ({ ...prev, [key]: true })),
    locale,
    setLocale,
    terminology,
    setTerminology,
    chartStyle,
    setChartStyle,
    retroStyle,
    setRetroStyle,
    chartSlots,
    setChartSlot,
    setChartSlots,
    layers,
    setLayers,
    toggleLayer,
    drawerPinned,
    setDrawerPinned,
    effectiveDrawerPinned,
    termHints,
    setTermHints,
    desktopLayout,
    setDesktopLayout,
    effectiveDateFormatId,
    effectiveClockFormat,
    handleCycleEnDateFormat,
    handleToggleClockFormat,
    dismissedHints,
    dismissChartHighlightHint,
    pediaDockMode,
    setPediaDockMode,
    pediaReadingMode,
    setPediaReadingMode,
    pediaSanskritScript,
    setPediaSanskritScript,
    pediaFontScale,
    setPediaFontScale,
    pediaPresentation,
    layout,
  };
}
