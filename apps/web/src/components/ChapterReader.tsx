import { useEffect, useMemo, useRef } from 'react';
import {
  ALL_KNOWLEDGE_ENTRIES,
  TREATISES,
  doesPassageMatchVerseRef,
  formatSourceRef,
  getEntriesForChapter,
  getEntriesForPassage,
  getKnowledgeEntry,
  type PediaFontScale,
  type PediaReadingMode,
  type SanskritScriptMode,
  type TextPassage,
  type TreatiseChapterDoc,
  type TreatiseId,
} from '@jyotish/knowledge';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Download,
  FileUp,
  Link2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { Locale } from '../i18n/terms.ts';

export interface ChapterReaderProps {
  treatiseId: TreatiseId;
  chapter: string;
  verseRef?: string;
  highlightTermId?: string;
  doc: TreatiseChapterDoc | null;
  docSource: 'corpus' | 'local' | null;
  loading: boolean;
  locale: Locale;
  readingMode: PediaReadingMode;
  onChangeReadingMode: (mode: PediaReadingMode) => void;
  sanskritScript: SanskritScriptMode;
  onChangeSanskritScript: (script: SanskritScriptMode) => void;
  fontScale: PediaFontScale;
  onChangeFontScale: (scale: PediaFontScale) => void;
  availableChapterKeys: readonly string[];
  activeChartKnowledgeIds?: ReadonlySet<string>;
  onNavigateChapter: (chapter: string, verseRef?: string) => void;
  onOpenTreatiseOverview: () => void;
  onOpenTerm: (termId: string) => void;
  onCopyPassageLink: (verseRef?: string) => void;
  onSelectLocalJsonFile: (file: File) => void;
  onDownloadTemplate: () => void;
  onDeleteLocalChapter?: () => void;
}

function getPassageDisplayTranslation(
  passage: TextPassage,
  locale: Locale,
): { text: string; fallbackLocale?: 'ru' | 'en' } | null {
  const primary = passage.translations?.[locale];
  if (primary) return { text: primary };
  const alt: 'ru' | 'en' = locale === 'ru' ? 'en' : 'ru';
  const secondary = passage.translations?.[alt];
  if (secondary) return { text: secondary, fallbackLocale: alt };
  return null;
}

