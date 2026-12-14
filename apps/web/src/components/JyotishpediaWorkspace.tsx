import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_KNOWLEDGE_ENTRIES,
  BUNDLED_CHAPTERS,
  CATEGORY_LABELS,
  KNOWLEDGE_CATEGORIES,
  TREATISES,
  TREATISE_LIST,
  arePediaRoutesEqual,
  compareChapterKeys,
  createChapterTemplate,
  formatSourceRef,
  getEntriesByTreatise,
  getKnowledgeEntry,
  getKnowledgeScale,
  getReferencedChaptersByTreatise,
  searchKnowledge,
  sourceRefToPediaRoute,
  type ChapterSummary,
  type CorpusManifest,
  type KnowledgeCategory,
  type KnowledgeEntry,
  type PediaFontScale,
  type PediaReadingMode,
  type PediaRoute,
  type SanskritScriptMode,
  type TreatiseId,
} from '@jyotish/knowledge';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ExternalLink,
  FileUp,
  Link2,
  Maximize2,
  Moon,
  PanelLeft,
  Search,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { Locale, TerminologyStyle } from '../i18n/terms.ts';
import {
  deleteLocalChapter,
  listLocalChapters,
  loadCorpusManifest,
  loadTreatiseChapter,
  saveLocalChapter,
  type LoadedChapterResult,
  type LocalChapterSummary,
} from '../services/treatiseTextLoader.ts';
import type { Theme } from '../services/uiPrefs.ts';
import { downloadTextFile } from '../utils/chartHelpers.ts';
import '../styles/jyotishpedia.css';
import { ChapterReader } from './ChapterReader.tsx';

export type JyotishpediaPresentation = 'mobile-screen' | 'workspace' | 'docked' | 'standalone';

export interface JyotishpediaWorkspaceProps {
  route: PediaRoute;
  onNavigate: (route: PediaRoute) => void;
  onClose?: () => void;
  returnToDay?: boolean;
  presentation: JyotishpediaPresentation;
  locale: Locale;
  terminology: TerminologyStyle;
  theme?: Theme;
  onToggleTheme?: () => void;
  onChangeLocale?: (next: Locale) => void;
  onOpenFullApp?: () => void;
  canDockPedia?: boolean;
  onToggleDock?: () => void;
  onOpenPopout?: (route: PediaRoute) => void;
  onCopyLink?: (route: PediaRoute) => void;
  onToast?: (msg: string) => void;
  readingMode: PediaReadingMode;
  onChangeReadingMode: (mode: PediaReadingMode) => void;
  sanskritScript: SanskritScriptMode;
  onChangeSanskritScript: (script: SanskritScriptMode) => void;
  fontScale: PediaFontScale;
  onChangeFontScale: (scale: PediaFontScale) => void;
  activeChartKnowledgeIds?: ReadonlySet<string>;
  activeChartTitle?: string;
}

interface UnifiedChapterItem {
  readonly chapter: string;
  readonly title?: { readonly ru: string; readonly en: string };
  readonly hasFullText: boolean;
  readonly textSource?: 'corpus' | 'local';
  readonly verseCount?: number;
  readonly synopsisCount?: number;
  readonly refEntriesCount: number;
  readonly verseRefs: readonly string[];
  readonly hasActiveChartMatch: boolean;
}

const LEVEL_LABELS = {
  ru: { basic: 'Базовый', intermediate: 'Средний', advanced: 'Профи' },
  en: { basic: 'Basic', intermediate: 'Intermediate', advanced: 'Advanced' },
} as const;

