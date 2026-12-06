import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ALL_KNOWLEDGE_ENTRIES,
  CATEGORY_LABELS,
  KNOWLEDGE_CATEGORIES,
  TREATISES,
  TREATISE_LIST,
  formatSourceRef,
  getEntriesByTreatise,
  getKnowledgeEntry,
  getKnowledgeScale,
  searchKnowledge,
  type KnowledgeCategory,
  type KnowledgeEntry,
  type TreatiseId,
} from '@jyotish/knowledge';
import { ArrowLeft, BookOpen, Search, X } from 'lucide-react';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import type { Locale, TerminologyStyle } from '../i18n/terms.ts';

interface JyotishpediaModalProps {
  open: boolean;
  initialTermId?: string | null;
  onClose: () => void;
  locale: Locale;
  terminology: TerminologyStyle;
}

type PediaFilter = KnowledgeCategory | 'all' | 'treatises';

const LEVEL_LABELS = {
  ru: { basic: 'Базовый', intermediate: 'Средний', advanced: 'Профи' },
  en: { basic: 'Basic', intermediate: 'Intermediate', advanced: 'Advanced' },
} as const;

export function JyotishpediaModal({
  open,
  initialTermId,
  onClose,
  locale,
  terminology,
}: JyotishpediaModalProps) {
  const ru = locale === 'ru';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PediaFilter>('all');
  const [selectedId, setSelectedId] = useState<string>('concept.dignity');
  const [selectedTreatiseId, setSelectedTreatiseId] = useState<TreatiseId>('bphs');
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap(dialogRef, open);

  useEffect(() => {
    if (!open) return;
    if (initialTermId && getKnowledgeEntry(initialTermId)) {
      setSelectedId(initialTermId);
      setFilter('all');
      setQuery('');
      setMobileShowDetail(true);
    } else {
      setMobileShowDetail(false);
    }
  }, [open, initialTermId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredEntries = useMemo(() => {
    if (filter === 'treatises') return [];
    return searchKnowledge(ALL_KNOWLEDGE_ENTRIES, query, filter, locale);
  }, [query, filter, locale]);

  const selectedEntry: KnowledgeEntry | undefined =
    filteredEntries.find((e) => e.id === selectedId) ??
    filteredEntries[0] ??
    getKnowledgeEntry(selectedId) ??
    ALL_KNOWLEDGE_ENTRIES[0];

  const selectedTreatise = TREATISES[selectedTreatiseId];
  const treatiseEntries = useMemo(
    () => (filter === 'treatises' ? getEntriesByTreatise(selectedTreatiseId) : []),
    [filter, selectedTreatiseId],
  );

  if (!open) return null;

  const openTerm = (id: string) => {
    setFilter('all');
    setSelectedId(id);
    setMobileShowDetail(true);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={ru ? 'Джйотишпедия — справочник терминов и трактатов' : 'Jyotishpedia — Glossary & Classical Treatises'}
      onClick={onClose}
    >
      <div ref={dialogRef} className="modal-card pedia-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <BookOpen size={17} color="var(--accent)" style={{ flexShrink: 0 }} />
            <div style={{ minWidth: 0 }}>
              <strong>{ru ? 'Джйотишпедия' : 'Jyotishpedia'}</strong>
              <span className="pedia-head-sub">
                {ru
                  ? ` · ${ALL_KNOWLEDGE_ENTRIES.length} терминов и ${TREATISE_LIST.length} трактатов`
                  : ` · ${ALL_KNOWLEDGE_ENTRIES.length} terms & ${TREATISE_LIST.length} treatises`}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-icon"
            onClick={onClose}
            aria-label={ru ? 'Закрыть' : 'Close'}
          >
            <X size={15} />
          </button>
        </div>

        <div className="pedia-toolbar">
          <div className="pedia-search-wrap">
            <Search size={14} className="pedia-search-icon" />
            <input
              type="search"
              className="input pedia-search-input"
              aria-label={ru ? 'Поиск по Джйотишпедии' : 'Search Jyotishpedia'}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (filter === 'treatises') setFilter('all');
              }}
              placeholder={
                ru
                  ? 'Поиск термина: диспозитор, учча, накшатра, дхана...'
                  : 'Search terms: dispositor, uccha, nakshatra, dhana...'
              }
            />
          </div>

          <div className="pedia-cats" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'all'}
              className={`chip ${filter === 'all' ? 'active' : ''}`}
              onClick={() => {
                setFilter('all');
                setMobileShowDetail(false);
              }}
            >
              {ru ? 'Все' : 'All'}
            </button>
            {KNOWLEDGE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={filter === cat}
                className={`chip ${filter === cat ? 'active' : ''}`}
                onClick={() => {
                  setFilter(cat);
                  setMobileShowDetail(false);
                }}
              >
                {CATEGORY_LABELS[cat][locale]}
              </button>
            ))}
            <button
              type="button"
              role="tab"
              aria-selected={filter === 'treatises'}
              className={`chip ${filter === 'treatises' ? 'active' : ''}`}
              onClick={() => {
                setFilter('treatises');
                setMobileShowDetail(false);
              }}
            >
              {ru ? '🏛 Первоисточники' : '🏛 Treatises'}
            </button>
          </div>
        </div>

        <div className={`pedia-body ${mobileShowDetail ? 'mobile-detail-open' : ''}`}>
          {/* Left index column */}
          <div className="pedia-list">
            {filter === 'treatises' ? (
              TREATISE_LIST.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  className={`pedia-list-item ${selectedTreatiseId === tr.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedTreatiseId(tr.id);
                    setMobileShowDetail(true);
                  }}
                >
                  <div className="pedia-item-title">{tr.fullName[locale]}</div>
                  <div className="pedia-item-sub">
                    {tr.author[locale]} · {tr.edition}
                  </div>
                </button>
              ))
            ) : filteredEntries.length === 0 ? (
              <div className="pedia-empty">
                {ru ? 'Ничего не найдено по запросу.' : 'No matching terms found.'}
              </div>
            ) : (
              filteredEntries.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`pedia-list-item ${selectedEntry?.id === item.id ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedId(item.id);
                    setMobileShowDetail(true);
                  }}
                >
                  <div className="pedia-item-title">{item.title[locale]}</div>
                  <div className="pedia-item-sub">
                    {item.sanskrit
                      ? `${item.sanskrit.iast} · ${item.sanskrit.devanagari}`
                      : CATEGORY_LABELS[item.category][locale]}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Right reading column */}
          <div className="pedia-article">
            <button
              type="button"
              className="btn pedia-mobile-back"
              onClick={() => setMobileShowDetail(false)}
            >
              <ArrowLeft size={13} />
              <span>{ru ? 'К списку терминов' : 'Back to list'}</span>
            </button>

            {filter === 'treatises' ? (
              <div>
                <h3 className="pedia-article-title">{selectedTreatise.fullName[locale]}</h3>
                <div className="pedia-article-sk">
                  {selectedTreatise.sanskrit.iast} · {selectedTreatise.sanskrit.devanagari}
                </div>
                <div className="pedia-meta-pills">
                  <span className="badge">{selectedTreatise.author[locale]}</span>
                  <span className="badge">{selectedTreatise.era[locale]}</span>
                  <span className="badge benefic">
                    {ru ? 'Издание: ' : 'Edition: '}
                    {selectedTreatise.edition}
                  </span>
                </div>
                <p className="pedia-para">{selectedTreatise.description[locale]}</p>

                <div className="pedia-section-h">
                  {ru
                    ? `Связанные термины и правила (${treatiseEntries.length})`
                    : `Referenced terms & rules (${treatiseEntries.length})`}
                </div>
                <div className="pedia-related-grid">
                  {treatiseEntries.map((ent) => (
                    <button
                      key={ent.id}
                      type="button"
                      className="term-related-chip"
                      onClick={() => openTerm(ent.id)}
                    >
                      {ent.title[locale]}
                    </button>
                  ))}
                </div>
              </div>
            ) : selectedEntry ? (
              <div>
                <h3 className="pedia-article-title">{selectedEntry.title[locale]}</h3>
                {selectedEntry.sanskrit && (
                  <div className="pedia-article-sk">
                    {selectedEntry.sanskrit[locale]} · {selectedEntry.sanskrit.iast} ·{' '}
                    {selectedEntry.sanskrit.devanagari}
                  </div>
                )}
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
                  <div
                    className="term-scale-bar"
                    style={{ margin: '10px 0 12px' }}
                  >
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
                  <div className="explain-card" style={{ marginTop: 10 }}>
                    <strong>{ru ? 'Как читать в карте: ' : 'How to read in a chart: '}</strong>
                    {selectedEntry.howToRead[locale]}
                  </div>
                )}

                {selectedEntry.sources.length > 0 ? (
                  <div style={{ marginTop: 14 }}>
                    <div className="pedia-section-h">
                      {ru ? 'Опора на первоисточники' : 'Classical Sources'}
                    </div>
                    <div className="pedia-sources-list">
                      {selectedEntry.sources.map((src, idx) => {
                        const tr = TREATISES[src.treatiseId];
                        return (
                          <button
                            key={`${src.treatiseId}-${idx}`}
                            type="button"
                            className="pedia-source-card"
                            onClick={() => {
                              setSelectedTreatiseId(src.treatiseId);
                              setFilter('treatises');
                              setMobileShowDetail(true);
                            }}
                          >
                            <strong>{formatSourceRef(src, locale)}</strong>
                            <span>
                              {tr.fullName[locale]} · {tr.edition}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : selectedEntry.standardRef ? (
                  <div style={{ marginTop: 14 }}>
                    <div className="pedia-section-h">
                      {ru ? 'Стандарт и методология' : 'Standard & Methodology'}
                    </div>
                    <div className="pedia-source-card" style={{ cursor: 'default' }}>
                      <strong>📐 {selectedEntry.standardRef[locale]}</strong>
                    </div>
                  </div>
                ) : null}

                {(selectedEntry.relatedIds?.length ?? 0) > 0 && (
                  <div style={{ marginTop: 14 }}>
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
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
