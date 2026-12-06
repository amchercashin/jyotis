import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ChartLayers, ChartStyle, ChartViewId } from '../components/VedicChartSvg.tsx';
import type { Locale, RetrogradeStyle, TerminologyStyle } from '../i18n/terms.ts';
import {
  resolveWorkspaceLayout,
  type DesktopLayoutPreference,
} from '../services/layoutMode.ts';
import {
  loadUiPrefs,
  saveUiPrefs,
  type ClockFormatOverrides,
  type DismissedHints,
  type Theme,
} from '../services/uiPrefs.ts';
import {
  cycleEnDateFormatId,
  detectClockFormat,
  detectDateFormatId,
  type ClockFormat,
  type DateFormatId,
} from '../utils/dateTimeInput.ts';
import {
  loadSavedChartSlots,
  type ChartSlotsTuple,
  type DrawerTab,
} from '../utils/chartHelpers.ts';

export function useUiPreferences(activeDrawer: DrawerTab) {
  const [initialPrefs] = useState(loadUiPrefs);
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
  const [dismissedHints, setDismissedHints] = useState<DismissedHints>(
    initialPrefs.dismissedHints,
  );
  const [layers, setLayers] = useState<ChartLayers>(initialPrefs.layers);
  const [viewport, setViewport] = useState<{ width: number; height: number }>(() =>
    typeof window !== 'undefined'
      ? { width: window.innerWidth, height: window.innerHeight }
      : { width: 1280, height: 800 },
  );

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

  // Persist chart slot configuration
  useEffect(() => {
    try {
      window.localStorage.setItem('jyotish_chart_slots', JSON.stringify(chartSlots));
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
    theme,
    setTheme,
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
    layers,
    toggleLayer,
    layout,
  };
}
