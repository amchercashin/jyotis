import { useMemo } from 'react';
import {
  assessChartSensitivity,
  formatMinutesCompact,
  type ChartSensitivity,
  type LayerStabilityStatus,
  type TzUncertaintyContext,
} from '@jyotish/core';
import { Info } from 'lucide-react';
import {
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';

const CORRIDOR_PRESETS = [2, 5, 10, 30, 60] as const;

interface SensitivityPopoverProps {
  sensitivity: ChartSensitivity;
  corridorMinutes: number;
  onChangeCorridor: (minutes: number) => void;
  tzUncertainty?: TzUncertaintyContext | undefined;
  locale: Locale;
  terminology: TerminologyStyle;
}

function StatusGlyph({ status }: { status: LayerStabilityStatus }) {
  if (status === 'stable') {
    return <span className="sens-glyph ok" aria-label="stable">✓</span>;
  }
  if (status === 'edge') {
    return <span className="sens-glyph edge" aria-label="edge">~</span>;
  }
  return <span className="sens-glyph changes" aria-label="changes">✕</span>;
}

export function SensitivityPopover({
  sensitivity,
  corridorMinutes,
  onChangeCorridor,
  tzUncertainty,
  locale,
  terminology,
}: SensitivityPopoverProps) {
  const ru = locale === 'ru';
  const assessment = useMemo(
    () => assessChartSensitivity(sensitivity, corridorMinutes, tzUncertainty),
    [sensitivity, corridorMinutes, tzUncertainty],
  );

  const fmtSignWin = (w: ChartSensitivity['d1Lagna']) => {
    const p = w.prev
      ? `−${formatMinutesCompact(w.prev.minutes, locale)} (${formatRashiName(w.prev.toValue, locale, terminology)})`
      : `>−${formatMinutesCompact(w.maxSearchMin, locale)}`;
    const n = w.next
      ? `+${formatMinutesCompact(w.next.minutes, locale)} (${formatRashiName(w.next.toValue, locale, terminology)})`
      : `>+${formatMinutesCompact(w.maxSearchMin, locale)}`;
    return `${p} · ${n}`;
  };

  const chalitInCorridor = sensitivity.chalitShifts.filter(
    (c) => c.minutes <= corridorMinutes,
  );

  const layerNames: Record<string, { ru: string; en: string }> = {
    d1: { ru: 'D-1 Лагна', en: 'D-1 Lagna' },
    d9: { ru: 'D-9 Навамша', en: 'D-9 Navamsha' },
    d10: { ru: 'D-10 Дашамша', en: 'D-10 Dashamsha' },
    moon: { ru: 'Луна / Даша', en: 'Moon / Dasha' },
    chalit: { ru: 'Бхава-чалит', en: 'Bhava Chalit' },
    sun: { ru: 'Восход / Вара', en: 'Sunrise / Vara' },
  };

  const renderLayerDetail = (id: string, fallbackRu: string, fallbackEn: string) => {
    if (id === 'd1') return fmtSignWin(sensitivity.d1Lagna);
    if (id === 'd9') return fmtSignWin(sensitivity.d9Lagna);
    if (id === 'd10') return fmtSignWin(sensitivity.d10Lagna);
    if (id === 'chalit' && !sensitivity.chalitDegenerate && chalitInCorridor.length > 0) {
      const names = chalitInCorridor
        .slice(0, 3)
        .map(
          (c) =>
            `${formatGrahaName(c.body, locale, terminology)} (${formatMinutesCompact(c.minutes, locale)})`,
        )
        .join(', ');
      return chalitInCorridor.length > 3
        ? `${names} +${chalitInCorridor.length - 3}`
        : names;
    }
    return ru ? fallbackRu : fallbackEn;
  };

  const badgeText = ru ? assessment.badgeRu : assessment.badgeEn;

  return (
    <InfoPopover
      title={ru ? 'Устойчивость карты и ректификация' : 'Chart Stability & Rectification'}
      ariaLabel={
        ru
          ? `Устойчивость карты: ${badgeText}. Нажмите для подробностей`
          : `Chart stability: ${badgeText}. Click for details`
      }
      align="right"
      width={360}
      triggerClassName={`sens-pill risk-${assessment.riskLevel}`}
      trigger={
        <>
          <span className={`sens-dot risk-${assessment.riskLevel}`} />
          <span>{badgeText}</span>
          <Info size={12.5} className="info-circle-icon" />
        </>
      }
    >
      <div className="tabular">
        <p className="sens-summary">{ru ? assessment.summaryRu : assessment.summaryEn}</p>

        <div className="sens-corridor-bar">
          <span style={{ fontSize: 11, color: 'var(--muted)', fontWeight: 600 }}>
            {ru ? 'Точность бирки:' : 'Time corridor:'}
          </span>
          <div className="chip-group">
            {CORRIDOR_PRESETS.map((m) => (
              <button
                key={m}
                type="button"
                className={`chip ${corridorMinutes === m ? 'active' : ''}`}
                style={{ padding: '2px 6px', fontSize: 11 }}
                onClick={() => onChangeCorridor(m)}
              >
                ±{m}
                {ru ? 'м' : 'm'}
              </button>
            ))}
          </div>
        </div>

        <div className="sens-rows">
          {assessment.layers.map((layer) => (
            <div key={layer.id} className="sens-row">
              <div className="sens-row-left">
                <StatusGlyph status={layer.status} />
                <strong>{ru ? layerNames[layer.id]!.ru : layerNames[layer.id]!.en}</strong>
              </div>
              <div className="sens-row-detail">
                {renderLayerDetail(layer.id, layer.detailRu, layer.detailEn)}
              </div>
            </div>
          ))}
        </div>

        <div className="sens-footnote">
          {ru
            ? 'Тонкая D-60 (Шаштиамша) меняется каждые ~1–2 мин и всегда требует ректификации.'
            : 'Fine D-60 (Shashtiamsha) shifts every ~1–2 min and always requires rectification.'}
        </div>
      </div>
    </InfoPopover>
  );
}
