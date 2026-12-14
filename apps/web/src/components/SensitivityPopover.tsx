import {
  assessChartSensitivity,
  type ChartSensitivity,
  formatMinutesCompact,
  type LayerStabilityStatus,
  type TzUncertaintyContext,
} from '@jyotish/core';
import { Info } from 'lucide-react';
import { useMemo } from 'react';
import {
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';

const CORRIDOR_PRESETS = [
  { min: 2, labelRu: 'Точно ±2 мин', labelEn: 'Exact ±2 min' },
  { min: 5, labelRu: 'Бирка ±5 мин', labelEn: 'Record ±5 min' },
  { min: 15, labelRu: 'Примерно ±15 мин', labelEn: 'Approx ±15 min' },
] as const;

interface SensitivityPopoverProps {
  sensitivity: ChartSensitivity;
  corridorMinutes: number;
  onChangeCorridor: (minutes: number) => void;
  tzUncertainty?: TzUncertaintyContext | undefined;
  locale: Locale;
  terminology: TerminologyStyle;
  timeShiftSeconds?: number;
  shiftedTimeLabel?: string;
  onShiftTimeSeconds?: (deltaSeconds: number) => void;
  onResetTimeShift?: () => void;
  onApplyTimeShift?: () => void;
}

function formatShiftDelta(sec: number, locale: Locale): string {
  const sign = sec > 0 ? '+' : '−';
  const abs = Math.abs(sec);
  if (abs < 60) return `${sign}${abs}${locale === 'ru' ? 'с' : 's'}`;
  const mins = Math.floor(abs / 60);
  const rem = abs % 60;
  if (rem === 0) return `${sign}${mins}${locale === 'ru' ? 'м' : 'm'}`;
  return `${sign}${mins}${locale === 'ru' ? 'м' : 'm'} ${rem}${locale === 'ru' ? 'с' : 's'}`;
}

function StatusGlyph({ status, locale }: { status: LayerStabilityStatus; locale: Locale }) {
  const ru = locale === 'ru';
  if (status === 'unavailable') {
    return (
      <span role="img" className="sens-glyph" aria-label={ru ? 'нет оценки' : 'not assessed'}>
        —
      </span>
    );
  }
  if (status === 'stable') {
    return (
      <span role="img" className="sens-glyph ok" aria-label={ru ? 'стабильно' : 'stable'}>
        ✓
      </span>
    );
  }
  if (status === 'edge') {
    return (
      <span role="img" className="sens-glyph edge" aria-label={ru ? 'на границе' : 'edge'}>
        ~
      </span>
    );
  }
  return (
    <span role="img" className="sens-glyph changes" aria-label={ru ? 'меняется' : 'changes'}>
      ✕
    </span>
  );
}

export function SensitivityPopover({
  sensitivity,
  corridorMinutes,
  onChangeCorridor,
  tzUncertainty,
  locale,
  terminology,
  timeShiftSeconds = 0,
  shiftedTimeLabel,
  onShiftTimeSeconds,
  onResetTimeShift,
  onApplyTimeShift,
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
    return (
      <>
        <span style={{ whiteSpace: 'nowrap' }}>{p}</span>
        {' · '}
        <span style={{ whiteSpace: 'nowrap' }}>{n}</span>
      </>
    );
  };

  const chalitInCorridor = sensitivity.chalitShifts.filter((c) => c.minutes <= corridorMinutes);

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
            `${formatGrahaName(c.body, locale, terminology)} (${c.direction === 'prev' ? '−' : '+'}${formatMinutesCompact(c.minutes, locale)})`,
        )
        .join(', ');
      return chalitInCorridor.length > 3 ? `${names} +${chalitInCorridor.length - 3}` : names;
    }
    return ru ? fallbackRu : fallbackEn;
  };

  const d60 = sensitivity.vargaLagna?.D60;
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
      width={376}
      triggerClassName={`sens-pill risk-${assessment.riskLevel}`}
      trigger={
        <>
          <span className={`sens-dot risk-${assessment.riskLevel}`} />
          <span>{badgeText}</span>
          {timeShiftSeconds !== 0 && (
            <span className="time-shift-pill">{formatShiftDelta(timeShiftSeconds, locale)}</span>
          )}
          <Info size={12.5} className="info-circle-icon" />
        </>
      }
    >
      <div className="tabular">
        <p className="sens-summary">{ru ? assessment.summaryRu : assessment.summaryEn}</p>

        {onShiftTimeSeconds && (
          <div className="time-shift-box">
            <div className="time-shift-head">
              <strong>{ru ? 'Пробный сдвиг времени' : 'Quick time check'}</strong>
              <span style={{ color: timeShiftSeconds ? 'var(--accent)' : 'var(--muted)' }}>
                {timeShiftSeconds !== 0
                  ? `${formatShiftDelta(timeShiftSeconds, locale)}${shiftedTimeLabel ? ` · ${shiftedTimeLabel}` : ''}`
                  : ru
                    ? 'без записи в карту'
                    : 'preview only'}
              </span>
            </div>
            <div className="time-shift-btns">
              {(
                [
                  [-300, ru ? '−5м' : '−5m'],
                  [-60, ru ? '−1м' : '−1m'],
                  [-10, ru ? '−10с' : '−10s'],
                  [10, ru ? '+10с' : '+10s'],
                  [60, ru ? '+1м' : '+1m'],
                  [300, ru ? '+5м' : '+5m'],
                ] as const
              ).map(([delta, label]) => (
                <button
                  key={delta}
                  type="button"
                  className="btn"
                  onClick={() => onShiftTimeSeconds(delta)}
                >
                  {label}
                </button>
              ))}
            </div>
            {timeShiftSeconds !== 0 && onResetTimeShift && onApplyTimeShift && (
              <div className="time-shift-apply">
                <button
                  type="button"
                  className="btn"
                  style={{ padding: '3px 8px', fontSize: 11.2 }}
                  onClick={onResetTimeShift}
                >
                  {ru ? 'Сбросить' : 'Reset'}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ padding: '3px 9px', fontSize: 11.2 }}
                  onClick={onApplyTimeShift}
                >
                  {ru ? 'Применить к карте' : 'Apply to chart'}
                </button>
              </div>
            )}
          </div>
        )}

        <div className="sens-corridor-bar">
          <div className="chip-group" style={{ width: '100%', justifyContent: 'space-between' }}>
            {CORRIDOR_PRESETS.map((p) => (
              <button
                key={p.min}
                type="button"
                className={`chip ${corridorMinutes === p.min ? 'active' : ''}`}
                style={{ flex: 1, padding: '3px 6px', fontSize: 11.2, textAlign: 'center' }}
                onClick={() => onChangeCorridor(p.min)}
                aria-pressed={corridorMinutes === p.min}
              >
                {ru ? p.labelRu : p.labelEn}
              </button>
            ))}
          </div>
        </div>

        <div style={{ fontSize: 10.8, color: 'var(--muted)', marginBottom: 6 }}>
          {ru
            ? 'Сдвиг времени раньше (−) / позже (+) до смены слоя:'
            : 'Time shift earlier (−) / later (+) until layer changes:'}
        </div>

        <div className="sens-rows">
          {assessment.layers.map((layer) => (
            <div key={layer.id} className="sens-row">
              <div className="sens-row-left">
                <StatusGlyph status={layer.status} locale={locale} />
                <strong>{ru ? layerNames[layer.id]!.ru : layerNames[layer.id]!.en}</strong>
              </div>
              <div className="sens-row-detail">
                {renderLayerDetail(layer.id, layer.detailRu, layer.detailEn)}
              </div>
            </div>
          ))}
        </div>

        {assessment.tzImpact && (
          <div className="explain-card" style={{ marginTop: 9, fontSize: 11.4 }}>
            <strong>{ru ? 'Спорный часовой пояс:' : 'Timezone alternative:'}</strong>{' '}
            {ru
              ? assessment.tzImpact.changesD1
                ? `вариант «${assessment.tzImpact.labelRu}» меняет знак Лагны D-1 — перепроверьте пояс под полем UTC.`
                : `при варианте «${assessment.tzImpact.labelRu}» знак Лагны D-1 сохраняется${assessment.tzImpact.changesD9 ? ' (меняется D-9)' : ''}.`
              : assessment.tzImpact.changesD1
                ? `"${assessment.tzImpact.labelEn}" changes the D-1 Lagna sign — verify timezone under UTC.`
                : `under "${assessment.tzImpact.labelEn}", D-1 Lagna stays unchanged${assessment.tzImpact.changesD9 ? ' (D-9 changes)' : ''}.`}
          </div>
        )}

        <div className="sens-footnote">
          {d60 && (
            <div>
              <strong>D-60</strong> · {fmtSignWin(d60)}
            </div>
          )}
          {ru
            ? 'Проверьте лагну каждой из 16 карт во вкладке «Варги». Погрешность времени там та же.'
            : 'Check all 16 ascendants under Vargas using the same birth time uncertainty.'}
        </div>
      </div>
    </InfoPopover>
  );
}
