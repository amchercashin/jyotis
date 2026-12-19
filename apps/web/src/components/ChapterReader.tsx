import { useEffect, useMemo, useRef } from 'react';
import {
  ALL_KNOWLEDGE_ENTRIES,
  BUNDLED_CHAPTERS,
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
  onRetry?: () => void;
  localEdition?: boolean;
  onSwitchEdition?: () => void;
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

type TranslationLayerKind = 'translation' | 'working' | 'synopsis';

function getPassageDisplayTranslation(
  passage: TextPassage,
  locale: Locale,
): { text: string; kind: TranslationLayerKind; fallbackLocale?: 'ru' | 'en' } | null {
  if (passage.translations?.[locale]) {
    return { text: passage.translations[locale], kind: 'translation' };
  }
  if (passage.workingTranslation?.[locale]) {
    return { text: passage.workingTranslation[locale], kind: 'working' };
  }
  if (passage.synopses?.[locale]) {
    return { text: passage.synopses[locale], kind: 'synopsis' };
  }
  const alt: 'ru' | 'en' = locale === 'ru' ? 'en' : 'ru';
  if (passage.translations?.[alt]) {
    return { text: passage.translations[alt], kind: 'translation', fallbackLocale: alt };
  }
  if (passage.workingTranslation?.[alt]) {
    return { text: passage.workingTranslation[alt], kind: 'working', fallbackLocale: alt };
  }
  if (passage.synopses?.[alt]) {
    return { text: passage.synopses[alt], kind: 'synopsis', fallbackLocale: alt };
  }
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
  onRetry,
  localEdition = docSource === 'local',
  onSwitchEdition,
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

  const url = docSource === 'corpus' ? doc?.attribution?.sanskritSource : undefined;
  const jhaScan =
    /^https:\/\/archive\.org\/details\/hpyq-brihat-parashara-hora-shastram-by-parashara-praudh\/page\/n\d+\/mode\/1up$/.test(
      url ?? '',
    );
  const sourceLink =
    jhaScan || /^https:\/\/sa\.wikisource\.org\/w\/index\.php\?oldid=\d+$/.test(url ?? '')
      ? url
      : undefined;
  const workingCount = doc?.passages.filter((p) => p.workingTranslation?.[locale]).length ?? 0;
  const synopsisOnlyCount =
    doc?.passages.filter((p) => !p.workingTranslation?.[locale] && p.synopses?.[locale]).length ??
    0;
  const highlightTerm = highlightTermId ? getKnowledgeEntry(highlightTermId) : undefined;
  // Old shared links can contain the same chapter/verse numbers in a different edition.
  const citedSource = highlightTerm?.sources.find(
    (s) =>
      s.treatiseId === treatiseId &&
      !jhaScan &&
      s.edition === 'sa-wikisource' &&
      String(s.chapter) === chapter &&
      s.verses === verseRef,
  );
  const staleCitation = Boolean(sourceLink && highlightTerm && verseRef && !citedSource);
  const chapterEntries = useMemo(
    () => getEntriesForChapter(ALL_KNOWLEDGE_ENTRIES, treatiseId, chapter),
    [treatiseId, chapter],
  );

  const passageMatches = useMemo(() => {
    if (!doc) return new Set<string>();
    const ids = new Set<string>();
    if (!verseRef || staleCitation) return ids;
    for (const p of doc.passages) {
      if (doesPassageMatchVerseRef(p, verseRef)) {
        ids.add(p.id);
      }
    }
    return ids;
  }, [doc, verseRef, staleCitation]);

  const passageBacklinks = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getEntriesForPassage>>();
    if (!doc) return map;
    // A locally imported edition can use different numbers. Respect its explicit links only.
    for (const p of doc.passages) {
      const matches =
        docSource === 'local'
          ? ALL_KNOWLEDGE_ENTRIES.filter((entry) => p.termIds?.includes(entry.id))
          : getEntriesForPassage(
              p.termIds?.length ? ALL_KNOWLEDGE_ENTRIES : chapterEntries,
              treatiseId,
              chapter,
              p,
            );
      map.set(p.id, matches);
    }
    return map;
  }, [doc, docSource, chapterEntries, treatiseId, chapter]);

  const hasSanskritLayer = useMemo(
    () => Boolean(doc?.passages.some((p) => Boolean(p.devanagari || p.iast))),
    [doc],
  );
  const hasTranslationLayer = useMemo(
    () =>
      Boolean(
        doc?.passages.some((p) =>
          Boolean(
            p.translations?.ru ||
              p.translations?.en ||
              p.workingTranslation?.ru ||
              p.workingTranslation?.en ||
              p.synopses?.ru ||
              p.synopses?.en,
          ),
        ),
      ),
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
    if (!doc || !treatiseId || !chapter || !verseRef || passageMatches.size === 0) return;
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
        node.scrollIntoView({ behavior: 'instant', block: 'center' });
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
      node.scrollIntoView({ behavior: 'instant', block: 'center' });
    }
  };

  const firstMatchId = passageMatches.values().next().value;
  const seenNumbers = new Set<string>();
  const duplicateNumbers = new Set<string>();
  for (const p of doc?.passages ?? []) {
    if (!p.number) continue;
    if (seenNumbers.has(p.number)) duplicateNumbers.add(p.number);
    seenNumbers.add(p.number);
  }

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
          <button type="button" className="pedia-kicker-link" onClick={onOpenTreatiseOverview}>
            {treatise.fullName[locale]}
          </button>
          <span className="pedia-kicker-sep">·</span>
          {sourceLink ? (
            <>
              <a href={sourceLink} target="_blank" rel="noreferrer">
                {jhaScan
                  ? ru
                    ? 'Джха, 1952 · скан'
                    : 'Jhā, 1952 · scan'
                  : ru
                    ? 'Викитека · оригинал и история'
                    : 'Wikisource · original and history'}
              </a>
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noreferrer"
              >
                {jhaScan && (ru ? 'Перевод · ' : 'Translation · ')}CC BY-SA 4.0
              </a>
            </>
          ) : (
            <span>
              {doc?.edition ??
                (localEdition
                  ? ru
                    ? 'Локальный файл'
                    : 'Local file'
                  : BUNDLED_CHAPTERS[treatiseId]
                    ? ru
                      ? 'Издание приложения'
                      : 'Bundled edition'
                    : treatise.edition)}
            </span>
          )}
          {onSwitchEdition && !loading && (
            <button type="button" className="btn" onClick={onSwitchEdition}>
              {localEdition
                ? ru
                  ? 'Открыть издание приложения'
                  : 'Read bundled edition'
                : ru
                  ? 'Открыть мой файл'
                  : 'Read my file'}
            </button>
          )}
          {docSource === 'local' && (
            <span className="badge benefic" style={{ marginLeft: 4 }}>
              {ru ? 'Локальный текст' : 'Local file'}
            </span>
          )}
        </div>

        <h2 className="pedia-chapter-title">
          {doc
            ? `${chapter}. ${doc.title[locale]}`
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
            {doc && verseRef && passageMatches.size === 0 && (
              <span>
                {staleCitation
                  ? ru
                    ? 'Ссылка относится к другой нумерации. Откройте термин, чтобы сверить источник.'
                    : 'The citation uses different numbering. Open the term to check its source.'
                  : ru
                    ? 'В этой редакции такого номера нет'
                    : 'No such number in this edition'}
              </span>
            )}
            {doc && verseRef && passageMatches.size > 0 && (
              <button type="button" className="btn pedia-anchor-jump" onClick={scrollToTargetVerse}>
                <ArrowDown size={12} />
                <span>{ru ? 'К фрагменту' : 'Jump to verse'}</span>
              </button>
            )}
          </div>
        )}
      </header>

      {loading ? (
        <div className="pedia-reader-loading" role="status">
          {ru ? 'Загрузка текста главы…' : 'Loading chapter text…'}
        </div>
      ) : !doc && onRetry ? (
        <section className="pedia-corpus-placeholder">
          <p role="status">
            {ru
              ? 'Не удалось загрузить главу. Проверьте соединение и повторите попытку.'
              : 'Could not load the chapter. Check your connection and try again.'}
          </p>
          <button type="button" className="btn" onClick={onRetry}>
            {ru ? 'Загрузить ещё раз' : 'Try again'}
          </button>
        </section>
      ) : doc ? (
        <>
          <div
            className="pedia-reader-controls"
            role="toolbar"
            aria-label={ru ? 'Настройки чтения' : 'Reading display options'}
          >
            {hasTranslationLayer && hasSanskritLayer && (
              <div className="chip-group compact-chips">
                <button
                  type="button"
                  className={`chip ${effectiveReadingMode === 'parallel' ? 'active' : ''}`}
                  disabled={!hasSanskritLayer || !hasTranslationLayer}
                  title={
                    !hasSanskritLayer || !hasTranslationLayer
                      ? ru
                        ? 'В этой главе доступен один слой текста'
                        : 'Only one text layer is available for this chapter'
                      : ru
                        ? 'Оригинал и пояснение рядом'
                        : 'Original and reading aid side by side'
                  }
                  onClick={() => onChangeReadingMode('parallel')}
                >
                  {ru ? 'Параллельно' : 'Parallel'}
                </button>
                <button
                  type="button"
                  className={`chip ${effectiveReadingMode === 'translation' ? 'active' : ''}`}
                  disabled={!hasTranslationLayer}
                  onClick={() => onChangeReadingMode('translation')}
                >
                  {workingCount > 0 || docSource === 'local'
                    ? ru
                      ? 'Перевод'
                      : 'Translation'
                    : synopsisOnlyCount > 0
                      ? ru
                        ? 'Пересказ'
                        : 'Synopsis'
                      : ru
                        ? 'Перевод'
                        : 'Translation'}
                </button>
                <button
                  type="button"
                  className={`chip ${effectiveReadingMode === 'sanskrit' ? 'active' : ''}`}
                  disabled={!hasSanskritLayer}
                  onClick={() => onChangeReadingMode('sanskrit')}
                >
                  {ru ? 'Санскрит' : 'Sanskrit'}
                </button>
              </div>
            )}

            {(effectiveReadingMode !== 'translation' ||
              doc.passages.some((p) => !getPassageDisplayTranslation(p, locale))) &&
              hasSanskritLayer && (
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
                  title={
                    ru
                      ? 'Удалить локальный файл главы из этого браузера'
                      : 'Remove local chapter file from this browser'
                  }
                >
                  <Trash2 size={13} />
                  <span>{ru ? 'Удалить лок.' : 'Remove local'}</span>
                </button>
              )}
            </div>
          </div>

          {sourceLink && (
            <p className="pedia-edition-note">
              {jhaScan
                ? ru
                  ? 'Санскрит по печатному изданию · IAST.'
                  : 'Sanskrit from the printed edition · IAST.'
                : ru
                  ? 'Санскрит · IAST автоматически.'
                  : 'Sanskrit · automated IAST.'}{' '}
              {workingCount > 0 && synopsisOnlyCount > 0
                ? ru
                  ? `Рабочий перевод с санскрита для ${workingCount} строф и краткий пересказ ещё для ${synopsisOnlyCount} строф (из ${doc.passages.length}), без академической рецензии.`
                  : `Working translation from Sanskrit for ${workingCount} stanzas and AI-assisted synopses for ${synopsisOnlyCount} more (of ${doc.passages.length}), without scholarly review.`
                : workingCount > 0
                  ? ru
                    ? `Рабочий перевод с санскрита охватывает ${workingCount} из ${doc.passages.length} строф. Подготовлен с помощью ИИ без внешней филологической рецензии.`
                    : `AI-assisted working translation from Sanskrit for ${workingCount} of ${doc.passages.length} stanzas. No external scholarly review.`
                  : synopsisOnlyCount > 0
                    ? ru
                      ? `Краткий пересказ для ${synopsisOnlyCount} из ${doc.passages.length} строф подготовлен с помощью ИИ. Это ориентир для чтения, без филологической рецензии.`
                      : `AI-assisted summaries for ${synopsisOnlyCount} of ${doc.passages.length} stanzas. Reading aids without scholarly review.`
                    : ru
                      ? 'Для этой главы пока нет пересказа.'
                      : 'No synopsis for this chapter yet.'}
            </p>
          )}
          {docSource === 'local' && (
            <p className="pedia-edition-note">
              {ru
                ? 'В вашем файле может быть другая нумерация. Ссылка на локальную главу работает только в этом браузере.'
                : 'Your file may use different numbering. Local chapter links work only in this browser.'}
            </p>
          )}
          {doc.intro?.[locale] && <p className="pedia-chapter-intro">{doc.intro[locale]}</p>}

          <div className="pedia-passages">
            {doc.passages.map((passage) => {
              const isTarget = passageMatches.has(passage.id);
              const backlinks = passageBacklinks.get(passage.id) ?? [];
              const hasActiveMatch = backlinks.some((b) => activeChartKnowledgeIds?.has(b.id));
              const translation = getPassageDisplayTranslation(passage, locale);
              const showSanskrit =
                (effectiveReadingMode !== 'translation' || !translation) &&
                Boolean(passage.devanagari || passage.iast);
              const showTranslation =
                (effectiveReadingMode !== 'sanskrit' || !showSanskrit) && Boolean(translation);

              const attachRef =
                passage.id === firstMatchId
                  ? (node: HTMLElement | null) => {
                      firstMatchRef.current = node;
                    }
                  : undefined;
              const anchor =
                passage.number && !duplicateNumbers.has(passage.number)
                  ? passage.number
                  : passage.id;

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
                      onClick={() => onCopyPassageLink(anchor)}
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

                  {sourceLink &&
                    passage.id === firstMatchId &&
                    citedSource?.contextOnly &&
                    citedSource.note && (
                      <p className="pedia-citation-note">
                        <strong>{ru ? 'Для контекста. ' : 'Background. '}</strong>
                        {citedSource.note[locale]}
                      </p>
                    )}
                  <div
                    className={`pedia-passage-grid ${
                      showSanskrit && showTranslation && effectiveReadingMode === 'parallel'
                        ? 'two-col'
                        : 'one-col'
                    }`}
                  >
                    {showSanskrit && (
                      <div className="pedia-sanskrit-col" lang="sa">
                        {(sanskritScript !== 'iast' || !passage.iast) && passage.devanagari && (
                          <p className="pedia-devanagari">{passage.devanagari}</p>
                        )}
                        {(sanskritScript !== 'devanagari' || !passage.devanagari) &&
                          passage.iast && (
                            <p className="pedia-iast" lang="sa-Latn">
                              {passage.iast}
                            </p>
                          )}
                      </div>
                    )}

                    {showTranslation && translation && (
                      <div className="pedia-translation-col">
                        {translation.kind === 'working' && (
                          <span className="pedia-reading-kind">
                            {ru
                              ? 'Рабочий перевод с санскрита · без внешней рецензии'
                              : 'Working translation from Sanskrit · no external review'}
                          </span>
                        )}
                        {translation.kind === 'synopsis' && (
                          <span className="pedia-reading-kind">
                            {ru ? 'Краткий пересказ · ИИ' : 'AI-assisted synopsis'}
                          </span>
                        )}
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
              {doc.attribution.sanskritSource && !sourceLink && (
                <div>
                  <strong>{ru ? 'Санскритский корпус: ' : 'Sanskrit source: '}</strong>
                  {doc.attribution.sanskritSource}
                </div>
              )}
              {doc.attribution.translationNote?.[locale] && (
                <div>
                  {sourceLink && (
                    <a href={sourceLink} target="_blank" rel="noreferrer">
                      {jhaScan ? 'Sītārāma Jhā · 1952. ' : 'Wikisource · CC BY-SA 4.0. '}
                    </a>
                  )}
                  {doc.attribution.translationNote[locale]}
                </div>
              )}
            </footer>
          )}
        </>
      ) : (
        /* Structured Chapter Dossier when full text is not yet attached */
        <div className="pedia-chapter-unloaded">
          {!localEdition && chapterEntries.length > 0 && (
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
                            <span className="badge benefic">✦ {ru ? 'В карте' : 'In chart'}</span>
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
                {localEdition
                  ? ru
                    ? 'В этом браузере нет файла по ссылке'
                    : 'The linked file is not in this browser'
                  : ru
                    ? 'Полный текст этой главы ещё не подключён'
                    : 'Full text of this chapter is not loaded yet'}
              </strong>
            </div>
            <p>
              {ru
                ? 'Можно открыть свой файл главы в формате JSON. Он сохранится только в этом браузере.'
                : 'Open your own chapter as a JSON file. It stays in this browser.'}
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
              <button type="button" className="btn" onClick={onDownloadTemplate}>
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
          <button type="button" className="btn" onClick={() => onNavigateChapter(prevChapter)}>
            <ArrowLeft size={13} />
            <span>{ru ? `Глава ${prevChapter}` : `Chapter ${prevChapter}`}</span>
          </button>
        ) : (
          <span />
        )}

        <button type="button" className="btn" onClick={onOpenTreatiseOverview}>
          <BookOpen size={13} />
          <span>{ru ? 'Оглавление' : 'Contents'}</span>
        </button>

        {nextChapter ? (
          <button type="button" className="btn" onClick={() => onNavigateChapter(nextChapter)}>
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
