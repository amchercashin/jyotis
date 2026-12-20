import { decodeChartFromHash, type SavedChartRecord } from '@jyotish/core';
import { type MutableRefObject, useEffect, useMemo, useRef, useState } from 'react';
import {
  type FamousChartCategory,
  type FamousChartEntry,
  matchesFamousQuery,
} from '../data/roddenMeta.ts';
import { STARTER_CHARTS_BY_ID } from '../data/starterCharts.ts';
import type { Locale } from '../i18n/terms.ts';
import { sharedAppUpdater } from '../services/appUpdater.ts';
import { registerServiceWorkerDeferred } from '../services/bootProgress.ts';
import { chartRepository, subscribeChartChanges } from '../services/chartDb.ts';
import { clearChartDraft, readChartDraft } from '../services/chartDraft.ts';
import { ensureOfflineCitiesIndexed } from '../services/geoService.ts';
import type { CenterTab, DbPanelTab, DrawerTab, MobileSection } from '../utils/chartHelpers.ts';
import type { useChartEditor } from './useChartEditor.ts';
import type { ShowToastFn } from './useToast.ts';

let famousChartsModulePromise: Promise<typeof import('../data/famousCharts.ts')> | null = null;
function loadFamousChartsModule(): Promise<typeof import('../data/famousCharts.ts')> {
  if (!famousChartsModulePromise) {
    famousChartsModulePromise = import('../data/famousCharts.ts').catch((err) => {
      famousChartsModulePromise = null;
      throw err;
    });
  }
  return famousChartsModulePromise;
}

interface UseChartHydrationParams {
  pinnedCharts: readonly string[];
  locale: Locale;
  editor: ReturnType<typeof useChartEditor>;
  activeDrawer: DrawerTab;
  isMobileViewport: boolean;
  mobileSection: MobileSection;
  dirtyRef: MutableRefObject<boolean>;
  activeIdRef: MutableRefObject<string>;
  savedUpdatedAtRef: MutableRefObject<string | null>;
  chartReady: boolean;
  epheStatus: string;
  loadPrintSheet: () => Promise<unknown>;
  setPrintReady: (ready: boolean) => void;
  showToast: ShowToastFn;
}

/**
 * Manages the IndexedDB chart list, lazy Famous Library loading & filtering,
 * initial boot hydration (one-shot #chart link + draft recovery), cross-tab
 * sync, beforeunload dirty protection, and post-paint deferred boot tasks.
 */
export function useChartHydration({
  pinnedCharts,
  locale,
  editor,
  activeDrawer,
  isMobileViewport,
  mobileSection,
  dirtyRef,
  activeIdRef,
  savedUpdatedAtRef,
  chartReady,
  epheStatus,
  loadPrintSheet,
  setPrintReady,
  showToast,
}: UseChartHydrationParams) {
  // Capture the one-shot chart hash during the first render. StrictMode runs
  // mount effects twice; the first run consumes the hash via replaceState, so
  // re-decoding window.location.hash in the second run would lose the chart.
  const [initialSharedChart] = useState(() =>
    typeof window !== 'undefined' ? decodeChartFromHash(window.location.hash) : null,
  );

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

  const initialPins = useRef(pinnedCharts);
  const deferredTasksStartedRef = useRef(false);
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const showToastRef = useRef(showToast);
  showToastRef.current = showToast;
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
  const setCitiesIndexingRef = useRef(editor.setCitiesIndexing);
  setCitiesIndexingRef.current = editor.setCitiesIndexing;
  const setCitiesErrorRef = useRef(editor.setCitiesError);
  setCitiesErrorRef.current = editor.setCitiesError;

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

  // Seed IndexedDB & decode URL hash chart / draft on mount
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
      .list(draft ? [...initialPins.current, draft.record.id] : initialPins.current)
      .then((list) => {
        if (cancelled) return;
        setStorageError(null);
        setSavedCharts(list);
        if (shared) return;
        const ru = localeRef.current === 'ru';
        if (draft) {
          const undoLabel = ru ? 'Сбросить черновик' : 'Discard draft';
          showToastRef.current(
            ru ? 'Восстановлен несохранённый черновик' : 'Restored an unsaved draft',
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
        const ru = localeRef.current === 'ru';
        if (draft) {
          showToastRef.current(
            ru
              ? 'Восстановлен несохранённый черновик, но список карт недоступен'
              : 'An unsaved draft was restored, but the chart list is unavailable',
            {
              undoLabel: ru ? 'Сбросить черновик' : 'Discard draft',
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
  }, [initialSharedChart, activeIdRef, dirtyRef]);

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
  }, [dirtyRef]);

  // Low-priority background tasks AFTER first chart paints & DE441 settles
  useEffect(() => {
    if (!chartReady || deferredTasksStartedRef.current) return;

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

    if (epheStatus === 'ready' || epheStatus === 'error') {
      const tId = window.setTimeout(runDeferred, 120);
      return () => window.clearTimeout(tId);
    }

    const fallbackId = window.setTimeout(runDeferred, 4500);
    return () => window.clearTimeout(fallbackId);
  }, [chartReady, epheStatus, loadPrintSheet, setPrintReady]);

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
  }, [locale, showToast, activeIdRef, savedUpdatedAtRef, dirtyRef]);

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

  return {
    savedCharts,
    setSavedCharts,
    storageError,
    setStorageError,
    dbView,
    setDbView,
    dbFilter,
    setDbFilter,
    libraryFilter,
    setLibraryFilter,
    libraryCategory,
    setLibraryCategory,
    libraryOnlyVerified,
    setLibraryOnlyVerified,
    famousLibrary,
    famousById,
    filteredSaved,
    existingFolders,
    savedChartIds,
    filteredLibrary,
    loadSharedRef,
  };
}

/**
 * Listens for live #chart=... hash pastes in an already-open tab, confirms
 * before discarding dirty edits, consumes the hash, and loads the snapshot.
 */
export function useSharedChartHashListener({
  canLeaveChart,
  loadSharedRef,
  setDayOpen,
  setPediaOpen,
  switchMobileSection,
}: {
  canLeaveChart: () => boolean;
  loadSharedRef: MutableRefObject<ReturnType<typeof useChartEditor>['loadSharedChart']>;
  setDayOpen: (open: boolean) => void;
  setPediaOpen: (open: boolean) => void;
  switchMobileSection: (sec: MobileSection, tab?: CenterTab) => void;
}) {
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
  }, [canLeaveChart, loadSharedRef, setDayOpen, setPediaOpen, switchMobileSection]);
}