export function JyotishpediaWorkspace({
  route,
  onNavigate,
  onClose,
  returnToDay = false,
  presentation,
  locale,
  terminology,
  theme,
  onToggleTheme,
  onChangeLocale,
  onOpenFullApp,
  canDockPedia = false,
  onToggleDock,
  onOpenPopout,
  onCopyLink,
  onToast,
  readingMode,
  onChangeReadingMode,
  sanskritScript,
  onChangeSanskritScript,
  fontScale,
  onChangeFontScale,
  activeChartKnowledgeIds,
  activeChartTitle,
}: JyotishpediaWorkspaceProps) {
  const ru = locale === 'ru';

  // Navigation history stack inside Jyotishpedia
  const [history, setHistory] = useState<PediaRoute[]>([route]);
  const [historyIdx, setHistoryIdx] = useState(0);
  const navigatingHistoryRef = useRef(false);

  // Sync external route changes (e.g. clicking a term in the chart while docked) into history
  useEffect(() => {
    if (navigatingHistoryRef.current) {
      navigatingHistoryRef.current = false;
      return;
    }
    setHistory((prev) => {
      const current = prev[historyIdx];
      if (current && arePediaRoutesEqual(current, route)) {
        return prev;
      }
      const next = [...prev.slice(0, historyIdx + 1), route].slice(-40);
      setHistoryIdx(next.length - 1);
      return next;
    });
  }, [route, historyIdx]);

  const navigate = useCallback(
    (next: PediaRoute) => {
      onNavigate(next);
    },
    [onNavigate],
  );

  const canGoBack = historyIdx > 0;
  const canGoForward = historyIdx < history.length - 1;

  const goBack = useCallback(() => {
    if (historyIdx <= 0) return;
    const prevRoute = history[historyIdx - 1];
    if (!prevRoute) return;
    navigatingHistoryRef.current = true;
    setHistoryIdx(historyIdx - 1);
    onNavigate(prevRoute);
  }, [history, historyIdx, onNavigate]);

  const goForward = useCallback(() => {
    if (historyIdx >= history.length - 1) return;
    const nextRoute = history[historyIdx + 1];
    if (!nextRoute) return;
    navigatingHistoryRef.current = true;
    setHistoryIdx(historyIdx + 1);
    onNavigate(nextRoute);
  }, [history, historyIdx, onNavigate]);

  // Sidebar mode & search state
  const [sidebarMode, setSidebarMode] = useState<'glossary' | 'treatises'>(() =>
    route.view === 'glossary' ? 'glossary' : 'treatises',
  );
  const [query, setQuery] = useState('');
  const [chapterQuery, setChapterQuery] = useState('');
  const [expandedIndex, setExpandedIndex] = useState(false);
  const treeRef = useRef<HTMLDivElement>(null);
  const [category, setCategory] = useState<KnowledgeCategory | 'all'>(() =>
    route.view === 'glossary' && route.category ? route.category : 'all',
  );
  const [activeTreatiseId, setActiveTreatiseId] = useState<TreatiseId>(() =>
    route.view === 'treatise' || route.view === 'chapter' ? route.treatiseId : 'bphs',
  );

  // Responsive sidebar visibility:
  // - workspace / standalone: visible by default on wide screens, collapsible
  // - docked: closed by default when inspecting a specific term/chapter so reading gets max width
  // - mobile-screen: shows list when opening generic `#pedia`, shows detail when opening a specific term/chapter
  const hasSpecificTarget =
    (route.view === 'glossary' && Boolean(route.termId)) ||
    route.view === 'treatise' ||
    route.view === 'chapter';

  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    if (presentation === 'docked') return !hasSpecificTarget;
    if (presentation === 'mobile-screen') return !hasSpecificTarget;
    return true;
  });

  // Keep sidebar mode & mobile detail screen in sync with incoming route changes
  useEffect(() => {
    if (route.view === 'glossary') {
      setSidebarMode('glossary');
      if (route.category) setCategory(route.category);
      if (route.termId && (presentation === 'mobile-screen' || presentation === 'docked')) {
        setSidebarOpen(false);
      }
    } else {
      setSidebarMode('treatises');
      setActiveTreatiseId(route.treatiseId);
      if (presentation === 'mobile-screen' || presentation === 'docked') {
        setSidebarOpen(false);
      }
    }
  }, [route, presentation]);

  // Corpus manifest + local IndexedDB chapters + active chapter document
  const [manifest, setManifest] = useState<CorpusManifest | null>(null);
  const [localChapters, setLocalChapters] = useState<readonly LocalChapterSummary[]>([]);
  const [loadedChapter, setLoadedChapter] = useState<{
    request: string;
    result: LoadedChapterResult | null;
  } | null>(null);
  const [localVersion, setLocalVersion] = useState(0);

  const importFileInputRef = useRef<HTMLInputElement>(null);
  const readingPaneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void loadCorpusManifest().then((m) => {
      if (!cancelled) setManifest(m);
    });
    return () => {
      cancelled = true;
    };
  }, [localVersion]);

  useEffect(() => {
    let cancelled = false;
    void listLocalChapters().then((items) => {
      if (!cancelled) setLocalChapters(items);
    });
    return () => {
      cancelled = true;
    };
  }, [localVersion]);

  const activeChapterTreatise = route.view === 'chapter' ? route.treatiseId : null;
  const activeChapterKey = route.view === 'chapter' ? route.chapter : null;

  // A verse in a shared citation is numbered in the bundled edition.
  // A local file can still be opened from the chapter list or immediately after import.
  const edition =
    route.view === 'chapter'
      ? (route.edition ??
        (BUNDLED_CHAPTERS[route.treatiseId] && (route.verseRef || route.highlightTermId)
          ? 'corpus'
          : 'auto'))
      : 'auto';
  const request = `${activeChapterTreatise}/${activeChapterKey}/${localVersion}/${edition}`;
  const resolved = loadedChapter?.request === request ? loadedChapter : null;
  const chapterAvailable =
    activeChapterTreatise &&
    activeChapterKey &&
    (manifest?.treatises[activeChapterTreatise]?.chapters.some(
      (c) => c.chapter === activeChapterKey,
    ) ??
      (/^[1-9]\d*$/.test(activeChapterKey) &&
        Number(activeChapterKey) <= (BUNDLED_CHAPTERS[activeChapterTreatise] ?? 0)));
  const hasLocalChapter = localChapters.some(
    (c) =>
      c.assetPath.startsWith(`local:${activeChapterTreatise}:`) && c.chapter === activeChapterKey,
  );
  const localEdition = resolved?.result?.source === 'local' || edition === 'local';

  useEffect(() => {
    if (!activeChapterTreatise || !activeChapterKey) {
      setLoadedChapter(null);
      return;
    }
    let cancelled = false;
    void loadTreatiseChapter(activeChapterTreatise, activeChapterKey, edition)
      .then((result) => {
        if (!cancelled) setLoadedChapter({ request, result });
      })
      .catch(() => {
        if (!cancelled) setLoadedChapter({ request, result: null });
      });
    return () => {
      cancelled = true;
    };
  }, [activeChapterTreatise, activeChapterKey, edition, request]);

  // Reset scroll to top on glossary/treatise transitions
  const routeScrollKey =
    route.view === 'glossary'
      ? `g:${route.termId ?? ''}`
      : route.view === 'treatise'
        ? `t:${route.treatiseId}`
        : `c:${route.treatiseId}:${route.chapter}`;

  useEffect(() => {
    if (routeScrollKey && readingPaneRef.current) {
      readingPaneRef.current.scrollTop = 0;
    }
  }, [routeScrollKey]);

  // Keyboard shortcuts: Escape closes sidebar overlay (or closes fullscreen/mobile view), Alt+Left/Right navigates history
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const dialog = document.activeElement?.closest('[role="dialog"]');
      if (e.defaultPrevented || (dialog && dialog !== shellRef.current)) return;
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        goBack();
        return;
      }
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        goForward();
        return;
      }
      if (e.key === 'Escape') {
        const active = document.activeElement;
        if (active && active.tagName === 'INPUT') {
          (active as HTMLElement).blur();
          return;
        }
        if (presentation === 'docked') {
          if (sidebarOpen) setSidebarOpen(false);
          return;
        }
        if (presentation === 'workspace' || presentation === 'mobile-screen') {
          onClose?.();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goBack, goForward, onClose, presentation, sidebarOpen]);

  // Glossary filtering & selected term
  const filteredEntries = useMemo(
    () => searchKnowledge(ALL_KNOWLEDGE_ENTRIES, query, category, locale),
    [query, category, locale],
  );

  // Typing selects the first matching article if the previous one dropped out.
  // Following an explicit link clears conflicting filters, including on Back.
  const targetId = route.view === 'glossary' ? route.termId : undefined;
  const target = targetId ? getKnowledgeEntry(targetId) : undefined;
  const targetVisible = !!target && filteredEntries.some((entry) => entry.id === target.id);
  const lastTarget = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (lastTarget.current === targetId) return;
    lastTarget.current = targetId;
    if (target && !targetVisible) {
      setQuery('');
      setCategory('all');
    }
  }, [targetId, target, targetVisible]);
  const selectedEntry: KnowledgeEntry | undefined =
    route.view !== 'glossary'
      ? undefined
      : targetVisible || (targetId && !target)
        ? target
        : filteredEntries[0];
  const visibleRoute: PediaRoute = selectedEntry
    ? { view: 'glossary', termId: selectedEntry.id }
    : route.view === 'chapter' && localEdition
      ? { ...route, edition: 'local' }
      : route;

  // Build unified chapter index for the selected treatise (manifest + local IndexedDB + referenced glossary citations)
  const buildUnifiedChapters = useCallback(
    (trId: TreatiseId): readonly UnifiedChapterItem[] => {
      const referenced = getReferencedChaptersByTreatise(ALL_KNOWLEDGE_ENTRIES, trId);
      const manifestChs: readonly ChapterSummary[] = manifest?.treatises[trId]?.chapters ?? [];
      const localChs = localChapters.filter((c) => c.assetPath.startsWith(`local:${trId}:`));

      const map = new Map<string, UnifiedChapterItem>();

      for (const ref of referenced) {
        const hasActiveChartMatch = ref.entries.some((e) => activeChartKnowledgeIds?.has(e.id));
        map.set(ref.chapter, {
          chapter: ref.chapter,
          hasFullText: false,
          refEntriesCount: ref.entries.length,
          verseRefs: ref.verseRefs,
          hasActiveChartMatch,
        });
      }

      for (const ch of manifestChs) {
        const existing = map.get(ch.chapter);
        map.set(ch.chapter, {
          chapter: ch.chapter,
          title: ch.title,
          hasFullText: true,
          textSource: 'corpus',
          verseCount: ch.verseCount,
          synopsisCount: ch.synopsisCount ?? 0,
          refEntriesCount: existing?.refEntriesCount ?? 0,
          verseRefs: existing?.verseRefs ?? [],
          hasActiveChartMatch: existing?.hasActiveChartMatch ?? false,
        });
      }

      for (const loc of localChs) {
        const existing = map.get(loc.chapter);
        map.set(loc.chapter, {
          chapter: loc.chapter,
          title: loc.title,
          hasFullText: true,
          textSource: 'local',
          verseCount: loc.verseCount,
          refEntriesCount: existing?.refEntriesCount ?? 0,
          verseRefs: existing?.verseRefs ?? [],
          hasActiveChartMatch: existing?.hasActiveChartMatch ?? false,
        });
      }

      return [...map.values()].sort((a, b) => compareChapterKeys(a.chapter, b.chapter));
    },
    [manifest, localChapters, activeChartKnowledgeIds],
  );

  const activeTreatiseChapters = useMemo(
    () => buildUnifiedChapters(activeTreatiseId),
    [buildUnifiedChapters, activeTreatiseId],
  );

  const chapterFilter = chapterQuery.toLowerCase().trim().replace(/ё/g, 'е');
  const filteredChapters = activeTreatiseChapters.filter(
    (ch) =>
      !chapterFilter ||
      ch.chapter.startsWith(chapterFilter) ||
      [ch.title?.ru, ch.title?.en].some((t) =>
        t?.toLowerCase().replace(/ё/g, 'е').includes(chapterFilter),
      ),
  );
  useEffect(() => {
    setChapterQuery('');
    setExpandedIndex(Boolean(activeChapterKey));
  }, [activeTreatiseId, activeChapterKey]);
  useEffect(() => {
    if (sidebarOpen && expandedIndex && activeChapterKey && !chapterFilter) {
      treeRef.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest' });
    }
  }, [
    activeChapterKey,
    sidebarOpen,
    expandedIndex,
    chapterFilter,
    activeTreatiseChapters.length,
    sidebarMode,
  ]);

  const activeTreatiseEntries = useMemo(
    () => getEntriesByTreatise(activeTreatiseId),
    [activeTreatiseId],
  );

  const treatiseChapterCounts = useMemo(() => {
    const counts = new Map<TreatiseId, { loaded: number; referenced: number }>();
    for (const tr of TREATISE_LIST) {
      const chs = buildUnifiedChapters(tr.id);
      counts.set(tr.id, {
        loaded: chs.filter((c) => c.hasFullText).length,
        referenced: chs.length,
      });
    }
    return counts;
  }, [buildUnifiedChapters]);

  const handleImportLocalChapterFile = async (file: File) => {
    try {
      if (file.size > 10 * 1024 * 1024) {
        throw new Error(
          ru
            ? 'Файл главы слишком большой (максимум 10 МБ)'
            : 'Chapter file is too large (max 10 MB)',
        );
      }
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const saved = await saveLocalChapter(parsed);
      setLocalVersion((v) => v + 1);
      navigate({
        view: 'chapter',
        treatiseId: saved.treatiseId,
        chapter: saved.chapter,
      });
      onToast?.(
        ru
          ? `Глава ${saved.chapter} (${TREATISES[saved.treatiseId].shortName.ru}) подключена локально`
          : `Chapter ${saved.chapter} (${TREATISES[saved.treatiseId].shortName.en}) attached locally`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      onToast?.(ru ? `Ошибка импорта JSON главы: ${msg}` : `Chapter JSON import failed: ${msg}`);
    }
  };

  const handleDeleteLocalChapter = async (trId: TreatiseId, ch: string) => {
    await deleteLocalChapter(trId, ch);
    setLocalVersion((v) => v + 1);
    navigate({ view: 'chapter', treatiseId: trId, chapter: ch });
    onToast?.(ru ? `Локальный текст главы ${ch} удалён` : `Removed local text for Chapter ${ch}`);
  };

  const handleDownloadChapterTemplate = (trId: TreatiseId, ch: string) => {
    const tpl = createChapterTemplate(ALL_KNOWLEDGE_ENTRIES, trId, ch);
    downloadTextFile(
      `${trId}-ch-${ch}.json`,
      `${JSON.stringify(tpl, null, 2)}\n`,
      'application/json;charset=utf-8',
    );
  };

  const openTerm = (termId: string) => {
    if (presentation === 'mobile-screen' || presentation === 'docked') {
      setSidebarOpen(false);
    }
    navigate({ view: 'glossary', termId });
  };

  const openTreatise = (trId: TreatiseId) => {
    setExpandedIndex(false);
    setChapterQuery('');
    setActiveTreatiseId(trId);
    if (presentation === 'mobile-screen' || presentation === 'docked') {
      setSidebarOpen(false);
    }
    navigate({ view: 'treatise', treatiseId: trId });
  };

  const openChapter = (
    trId: TreatiseId,
    chapter: string,
    verseRef?: string,
    highlightTermId?: string,
  ) => {
    setActiveTreatiseId(trId);
    if (presentation === 'mobile-screen' || presentation === 'docked') {
      setSidebarOpen(false);
    }
    navigate({
      view: 'chapter',
      treatiseId: trId,
      chapter,
      ...(verseRef ? { verseRef } : {}),
      ...(highlightTermId ? { highlightTermId } : {}),
    });
  };

  const selectedTreatise = TREATISES[activeTreatiseId];

  // Breadcrumb summary for top header
  const breadcrumbLabel = useMemo(() => {
    if (route.view === 'glossary') {
      return selectedEntry ? selectedEntry.title[locale] : ru ? 'Словарь' : 'Glossary';
    }
    if (route.view === 'treatise') {
      return TREATISES[route.treatiseId].shortName[locale];
    }
    const tr = TREATISES[route.treatiseId].shortName[locale];
    const ch = ru ? `Гл. ${route.chapter}` : `Ch. ${route.chapter}`;
    return route.verseRef
      ? `${tr} · ${ch} · ${ru ? 'шл.' : 'v.'} ${route.verseRef}`
      : `${tr} · ${ch}`;
  }, [route, selectedEntry, locale, ru]);

  const isDocked = presentation === 'docked';
  const isMobile = presentation === 'mobile-screen';
  const isStandalone = presentation === 'standalone';
  const shellRef = useRef<HTMLElement>(null);
  const backToChartRef = useRef<HTMLButtonElement>(null);
  useFocusTrap(shellRef, isMobile);
  useEffect(() => {
    if (presentation === 'workspace') {
      backToChartRef.current?.focus({ preventScroll: true });
    }
  }, [presentation]);

  return (
    <section
      ref={shellRef}
      {...(isMobile ? { role: 'dialog', 'aria-modal': true } : {})}
      className={`pedia-shell presentation-${presentation} ${sidebarOpen ? 'sidebar-open' : 'sidebar-closed'}`}
      aria-label={
        ru
          ? 'Джйотишпедия — библиотека терминов и первоисточников'
          : 'Jyotishpedia — Glossary & Classical Texts'
      }
    >
      <input
        ref={importFileInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleImportLocalChapterFile(f);
          e.target.value = '';
        }}
      />

      {/* TOP HEADER BAR */}
      <header className="pedia-header">
        <div className="pedia-header-left">
          {!isStandalone && onClose && (
            <button
              ref={backToChartRef}
              type="button"
              className={
                isDocked ? 'btn pedia-back-to-chart' : 'btn btn-primary pedia-back-to-chart'
              }
              onClick={onClose}
              title={
                returnToDay
                  ? ru ? 'Вернуться к панчанге на день' : 'Return to the daily panchanga'
                  : isDocked
                  ? ru
                    ? 'Скрыть панель Джйотишпедии'
                    : 'Close Jyotishpedia panel'
                  : ru
                    ? 'Вернуться к карте (Esc)'
                    : 'Return to chart (Esc)'
              }
            >
              {isDocked && !returnToDay ? <X size={14} /> : <ArrowLeft size={14} />}
              <span className="pedia-btn-label">
                {returnToDay ? (ru ? 'Ко дню' : 'Back to day') : isDocked ? (ru ? 'Скрыть' : 'Close') : ru ? 'К карте' : 'Back to chart'}
              </span>
            </button>
          )}

          {isStandalone && onOpenFullApp && (
            <button
              type="button"
              className={
                isDocked ? 'btn pedia-back-to-chart' : 'btn btn-primary pedia-back-to-chart'
              }
              onClick={onOpenFullApp}
            >
              <ArrowLeft size={14} />
              <span className="pedia-btn-label">{ru ? 'Калькулятор карт' : 'Open Charts'}</span>
            </button>
          )}

          <button
            type="button"
            className={`btn ${isMobile ? 'pedia-header-btn' : 'btn-icon'} pedia-toc-toggle ${sidebarOpen ? 'btn-active' : ''}`}
            onClick={() => setSidebarOpen((o) => !o)}
            aria-label={ru ? 'Показать или скрыть оглавление' : 'Toggle table of contents'}
            aria-expanded={sidebarOpen}
            title={ru ? 'Оглавление и поиск' : 'Contents & search'}
          >
            <PanelLeft size={15} />
            {isMobile && (
              <span>{sidebarOpen ? (ru ? 'Статья' : 'Read') : ru ? 'Список' : 'Index'}</span>
            )}
          </button>

          <div className="pedia-history-nav">
            <button
              type="button"
              className="btn btn-icon"
              disabled={!canGoBack}
              onClick={goBack}
              aria-label={ru ? 'Назад по истории' : 'Back'}
              title={ru ? 'Назад (Alt+←)' : 'Back (Alt+←)'}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              className="btn btn-icon"
              disabled={!canGoForward}
              onClick={goForward}
              aria-label={ru ? 'Вперёд по истории' : 'Forward'}
              title={ru ? 'Вперёд (Alt+→)' : 'Forward (Alt+→)'}
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <div className="pedia-brand-crumbs">
            <BookOpen size={15} className="pedia-brand-icon" />
            <button
              type="button"
              className="pedia-crumb-root"
              onClick={() => {
                setSidebarMode('glossary');
                setSidebarOpen(true);
                navigate({ view: 'glossary' });
              }}
            >
              {ru ? 'Джйотишпедия' : 'Jyotishpedia'}
            </button>
            <span className="pedia-crumb-sep" aria-hidden="true">
              /
            </span>
            <span className="pedia-crumb-current">{breadcrumbLabel}</span>
          </div>
        </div>

        <div className="pedia-header-actions">
          {activeChartTitle && isDocked && (
            <span
              className="pedia-active-chart-pill"
              title={
                ru
                  ? `Связано с открытой картой: ${activeChartTitle}`
                  : `Synced with active chart: ${activeChartTitle}`
              }
            >
              <Sparkles size={11} />
              <span>{activeChartTitle}</span>
            </span>
          )}

          {!isStandalone && !isMobile && canDockPedia && onToggleDock && (
            <button
              type="button"
              className="btn pedia-header-btn"
              onClick={onToggleDock}
              title={
                isDocked
                  ? ru
                    ? 'Развернуть Джйотишпедию на весь экран'
                    : 'Expand Jyotishpedia to full workspace'
                  : ru
                    ? 'Закрепить рядом с картой и инспектором'
                    : 'Dock beside charts & inspector'
              }
            >
              {isDocked ? <Maximize2 size={13.5} /> : <Columns2 size={13.5} />}
              <span className="pedia-btn-label">
                {isDocked ? (ru ? 'Весь экран' : 'Expand') : ru ? 'Рядом' : 'Dock'}
              </span>
            </button>
          )}

          {onCopyLink && (
            <button
              type="button"
              className="btn btn-icon pedia-header-btn"
              onClick={() => onCopyLink(visibleRoute)}
              aria-label={ru ? 'Скопировать ссылку на раздел' : 'Copy direct link'}
              title={ru ? 'Скопировать прямую ссылку' : 'Copy direct link'}
            >
              <Link2 size={14} />
            </button>
          )}

          {!isStandalone && onOpenPopout && (
            <button
              type="button"
              className="btn pedia-header-btn"
              onClick={() => onOpenPopout(visibleRoute)}
              title={
                ru
                  ? 'Открыть Джйотишпедию в отдельном окне браузера'
                  : 'Open Jyotishpedia in a separate window'
              }
            >
              <ExternalLink size={13.5} />
              <span className="pedia-btn-label">{ru ? 'Окно' : 'Window'}</span>
            </button>
          )}

          {isStandalone && onChangeLocale && (
            <div className="chip-group compact-chips">
              <button
                type="button"
                className={`chip ${locale === 'ru' ? 'active' : ''}`}
                onClick={() => onChangeLocale('ru')}
              >
                RU
              </button>
              <button
                type="button"
                className={`chip ${locale === 'en' ? 'active' : ''}`}
                onClick={() => onChangeLocale('en')}
              >
                EN
              </button>
            </div>
          )}

          {isStandalone && onToggleTheme && (
            <button
              type="button"
              className="btn btn-icon"
              onClick={onToggleTheme}
              aria-label={ru ? 'Сменить тему' : 'Toggle theme'}
              title={ru ? 'Сменить тему' : 'Toggle theme'}
            >
              {theme === 'graphite' ? <Sun size={14} /> : <Moon size={14} />}
            </button>
          )}
        </div>
      </header>

      {/* BODY: COLLAPSIBLE SIDEBAR TOC + MAIN READING PANE */}
      <div className="pedia-body-frame">
        {sidebarOpen && (
          <div
            className="pedia-sidebar-scrim"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}

        <aside
          className={`pedia-sidebar ${sidebarOpen ? 'is-open' : 'is-closed'}`}
          aria-label={ru ? 'Оглавление Джйотишпедии' : 'Jyotishpedia contents'}
        >
          <div className="pedia-sidebar-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={sidebarMode === 'glossary'}
              className={`pedia-mode-tab ${sidebarMode === 'glossary' ? 'active' : ''}`}
              onClick={() => setSidebarMode('glossary')}
            >
              <span>{ru ? 'Словарь' : 'Glossary'}</span>
              <span className="pedia-tab-count">{ALL_KNOWLEDGE_ENTRIES.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sidebarMode === 'treatises'}
              className={`pedia-mode-tab ${sidebarMode === 'treatises' ? 'active' : ''}`}
              onClick={() => setSidebarMode('treatises')}
            >
              <span>{ru ? 'Трактаты' : 'Treatises'}</span>
              <span className="pedia-tab-count">{TREATISE_LIST.length}</span>
            </button>
          </div>

          {sidebarMode === 'glossary' ? (
            <>
              <div className="pedia-sidebar-controls">
                <div className="pedia-search-wrap">
                  <Search size={14} className="pedia-search-icon" />
                  <input
                    type="search"
                    className="input pedia-search-input"
                    aria-label={ru ? 'Поиск по Джйотишпедии' : 'Search Jyotishpedia'}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={
                      ru
                        ? 'Диспозитор, учча, накшатра, дхана…'
                        : 'Dispositor, uccha, nakshatra, dhana…'
                    }
                  />
                </div>

                <div
                  className="pedia-cats"
                  role="tablist"
                  aria-label={ru ? 'Категории' : 'Categories'}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={category === 'all'}
                    className={`chip ${category === 'all' ? 'active' : ''}`}
                    onClick={() => setCategory('all')}
                  >
                    {ru ? 'Все' : 'All'}
                  </button>
                  {KNOWLEDGE_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={category === cat}
                      className={`chip ${category === cat ? 'active' : ''}`}
                      onClick={() => setCategory(cat)}
                    >
                      {CATEGORY_LABELS[cat][locale]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pedia-list">
                {filteredEntries.length === 0 ? (
                  <div className="pedia-empty">
                    {ru ? 'Ничего не найдено по запросу.' : 'No matching terms found.'}
                  </div>
                ) : (
                  filteredEntries.map((item) => {
                    const isActive = route.view === 'glossary' && selectedEntry?.id === item.id;
                    const inChart = Boolean(activeChartKnowledgeIds?.has(item.id));
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`pedia-list-item ${isActive ? 'active' : ''}`}
                        onClick={() => openTerm(item.id)}
                      >
                        <div className="pedia-item-title-row">
                          <span className="pedia-item-title">{item.title[locale]}</span>
                          {inChart && (
                            <span
                              className="pedia-item-chart-dot"
                              title={ru ? 'Активно в текущей карте' : 'Active in current chart'}
                            >
                              ✦
                            </span>
                          )}
                        </div>
                        <div className="pedia-item-sub">
                          {item.sanskrit
                            ? `${item.sanskrit.iast} · ${item.sanskrit.devanagari}`
                            : CATEGORY_LABELS[item.category][locale]}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <div className="pedia-treatise-nav">
              <div className="pedia-treatise-list">
                {TREATISE_LIST.map((tr) => {
                  const isSelected = activeTreatiseId === tr.id;
                  const counts = treatiseChapterCounts.get(tr.id);
                  return (
                    <div key={tr.id} className="pedia-treatise-group">
                      <button
                        type="button"
                        className={`pedia-list-item ${
                          isSelected && route.view === 'treatise' ? 'active' : ''
                        } ${isSelected ? 'is-expanded' : ''}`}
                        onClick={() => openTreatise(tr.id)}
                      >
                        <div className="pedia-item-title-row">
                          <span className="pedia-item-title">{tr.fullName[locale]}</span>
                          {counts && counts.loaded > 0 && (
                            <span className="pedia-loaded-pill">
                              {counts.loaded} {ru ? 'гл.' : 'ch.'}
                            </span>
                          )}
                        </div>
                        <div className="pedia-item-sub">
                          {tr.author[locale]} ·{' '}
                          {manifest?.treatises[tr.id]?.edition ??
                            (BUNDLED_CHAPTERS[tr.id] ? 'Saṃskṛta Wikisource' : tr.edition)}
                        </div>
                      </button>

                      {isSelected && activeTreatiseChapters.length > 0 && (
                        <>
                          <button
                            type="button"
                            className="pedia-tree-toggle"
                            aria-expanded={expandedIndex}
                            onClick={() => setExpandedIndex(!expandedIndex)}
                          >
                            {expandedIndex ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
                            {expandedIndex
                              ? ru
                                ? 'Скрыть главы'
                                : 'Hide chapters'
                              : ru
                                ? 'Найти главу'
                                : 'Find a chapter'}
                          </button>
                          {expandedIndex && (
                            <div ref={treeRef} className="pedia-chapter-tree">
                              {activeTreatiseChapters.length > 8 && (
                                <input
                                  className="input pedia-chapter-search"
                                  type="search"
                                  value={chapterQuery}
                                  onChange={(e) => setChapterQuery(e.target.value)}
                                  aria-label={ru ? 'Поиск главы' : 'Find a chapter'}
                                  placeholder={
                                    ru ? 'Номер или название главы' : 'Chapter number or title'
                                  }
                                />
                              )}
                              {filteredChapters.length === 0 && (
                                <p className="pedia-edition-note">
                                  {ru ? 'Главы не найдены' : 'No chapters found'}
                                </p>
                              )}
                              {filteredChapters.map((ch) => {
                                const isCurrentCh =
                                  route.view === 'chapter' &&
                                  route.treatiseId === tr.id &&
                                  route.chapter === ch.chapter;
                                return (
                                  <button
                                    key={ch.chapter}
                                    type="button"
                                    aria-current={isCurrentCh ? 'page' : undefined}
                                    className={`pedia-chapter-tree-item ${isCurrentCh ? 'active' : ''}`}
                                    onClick={() => openChapter(tr.id, ch.chapter)}
                                  >
                                    <span>
                                      {ch.title
                                        ? `${ch.chapter}. ${ch.title[locale]}`
                                        : ru
                                          ? `Глава ${ch.chapter}`
                                          : `Chapter ${ch.chapter}`}
                                    </span>
                                    {ch.textSource === 'local' && (
                                      <span className="pedia-text-ready-tag">
                                        {ru ? 'Файл' : 'File'}
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* MAIN READING STAGE */}
        <main ref={readingPaneRef} className="pedia-stage">
          {route.view === 'chapter' ? (
            <ChapterReader
              treatiseId={route.treatiseId}
              chapter={route.chapter}
              {...(route.verseRef !== undefined ? { verseRef: route.verseRef } : {})}
              {...(route.highlightTermId !== undefined
                ? { highlightTermId: route.highlightTermId }
                : {})}
              doc={resolved?.result?.doc ?? null}
              docSource={resolved?.result?.source ?? null}
              loading={!resolved}
              {...(localEdition
                ? { localEdition: true }
                : chapterAvailable
                  ? { onRetry: () => setLocalVersion((v) => v + 1) }
                  : {})}
              {...(chapterAvailable && (hasLocalChapter || localEdition)
                ? {
                    onSwitchEdition: () =>
                      navigate({
                        view: 'chapter',
                        treatiseId: route.treatiseId,
                        chapter: route.chapter,
                        edition: localEdition ? 'corpus' : 'local',
                      }),
                  }
                : {})}
              locale={locale}
              readingMode={readingMode}
              onChangeReadingMode={onChangeReadingMode}
              sanskritScript={sanskritScript}
              onChangeSanskritScript={onChangeSanskritScript}
              fontScale={fontScale}
              onChangeFontScale={onChangeFontScale}
              availableChapterKeys={
                !manifest && BUNDLED_CHAPTERS[route.treatiseId]
                  ? []
                  : activeTreatiseChapters.map((c) => c.chapter)
              }
              {...(activeChartKnowledgeIds ? { activeChartKnowledgeIds } : {})}
              onNavigateChapter={(nextCh, nextVerse) =>
                openChapter(route.treatiseId, nextCh, nextVerse)
              }
              onOpenTreatiseOverview={() => openTreatise(route.treatiseId)}
              onOpenTerm={openTerm}
              onCopyPassageLink={(vRef) =>
                onCopyLink?.({
                  view: 'chapter',
                  treatiseId: route.treatiseId,
                  chapter: route.chapter,
                  ...(vRef ? { verseRef: vRef } : {}),
                  ...(localEdition ? { edition: 'local' as const } : {}),
                })
              }
              onSelectLocalJsonFile={(file) => void handleImportLocalChapterFile(file)}
              onDownloadTemplate={() =>
                handleDownloadChapterTemplate(route.treatiseId, route.chapter)
              }
              onDeleteLocalChapter={() =>
                void handleDeleteLocalChapter(route.treatiseId, route.chapter)
              }
            />
          ) : route.view === 'treatise' ? (
            <article className={`pedia-article-shell font-scale-${fontScale}`}>
              <h2 className="pedia-article-title">{selectedTreatise.fullName[locale]}</h2>
              <div className="pedia-article-sk">
                {selectedTreatise.sanskrit.iast} · {selectedTreatise.sanskrit.devanagari}
              </div>
              <div className="pedia-meta-pills">
                <span className="badge">{selectedTreatise.author[locale]}</span>
                <span className="badge">{selectedTreatise.era[locale]}</span>
                <span className="badge benefic">
                  {ru ? 'Издание: ' : 'Edition: '}
                  {manifest?.treatises[selectedTreatise.id]?.edition ??
                    (BUNDLED_CHAPTERS[selectedTreatise.id]
                      ? 'Saṃskṛta Wikisource'
                      : selectedTreatise.edition)}
                </span>
              </div>
              <p className="pedia-lead">{selectedTreatise.description[locale]}</p>
              {BUNDLED_CHAPTERS[selectedTreatise.id] && manifest?.treatises[selectedTreatise.id] && (
                <p className="pedia-edition-note">
                  {ru
                    ? 'Нумерованные строфы на санскрите, автоматическая транслитерация IAST и выборочные пересказы на русском и английском с помощью ИИ. Номера стихов зависят от редакции.'
                    : 'Numbered Sanskrit stanzas with automatic IAST and selected AI-assisted synopses in English and Russian. Verse numbers vary by edition.'}
                </p>
              )}
              {selectedTreatise.id === 'brihat_jataka' && (
                <a
                  className="pedia-external"
                  href="https://wellcomecollection.org/works/afmgm695"
                  target="_blank"
                  rel="noreferrer"
                >
                  {ru
                    ? 'Английский перевод Н. Чидамбарама Айера, 1885 · Wellcome Collection'
                    : 'English translation by N. Chidambaram Iyer, 1885 · Wellcome Collection'}{' '}
                  <ExternalLink size={13} />
                </a>
              )}

              <section className="pedia-section-block">
                <div className="pedia-section-h-row">
                  <div className="pedia-section-h">
                    {ru
                      ? `Главы трактата (${activeTreatiseChapters.length})`
                      : `Chapters Index (${activeTreatiseChapters.length})`}
                  </div>
                  <button
                    type="button"
                    title={
                      ru
                        ? 'Подключить собственную главу из файла JSON'
                        : 'Import your own chapter from a JSON file'
                    }
                    className="btn pedia-subtle-btn"
                    onClick={() => importFileInputRef.current?.click()}
                  >
                    <FileUp size={13} />
                    <span>{ru ? 'Свой текст' : 'Import text'}</span>
                  </button>
                </div>

                {activeTreatiseChapters.length === 0 ? (
                  <p className="pedia-para" style={{ color: 'var(--muted)' }}>
                    {ru
                      ? 'В глоссарии пока нет привязанных глав этого трактата.'
                      : 'No chapters are indexed for this treatise yet.'}
                  </p>
                ) : (
                  <div className="pedia-chapter-cards-grid">
                    {activeTreatiseChapters.map((ch) => (
                      <button
                        key={ch.chapter}
                        type="button"
                        className={`pedia-chapter-card ${ch.hasFullText ? 'has-text' : ''}`}
                        onClick={() => openChapter(selectedTreatise.id, ch.chapter)}
                      >
                        <div className="pedia-chapter-card-head">
                          <strong>
                            {ch.title
                              ? `${ch.chapter}. ${ch.title[locale]}`
                              : ru
                                ? `Глава ${ch.chapter}`
                                : `Chapter ${ch.chapter}`}
                          </strong>
                          <div className="pedia-chapter-card-tags">
                            {ch.hasActiveChartMatch && <span className="badge benefic">✦</span>}
                            {ch.hasFullText && ch.textSource === 'local' && (
                              <span className="badge benefic">
                                {ru ? 'Локальный текст' : 'Local text'}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="pedia-chapter-card-sub">
                          {ch.hasFullText && ch.verseCount
                            ? ru
                              ? `Строф · ${ch.verseCount}`
                              : `${ch.verseCount} passages`
                            : ru
                              ? `Связанных терминов: ${ch.refEntriesCount}`
                              : `${ch.refEntriesCount} linked terms`}
                          {Boolean(ch.synopsisCount) && (
                            <span className="pedia-summary-count">
                              {ru
                                ? ` · С пересказом · ${ch.synopsisCount}`
                                : ` · ${ch.synopsisCount} with synopses`}
                            </span>
                          )}
                          {!ch.hasFullText && ch.verseRefs.length > 0 && (
                            <>
                              {' · '}
                              {ru ? 'шл. ' : 'v. '}
                              {ch.verseRefs.slice(0, 4).join(', ')}
                              {ch.verseRefs.length > 4 ? '…' : ''}
                            </>
                          )}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              <section className="pedia-section-block">
                <div className="pedia-section-h">
                  {ru
                    ? `Связанные термины и правила (${activeTreatiseEntries.length})`
                    : `Referenced terms & rules (${activeTreatiseEntries.length})`}
                </div>
                <div className="pedia-related-grid">
                  {activeTreatiseEntries.map((ent) => {
                    const activeInChart = Boolean(activeChartKnowledgeIds?.has(ent.id));
                    return (
                      <button
                        key={ent.id}
                        type="button"
                        className={`term-related-chip ${activeInChart ? 'is-chart-active' : ''}`}
                        onClick={() => openTerm(ent.id)}
                      >
                        {activeInChart ? '✦ ' : ''}
                        {ent.title[locale]}
                      </button>
                    );
                  })}
                </div>
              </section>
            </article>
          ) : selectedEntry ? (
            <article
              key={selectedEntry.id}
              className={`pedia-article-shell font-scale-${fontScale}`}
            >
              <div className="pedia-article-head-row">
                <div>
                  <h2 className="pedia-article-title">{selectedEntry.title[locale]}</h2>
                  {selectedEntry.sanskrit && (
                    <div className="pedia-article-sk">
                      {selectedEntry.sanskrit[locale]} · {selectedEntry.sanskrit.iast} ·{' '}
                      {selectedEntry.sanskrit.devanagari}
                    </div>
                  )}
                </div>
                {activeChartKnowledgeIds?.has(selectedEntry.id) && (
                  <span className="pedia-chart-match-pill">
                    <Sparkles size={11.5} />
                    <span>{ru ? 'В текущей карте' : 'Active in chart'}</span>
                  </span>
                )}
              </div>

              <div className="pedia-meta-pills">
                <span className="badge">{CATEGORY_LABELS[selectedEntry.category][locale]}</span>
                <span className="badge">{LEVEL_LABELS[locale][selectedEntry.level]}</span>
                <span className="badge benefic">
                  {selectedEntry.reliability === 'classical_shloka'
                    ? ru
                      ? '🏛 Классическая шлока'
                      : '🏛 Classical Shloka'
                    : selectedEntry.reliability === 'heuristic'
                      ? ru
                        ? '📐 Стандарт / методология'
                        : '📐 Standard / Methodology'
                      : ru
                        ? '🧭 Традиция / школа'
                        : '🧭 School Commentary'}
                </span>
              </div>

              <p className="pedia-lead">{selectedEntry.shortDef[locale]}</p>

              {selectedEntry.scaleGroup && (
                <div className="term-scale-bar" style={{ margin: '12px 0 14px' }}>
                  {getKnowledgeScale(selectedEntry.scaleGroup).map((step) => {
                    const active = step.entryId === selectedEntry.id;
                    const label =
                      terminology === 'sanskrit'
                        ? step.sanskritLabel[locale]
                        : step.shortLabel[locale];
                    return (
                      <button
                        key={step.entryId}
                        type="button"
                        className={`term-scale-step tone-${step.tone} ${active ? 'active' : ''}`}
                        onClick={() => openTerm(step.entryId)}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedEntry.details && (
                <p className="pedia-para">{selectedEntry.details[locale]}</p>
              )}

              {selectedEntry.howToRead && (
                <div className="explain-card" style={{ marginTop: 12 }}>
                  <strong>{ru ? 'Как читать в карте: ' : 'How to read in a chart: '}</strong>
                  {selectedEntry.howToRead[locale]}
                </div>
              )}

              {selectedEntry.sources.length > 0 ? (
                <section className="pedia-section-block">
                  <div className="pedia-section-h">
                    {ru ? 'Переход к первоисточнику' : 'Jump to Primary Source'}
                  </div>
                  <div className="pedia-sources-list">
                    {selectedEntry.sources.map((src, idx) => {
                      const tr = TREATISES[src.treatiseId];
                      const targetRoute = sourceRefToPediaRoute(src, selectedEntry.id);
                      const hasLoadedChapter =
                        targetRoute.view === 'chapter' &&
                        src.chapter !== undefined &&
                        buildUnifiedChapters(src.treatiseId).some(
                          (c) => c.chapter === String(src.chapter) && c.hasFullText,
                        );
                      return (
                        <button
                          key={`${src.treatiseId}-${idx}`}
                          type="button"
                          className="pedia-source-card"
                          onClick={() => navigate(targetRoute)}
                        >
                          <div className="pedia-source-card-top">
                            <strong>{formatSourceRef(src, locale)}</strong>
                            <span className="pedia-source-jump-cta">
                              {hasLoadedChapter
                                ? ru
                                  ? 'Открыть текст →'
                                  : 'Read passage →'
                                : targetRoute.view === 'chapter'
                                  ? ru
                                    ? 'К главе →'
                                    : 'Open chapter →'
                                  : ru
                                    ? 'К трактату →'
                                    : 'Open treatise →'}
                            </span>
                          </div>
                          <span className="pedia-source-card-meta">
                            {tr.fullName[locale]} ·{' '}
                            {src.edition ? 'Saṃskṛta Wikisource' : tr.edition}
                            {BUNDLED_CHAPTERS[src.treatiseId] &&
                              !src.edition &&
                              (ru
                                ? ' · Нумерация этой ссылки с Викитекой не сверена'
                                : ' · Numbering has not been checked against Wikisource')}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : selectedEntry.standardRef ? (
                <section className="pedia-section-block">
                  <div className="pedia-section-h">
                    {ru ? 'Стандарт и методология' : 'Standard & Methodology'}
                  </div>
                  <div className="pedia-source-card is-static">
                    <strong>📐 {selectedEntry.standardRef[locale]}</strong>
                  </div>
                </section>
              ) : null}

              {(selectedEntry.relatedIds?.length ?? 0) > 0 && (
                <section className="pedia-section-block">
                  <div className="pedia-section-h">
                    {ru ? 'Связанные понятия' : 'Related Concepts'}
                  </div>
                  <div className="pedia-related-grid">
                    {selectedEntry.relatedIds!.map((rid) => {
                      const rel = getKnowledgeEntry(rid);
                      if (!rel) return null;
                      return (
                        <button
                          key={rid}
                          type="button"
                          className="term-related-chip"
                          onClick={() => openTerm(rid)}
                        >
                          {rel.title[locale]}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}
            </article>
          ) : null}
        </main>
      </div>
    </section>
  );
}
