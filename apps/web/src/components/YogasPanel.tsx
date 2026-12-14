import { type PediaRoute, sourceRefToPediaRoute } from '@jyotish/knowledge/routing';
import { formatSourceRef } from '@jyotish/knowledge/sources';
import type { ChartYogaReport, DetectedYoga, YogaCategory, YogaLens } from '@jyotish/rules';
import { BookOpen, Eye, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { Locale } from '../i18n/terms.ts';
import './yogasPanel.css';
import { InfoPopover } from './InfoPopover.tsx';

interface YogasPanelProps {
  report: ChartYogaReport;
  locale: Locale;
  activeYogaId: string | null;
  lensFilter: YogaLens | 'all';
  onChangeLensFilter: (lens: YogaLens | 'all') => void;
  onHoverYoga: (yoga: DetectedYoga | null) => void;
  onPinYoga: (yoga: DetectedYoga | null) => void;
  onShowOnChart?: (yoga: DetectedYoga) => void;
  onOpenPedia: (target: string | PediaRoute) => void;
  hint?: boolean | undefined;
  onDismissHint?: (() => void) | undefined;
}

const CATEGORY_TAG: Record<YogaCategory, { readonly ru: string; readonly en: string }> = {
  mahapurusha: { ru: 'Махапуруша', en: 'Mahapurusha' },
  raja: { ru: 'Раджа', en: 'Raja' },
  dhana: { ru: 'Богатство · Дхана', en: 'Wealth · Dhana' },
  chandra: { ru: 'Лунная ☾', en: 'Lunar ☾' },
  parivartana: { ru: 'Обмен ⇄', en: 'Exchange ⇄' },
  bhanga: { ru: 'Отмена · Бханга', en: 'Cancellation' },
  sambandha: { ru: 'Связь', en: 'Link' },
  dosha: { ru: 'Вызов / Доша', en: 'Challenge' },
  varga_feature: { ru: 'Навамша D-9', en: 'Navamsha D-9' },
};

const LENS_LABELS: Record<YogaLens | 'all', { readonly ru: string; readonly en: string }> = {
  all: { ru: 'Все', en: 'All' },
  D1: { ru: 'D-1', en: 'D-1' },
  CHANDRA: { ru: 'Луна ☾', en: 'Moon ☾' },
  D9: { ru: 'D-9', en: 'D-9' },
};

export function YogasPanel({
  report,
  locale,
  activeYogaId,
  lensFilter,
  onChangeLensFilter,
  onHoverYoga,
  onPinYoga,
  onShowOnChart,
  onOpenPedia,
  hint = false,
  onDismissHint,
}: YogasPanelProps) {
  const ru = locale === 'ru';
  const [showSambandha, setShowSambandha] = useState(true);
  const guideText = ru
    ? 'Нажмите или наведите на карточку — нужные дома, планеты и связи подсветятся на соответствующей карте. Полная легенда цветов и значков — в ⓘ на карте.'
    : 'Hover or click any card to highlight its houses, planets, and links on the matching chart. The full colour and glyph legend lives under ⓘ on the chart.';

  const rawList = lensFilter === 'all' ? report.all : report.byLens[lensFilter];
  const visible = showSambandha ? rawList : rawList.filter((y) => y.category !== 'sambandha');

  const countFor = (l: YogaLens | 'all') => {
    const list = l === 'all' ? report.all : report.byLens[l];
    return showSambandha ? list.length : list.filter((y) => y.category !== 'sambandha').length;
  };

  return (
    <div className="yogas-panel">
      <div className="yogas-toolbar">
        <div
          className="chip-group compact-chips"
          role="tablist"
          aria-label={ru ? 'Линза йог' : 'Yoga lens'}
        >
          {(['all', 'D1', 'CHANDRA', 'D9'] as const).map((lens) => (
            <button
              key={lens}
              type="button"
              role="tab"
              aria-selected={lensFilter === lens}
              className={`chip ${lensFilter === lens ? 'active' : ''}`}
              onClick={() => onChangeLensFilter(lens)}
            >
              {LENS_LABELS[lens][locale]} ({countFor(lens)})
            </button>
          ))}
        </div>

        <label className="yogas-sambandha-toggle">
          <input
            type="checkbox"
            checked={showSambandha}
            onChange={(e) => setShowSambandha(e.target.checked)}
          />
          <span>{ru ? 'Связи' : 'Links'}</span>
        </label>
        <InfoPopover
          title={ru ? 'Как читать йоги' : 'Reading yogas'}
          ariaLabel={ru ? 'Как читать йоги' : 'Reading yogas'}
          align="right"
          width={330}
        >
          <p>
            <Sparkles size={12} style={{ flexShrink: 0 }} /> {guideText}
          </p>
          <p>
            {ru
              ? 'Карточка йоги — это гипотеза по классическому правилу, а не приговор. Смотрите источники, силу и оговорки; «с оговоркой» и «отменена» меняют вывод.'
              : 'A yoga card is a hypothesis based on a classical rule, not a verdict. Check its sources, strength and modifiers; “modified” and “cancelled” change the reading.'}
          </p>
        </InfoPopover>
      </div>

      {hint && (
        <div className="pos-hint">
          <span>
            <Sparkles size={12} style={{ flexShrink: 0, verticalAlign: '-1px' }} /> {guideText}
          </span>
          {onDismissHint && (
            <button type="button" onClick={onDismissHint}>
              {ru ? 'Понятно' : 'Got it'}
            </button>
          )}
        </div>
      )}

      {visible.length === 0 ? (
        <div className="yogas-empty">
          {ru
            ? 'В этой линзе классические йоги из базового корпуса не обнаружены.'
            : 'No classical yogas from the core corpus were detected in this chart lens.'}
        </div>
      ) : (
        <div className="yogas-list">
          {visible.map((yoga) => {
            const isActive = activeYogaId === yoga.id;
            const name = ru ? yoga.nameRu : yoga.nameEn;
            const explanation = ru ? yoga.explanationRu : yoga.explanationEn;
            const summary = ru ? yoga.summaryRu : yoga.summaryEn;
            return (
              <article
                key={yoga.id}
                tabIndex={0}
                aria-current={isActive ? 'true' : undefined}
                className={`yoga-card tone-${yoga.tone} ${isActive ? 'active' : ''}`}
                onMouseEnter={() => onHoverYoga(yoga)}
                onMouseLeave={() => onHoverYoga(null)}
                onClick={() => onPinYoga(isActive ? null : yoga)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onPinYoga(isActive ? null : yoga);
                  }
                }}
              >
                <div className="yoga-card-head">
                  <div className="yoga-card-title-wrap">
                    <strong className="yoga-card-title">{name}</strong>
                    <span className="yoga-lens-tag">{LENS_LABELS[yoga.lens][locale]}</span>
                  </div>
                  <div className="yoga-card-badges">
                    <span
                      className={`badge ${yoga.tone === 'benefic' ? 'benefic' : yoga.tone === 'malefic' ? 'malefic' : yoga.tone === 'warn' ? 'warn' : ''}`}
                    >
                      {CATEGORY_TAG[yoga.category][locale]}
                    </span>
                    {yoga.strength === 'modified' && (
                      <span className="badge warn">{ru ? 'с оговоркой' : 'modified'}</span>
                    )}
                    {yoga.strength === 'cancelled' && (
                      <span className="badge">{ru ? 'отменена' : 'cancelled'}</span>
                    )}
                  </div>
                </div>

                <div className="yoga-card-formula">{explanation}</div>
                {summary && <div className="yoga-card-summary">{summary}</div>}

                {yoga.modifiers.length > 0 && (
                  <div className="yoga-mods">
                    {yoga.modifiers.map((m) => (
                      <span key={m.code} className={`yoga-mod-pill impact-${m.impact}`}>
                        {m.impact === 'boost' ? '↑ ' : m.impact === 'cancel' ? '✓ ' : '· '}
                        {ru ? m.labelRu : m.labelEn}
                      </span>
                    ))}
                  </div>
                )}

                <div className="yoga-card-foot">
                  <span className="yoga-source-text">
                    <span aria-hidden="true">
                      {yoga.reliability === 'classical_shloka' ? '🏛' : '🧭'}
                    </span>
                    {yoga.sources.map((src, idx) => (
                      <button
                        key={`${src.treatiseId}-${idx}`}
                        type="button"
                        className="yoga-source-btn"
                        title={
                          ru
                            ? 'Открыть первоисточник в Джйотишпедии'
                            : 'Open primary source in Jyotishpedia'
                        }
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenPedia(sourceRefToPediaRoute(src, yoga.knowledgeId));
                        }}
                      >
                        {formatSourceRef(src, locale)}
                      </button>
                    ))}
                  </span>
                  <div className="yoga-card-actions">
                    {onShowOnChart && (
                      <button
                        type="button"
                        className="yoga-foot-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onShowOnChart(yoga);
                        }}
                      >
                        <Eye size={11.5} />
                        <span>{ru ? 'На карте' : 'Highlight'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="yoga-foot-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenPedia(yoga.knowledgeId);
                      }}
                    >
                      <BookOpen size={11.5} />
                      <span>{ru ? 'Подробнее' : 'Details'}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