export function ChapterReader({
  treatiseId,
  chapter,
  verseRef,
  highlightTermId,
  doc,
  docSource,
  loading,
  locale,
  readingMode,
  onChangeReadingMode,
  sanskritScript,
  onChangeSanskritScript,
  fontScale,
  onChangeFontScale,
  availableChapterKeys,
  activeChartKnowledgeIds,
  onNavigateChapter,
  onOpenTreatiseOverview,
  onOpenTerm,
  onCopyPassageLink,
  onSelectLocalJsonFile,
  onDownloadTemplate,
  onDeleteLocalChapter,
}: ChapterReaderProps) {
  const ru = locale === 'ru';
  const treatise = TREATISES[treatiseId];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const firstMatchRef = useRef<HTMLElement | null>(null);

  const highlightTerm = highlightTermId ? getKnowledgeEntry(highlightTermId) : undefined;
  const chapterEntries = useMemo(
    () => getEntriesForChapter(ALL_KNOWLEDGE_ENTRIES, treatiseId, chapter),
    [treatiseId, chapter],
  );

  const passageMatches = useMemo(() => {
    if (!doc) return new Set<string>();
    const ids = new Set<string>();
    if (!verseRef) return ids;
    for (const p of doc.passages) {
      if (doesPassageMatchVerseRef(p, verseRef)) {
        ids.add(p.id);
      }
    }
    return ids;
  }, [doc, verseRef]);

  const passageBacklinks = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getEntriesForPassage>>();
    if (!doc) return map;
    for (const p of doc.passages) {
      map.set(p.id, getEntriesForPassage(ALL_KNOWLEDGE_ENTRIES, treatiseId, chapter, p));
    }
    return map;
  }, [doc, treatiseId, chapter]);

  const hasSanskritLayer = useMemo(
    () => Boolean(doc?.passages.some((p) => Boolean(p.devanagari || p.iast))),
    [doc],
  );
  const hasTranslationLayer = useMemo(
    () => Boolean(doc?.passages.some((p) => Boolean(p.translations?.ru || p.translations?.en))),
    [doc],
  );

  const effectiveReadingMode: PediaReadingMode = useMemo(() => {
    if (readingMode === 'parallel' && (!hasSanskritLayer || !hasTranslationLayer)) {
      return hasTranslationLayer ? 'translation' : 'sanskrit';
    }
    if (readingMode === 'sanskrit' && !hasSanskritLayer && hasTranslationLayer) {
      return 'translation';
    }
    if (readingMode === 'translation' && !hasTranslationLayer && hasSanskritLayer) {
      return 'sanskrit';
    }
    return readingMode;
  }, [readingMode, hasSanskritLayer, hasTranslationLayer]);

  useEffect(() => {
    if (!verseRef || passageMatches.size === 0) return;
    const node = firstMatchRef.current;
    if (node && typeof node.scrollIntoView === 'function') {
      const raf = window.requestAnimationFrame(() => {
        const scroller = node.closest('.pedia-stage');
        if (scroller) {
          const sRect = scroller.getBoundingClientRect();
          const nRect = node.getBoundingClientRect();
          const alreadyVisible = nRect.top >= sRect.top && nRect.bottom <= sRect.bottom;
          // Preserve chapter title & controls when target verse is already visible near the top
          if (alreadyVisible && scroller.scrollTop < 24) return;
        }
        node.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      return () => window.cancelAnimationFrame(raf);
    }
    return undefined;
  }, [treatiseId, chapter, verseRef, doc, passageMatches.size]);

  const chapterIdx = availableChapterKeys.indexOf(chapter);
  const prevChapter = chapterIdx > 0 ? availableChapterKeys[chapterIdx - 1] : undefined;
  const nextChapter =
    chapterIdx >= 0 && chapterIdx < availableChapterKeys.length - 1
      ? availableChapterKeys[chapterIdx + 1]
      : undefined;

  const scrollToTargetVerse = () => {
    const node = firstMatchRef.current;
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  firstMatchRef.current = null;

  return (
    <div
      className={`pedia-reader font-scale-${fontScale} ${
        effectiveReadingMode === 'parallel' ? 'is-parallel' : 'is-single-col'
      }`}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onSelectLocalJsonFile(file);
          e.target.value = '';
        }}
      />

      <header className="pedia-chapter-head">
        <div className="pedia-chapter-kicker">
          <button
            type="button"
            className="pedia-kicker-link"
            onClick={onOpenTreatiseOverview}
          >
            {treatise.fullName[locale]}
          </button>
          <span className="pedia-kicker-sep">·</span>
          <span>{doc?.edition ?? treatise.edition}</span>
          {docSource === 'local' && (
            <span className="badge benefic" style={{ marginLeft: 4 }}>
              {ru ? 'Локальный текст' : 'Local file'}
            </span>
          )}
        </div>

        <h2 className="pedia-chapter-title">
          {doc
            ? doc.title[locale]
            : ru
              ? `Глава ${chapter}`
              : `Chapter ${chapter}`}
        </h2>

        {doc?.sanskritTitle && (doc.sanskritTitle.iast || doc.sanskritTitle.devanagari) && (
          <div className="pedia-chapter-sk">
            {[doc.sanskritTitle.iast, doc.sanskritTitle.devanagari].filter(Boolean).join(' · ')}
          </div>
        )}

        {(highlightTerm || verseRef) && (
          <div className="pedia-anchor-banner">
            <div className="pedia-anchor-banner-text">
              {highlightTerm ? (
                <>
                  <span>{ru ? 'Переход из термина:' : 'Linked from term:'}</span>{' '}
                  <button
                    type="button"
                    className="pedia-anchor-term-btn"
                    onClick={() => onOpenTerm(highlightTerm.id)}
                  >
                    {highlightTerm.title[locale]}
                  </button>
                </>
              ) : (
                <span>{ru ? 'Выбранный фрагмент:' : 'Target passage:'}</span>
              )}
              {verseRef && (
                <span className="pedia-anchor-verse-pill">
                  {ru ? `шл. ${verseRef}` : `v. ${verseRef}`}
                </span>
              )}
            </div>
            {doc && verseRef && passageMatches.size > 0 && (
              <button
                type="button"
                className="btn pedia-anchor-jump"
                onClick={scrollToTargetVerse}
              >
                <ArrowDown size={12} />
                <span>{ru ? 'К фрагменту' : 'Jump to verse'}</span>
              </button>
            )}
          </div>
        )}
      </header>

      {loading ? (
        <div className="pedia-reader-loading">
          {ru ? 'Загрузка текста главы…' : 'Loading chapter text…'}
        </div>
      ) : doc ? (
        <>
          <div className="pedia-reader-controls" role="toolbar" aria-label={ru ? 'Настройки чтения' : 'Reading display options'}>
            <div className="chip-group compact-chips">
              <button
                type="button"
                className={`chip ${readingMode === 'parallel' ? 'active' : ''}`}
                disabled={!hasSanskritLayer || !hasTranslationLayer}
                title={
                  !hasSanskritLayer || !hasTranslationLayer
                    ? ru
                      ? 'Нужны и санскрит, и перевод'
                      : 'Requires both Sanskrit and translation layers'
                    : ru
                      ? 'Санскрит и перевод рядом'
                      : 'Sanskrit and translation side by side'
                }
                onClick={() => onChangeReadingMode('parallel')}
              >
                {ru ? 'Параллельно' : 'Parallel'}
              </button>
              <button
                type="button"
                className={`chip ${readingMode === 'translation' ? 'active' : ''}`}
                disabled={!hasTranslationLayer}
                onClick={() => onChangeReadingMode('translation')}
              >
                {ru ? 'Перевод' : 'Translation'}
              </button>
              <button
                type="button"
                className={`chip ${readingMode === 'sanskrit' ? 'active' : ''}`}
                disabled={!hasSanskritLayer}
                onClick={() => onChangeReadingMode('sanskrit')}
              >
                {ru ? 'Санскрит' : 'Sanskrit'}
              </button>
            </div>

            {effectiveReadingMode !== 'translation' && hasSanskritLayer && (
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${sanskritScript === 'both' ? 'active' : ''}`}
                  onClick={() => onChangeSanskritScript('both')}
                >
                  {ru ? 'Дев. + IAST' : 'Dev + IAST'}
                </button>
                <button
                  type="button"
                  className={`chip ${sanskritScript === 'devanagari' ? 'active' : ''}`}
                  onClick={() => onChangeSanskritScript('devanagari')}
                >
                  {ru ? 'Деванагари' : 'Devanagari'}
                </button>
                <button
                  type="button"
                  className={`chip ${sanskritScript === 'iast' ? 'active' : ''}`}
                  onClick={() => onChangeSanskritScript('iast')}
                >
                  IAST
                </button>
              </div>
            )}

            <div className="pedia-reader-controls-right">
              <div
                role="group"
                className="chip-group compact-chips"
                aria-label={ru ? 'Размер шрифта' : 'Font size'}
              >
                <button
                  type="button"
                  className={`chip ${fontScale === 'sm' ? 'active' : ''}`}
                  onClick={() => onChangeFontScale('sm')}
                  aria-label={ru ? 'Компактный шрифт' : 'Small text'}
                >
                  A−
                </button>
                <button
                  type="button"
                  className={`chip ${fontScale === 'md' ? 'active' : ''}`}
                  onClick={() => onChangeFontScale('md')}
                  aria-label={ru ? 'Обычный шрифт' : 'Medium text'}
                >
                  A
                </button>
                <button
                  type="button"
                  className={`chip ${fontScale === 'lg' ? 'active' : ''}`}
                  onClick={() => onChangeFontScale('lg')}
                  aria-label={ru ? 'Крупный шрифт' : 'Large text'}
                >
                  A+
                </button>
              </div>

              {docSource === 'local' && onDeleteLocalChapter && (
                <button
                  type="button"
                  className="btn pedia-subtle-btn"
                  onClick={onDeleteLocalChapter}
                  title={ru ? 'Удалить локальный файл главы из этого браузера' : 'Remove local chapter file from this browser'}
                >
                  <Trash2 size={13} />
                  <span>{ru ? 'Удалить лок.' : 'Remove local'}</span>
                </button>
              )}
            </div>
          </div>

          {doc.intro?.[locale] && <p className="pedia-chapter-intro">{doc.intro[locale]}</p>}

          <div className="pedia-passages">
            {doc.passages.map((passage) => {
              const isTarget = passageMatches.has(passage.id);
              const backlinks = passageBacklinks.get(passage.id) ?? [];
              const hasActiveMatch = backlinks.some((b) => activeChartKnowledgeIds?.has(b.id));
              const translation = getPassageDisplayTranslation(passage, locale);
              const showSanskrit =
                effectiveReadingMode !== 'translation' && Boolean(passage.devanagari || passage.iast);
              const showTranslation = effectiveReadingMode !== 'sanskrit' && Boolean(translation);

              const attachRef = (el: HTMLElement | null) => {
                if (isTarget && !firstMatchRef.current && el) {
                  firstMatchRef.current = el;
                }
              };

              if (passage.kind === 'heading') {
                return (
                  <h3
                    key={passage.id}
                    ref={attachRef}
                    id={`pedia-passage-${passage.id}`}
                    className={`pedia-passage-heading ${isTarget ? 'is-target' : ''}`}
                  >
                    {translation?.text ?? passage.iast ?? passage.devanagari}
                  </h3>
                );
              }

              const verseLabel = passage.number
                ? ru
                  ? `шл. ${passage.number}`
                  : `v. ${passage.number}`
                : passage.id;

              return (
                <article
                  key={passage.id}
                  ref={attachRef}
                  id={`pedia-passage-${passage.id}`}
                  data-passage-id={passage.id}
                  className={`pedia-passage kind-${passage.kind} ${
                    isTarget ? 'is-target' : ''
                  } ${hasActiveMatch ? 'has-chart-match' : ''}`}
                >
                  <div className="pedia-passage-head">
                    <button
                      type="button"
                      className="pedia-verse-anchor"
                      onClick={() => onCopyPassageLink(passage.number ?? passage.id)}
                      title={
                        ru
                          ? 'Скопировать прямую ссылку на этот фрагмент'
                          : 'Copy direct link to this passage'
                      }
                    >
                      <span>{verseLabel}</span>
                      <Link2 size={11} />
                    </button>

                    {hasActiveMatch && (
                      <span className="pedia-chart-match-pill">
                        <Sparkles size={11} />
                        <span>{ru ? 'В текущей карте' : 'Active in chart'}</span>
                      </span>
                    )}
                  </div>

                  <div
                    className={`pedia-passage-grid ${
                      showSanskrit && showTranslation && effectiveReadingMode === 'parallel'
                        ? 'two-col'
                        : 'one-col'
                    }`}
                  >
                    {showSanskrit && (
                      <div className="pedia-sanskrit-col" lang="sa">
                        {(sanskritScript === 'both' || sanskritScript === 'devanagari') &&
                          passage.devanagari && (
                            <p className="pedia-devanagari">{passage.devanagari}</p>
                          )}
                        {(sanskritScript === 'both' || sanskritScript === 'iast') &&
                          passage.iast && <p className="pedia-iast">{passage.iast}</p>}
                      </div>
                    )}

                    {showTranslation && translation && (
                      <div className="pedia-translation-col">
                        <p className="pedia-translation-text">
                          {translation.fallbackLocale && (
                            <span className="pedia-fallback-lang">
                              [{translation.fallbackLocale.toUpperCase()}]{' '}
                            </span>
                          )}
                          {translation.text}
                        </p>
                      </div>
                    )}
                  </div>

                  {passage.commentary?.[locale] && (
                    <div className="pedia-passage-commentary">
                      <strong>{ru ? 'Примечание: ' : 'Note: '}</strong>
                      {passage.commentary[locale]}
                    </div>
                  )}

                  {backlinks.length > 0 && (
                    <div className="pedia-passage-backlinks">
                      {backlinks.map((entry) => {
                        const activeInChart = Boolean(activeChartKnowledgeIds?.has(entry.id));
                        return (
                          <button
                            key={entry.id}
                            type="button"
                            className={`pedia-backlink-chip ${activeInChart ? 'is-chart-active' : ''}`}
                            onClick={() => onOpenTerm(entry.id)}
                          >
                            {activeInChart && <span aria-hidden="true">✦ </span>}
                            <span>{entry.title[locale]}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {doc.attribution && (
            <footer className="pedia-chapter-attribution">
              {doc.attribution.sanskritSource && (
                <div>
                  <strong>{ru ? 'Санскритский корпус: ' : 'Sanskrit source: '}</strong>
                  {doc.attribution.sanskritSource}
                </div>
              )}
              {doc.attribution.translationNote?.[locale] && (
                <div>
                  <strong>{ru ? 'Перевод: ' : 'Translation: '}</strong>
                  {doc.attribution.translationNote[locale]}
                </div>
              )}
            </footer>
          )}
        </>
      ) : (
        /* Structured Chapter Dossier when full text is not yet attached */
        <div className="pedia-chapter-unloaded">
          {chapterEntries.length > 0 && (
            <section className="pedia-chapter-refs-section">
              <div className="pedia-section-h">
                {ru
                  ? `Термины и йоги, ссылающиеся на главу ${chapter} (${chapterEntries.length})`
                  : `Terms & yogas citing Chapter ${chapter} (${chapterEntries.length})`}
              </div>
              <div className="pedia-chapter-ref-cards">
                {chapterEntries.map((entry) => {
                  const matchingSrcs = entry.sources.filter(
                    (s) => s.treatiseId === treatiseId && String(s.chapter) === chapter,
                  );
                  const isHighlighted = entry.id === highlightTermId;
                  const activeInChart = Boolean(activeChartKnowledgeIds?.has(entry.id));
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      className={`pedia-ref-card ${isHighlighted ? 'is-target' : ''}`}
                      onClick={() => onOpenTerm(entry.id)}
                    >
                      <div className="pedia-ref-card-head">
                        <strong>{entry.title[locale]}</strong>
                        <div className="pedia-ref-card-badges">
                          {activeInChart && (
                            <span className="badge benefic">
                              ✦ {ru ? 'В карте' : 'In chart'}
                            </span>
                          )}
                          {matchingSrcs.map((src, i) => (
                            <span key={`${entry.id}-${i}`} className="badge">
                              {formatSourceRef(src, locale)}
                            </span>
                          ))}
                        </div>
                      </div>
                      <p className="pedia-ref-card-def">{entry.shortDef[locale]}</p>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section className="pedia-corpus-placeholder">
            <div className="pedia-corpus-placeholder-head">
              <BookOpen size={16} />
              <strong>
                {ru
                  ? 'Полный текст этой главы ещё не подключён'
                  : 'Full text of this chapter is not loaded yet'}
              </strong>
            </div>
            <p>
              {ru
                ? `Читалка готова к отображению санскрита (Деванагари / IAST) и перевода с прямыми переходами к шлокам и абзацам. Можно подключить локальный файл главы (хранится только в вашем браузере) или позже добавить его в статический корпус texts/${treatiseId}/ch-${chapter}.json.`
                : `The reader engine is ready for Devanagari/IAST Sanskrit and parallel translation with verse deep-links. You can attach a local chapter JSON file (stored only in this browser) or add it later to the static corpus at texts/${treatiseId}/ch-${chapter}.json.`}
            </p>
            <div className="pedia-corpus-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <FileUp size={13.5} />
                <span>{ru ? 'Подключить JSON главы' : 'Attach chapter JSON'}</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={onDownloadTemplate}
              >
                <Download size={13.5} />
                <span>{ru ? 'Скачать шаблон JSON' : 'Download JSON template'}</span>
              </button>
            </div>
          </section>
        </div>
      )}

      <nav
        className="pedia-chapter-nav"
        aria-label={ru ? 'Навигация по главам' : 'Chapter navigation'}
      >
        {prevChapter ? (
          <button
            type="button"
            className="btn"
            onClick={() => onNavigateChapter(prevChapter)}
          >
            <ArrowLeft size={13} />
            <span>{ru ? `Глава ${prevChapter}` : `Chapter ${prevChapter}`}</span>
          </button>
        ) : (
          <span />
        )}

        <button type="button" className="btn" onClick={onOpenTreatiseOverview}>
          <BookOpen size={13} />
          <span>{ru ? 'Оглавление трактата' : 'Treatise contents'}</span>
        </button>

        {nextChapter ? (
          <button
            type="button"
            className="btn"
            onClick={() => onNavigateChapter(nextChapter)}
          >
            <span>{ru ? `Глава ${nextChapter}` : `Chapter ${nextChapter}`}</span>
            <ArrowRight size={13} />
          </button>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
