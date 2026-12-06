import { memo } from 'react';
import {
  ALL_GRAHAS,
  findActiveVimshottariChainFromSummary,
  formatDms,
  type FullChartResult,
} from '@jyotish/core';
import {
  UI_TEXT,
  formatAyanamshaName,
  formatDignity,
  formatGrahaName,
  formatRashiName,
  formatRetroTableBadge,
  formatVaraCounterpart,
  formatVaraName,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import {
  VedicChartSvg,
  getChartViewLagnaSign,
  getChartViewMeta,
  type ChartLayers,
  type ChartStyle,
  type ChartViewId,
} from './VedicChartSvg.tsx';

interface PrintSheetProps {
  chart: FullChartResult;
  title: string;
  birthDate: string;
  birthTime: string;
  offsetStr: string;
  placeStr: string;
  anonymize: boolean;
  leftVarga: ChartViewId;
  rightVarga: ChartViewId;
  chartStyle: ChartStyle;
  retroStyle: RetrogradeStyle;
  layers: ChartLayers;
  locale: Locale;
  terminology: TerminologyStyle;
  nowJdUt: number;
  sunriseStr: string;
  sunsetStr: string;
}

const NOOP_SELECT_GRAHA = () => {};

/**
 * Выделенный A4-лист для печати / сохранения в PDF.
 * Всегда смонтирован в DOM с классом .print-only, поэтому печатается одинаково чётко
 * из светлой и тёмной темы (Graphite), с любой вкладки и с телефона.
 */
export const PrintSheet = memo(function PrintSheet({
  chart,
  title,
  birthDate,
  birthTime,
  offsetStr,
  placeStr,
  anonymize,
  leftVarga,
  rightVarga,
  chartStyle,
  retroStyle,
  layers,
  locale,
  terminology,
  nowJdUt,
  sunriseStr,
  sunsetStr,
}: PrintSheetProps) {
  const t = UI_TEXT[locale];
  const activeChain = findActiveVimshottariChainFromSummary(
    chart.vimshottari,
    chart.jdUt,
    nowJdUt,
    3,
  );

  const leftLagnaSign = getChartViewLagnaSign(chart, leftVarga);
  const rightLagnaSign = getChartViewLagnaSign(chart, rightVarga);
  const leftMeta = getChartViewMeta(leftVarga, locale);
  const rightMeta = getChartViewMeta(rightVarga, locale);
  const formatChartRefDeg = (varga: ChartViewId): string => {
    if (varga === 'D1' || varga === 'CHALIT') return ` ${formatDms(chart.lagna.degreeInSign)}`;
    if (varga === 'CHANDRA') return ` ${formatDms(chart.grahas.Moon.degreeInSign)}`;
    if (varga === 'SURYA') return ` ${formatDms(chart.grahas.Sun.degreeInSign)}`;
    return '';
  };

  return (
    <div className="print-only print-sheet tabular">
      {/* Header */}
      <div className="print-header">
        <div>
          <strong style={{ fontSize: '13.5pt' }}>{title}</strong>
          <div style={{ fontSize: '8.5pt', color: '#444', marginTop: '2pt' }}>
            {t.ayanamsha}: {formatAyanamshaName(chart.config.ayanamsha)} ({formatDms(chart.ayanamshaDeg)}) ·{' '}
            {chart.config.nodeType === 'true' ? t.nodesTrue : t.nodesMean} · {t.lagna}:{' '}
            {formatRashiName(chart.lagna.signIndex, locale, terminology)}{' '}
            {formatDms(chart.lagna.degreeInSign)}
          </div>
        </div>
        <div style={{ textAlign: 'right', fontSize: '9pt', color: '#333' }}>
          <div>
            {birthDate} {birthTime} ({offsetStr})
          </div>
          {!anonymize && <div style={{ color: '#555' }}>{placeStr}</div>}
        </div>
      </div>

      {/* Two charts side-by-side */}
      <div className="print-charts-grid">
        <div className="print-chart-box">
          <div className="print-chart-caption">
            <strong>{leftMeta.id} · {locale === 'ru' ? leftMeta.ru : leftMeta.en}</strong>
            <span>
              {leftMeta.refLabel}: {formatRashiName(leftLagnaSign, locale, terminology)}
              {formatChartRefDeg(leftVarga)}
            </span>
          </div>
          <div className="print-svg-frame">
            <VedicChartSvg
              chart={chart}
              varga={leftVarga}
              style={chartStyle}
              retroStyle={retroStyle}
              layers={layers}
              locale={locale}
              terminology={terminology}
              selectedGraha={null}
              onSelectGraha={NOOP_SELECT_GRAHA}
            />
          </div>
        </div>

        <div className="print-chart-box">
          <div className="print-chart-caption">
            <strong>{rightMeta.id} · {locale === 'ru' ? rightMeta.ru : rightMeta.en}</strong>
            <span>
              {rightMeta.refLabel}: {formatRashiName(rightLagnaSign, locale, terminology)}
              {formatChartRefDeg(rightVarga)}
            </span>
          </div>
          <div className="print-svg-frame">
            <VedicChartSvg
              chart={chart}
              varga={rightVarga}
              style={chartStyle}
              retroStyle={retroStyle}
              layers={layers}
              locale={locale}
              terminology={terminology}
              selectedGraha={null}
              onSelectGraha={NOOP_SELECT_GRAHA}
            />
          </div>
        </div>
      </div>

      {/* Compact Panchanga strip */}
      <div className="print-panchanga">
        <div>
          <span className="print-k">{t.tithi}:</span> {chart.panchanga.tithi[locale]}
        </div>
        <div>
          <span className="print-k">{t.vara}:</span>{' '}
          {formatVaraName(chart.panchanga.vara, locale, terminology)} (
          {formatVaraCounterpart(chart.panchanga.vara, locale, terminology)})
        </div>
        <div>
          <span className="print-k">{t.nakshatra}:</span>{' '}
          {chart.panchanga.nakshatra.info[locale]} ({chart.panchanga.nakshatra.pada})
        </div>
        <div>
          <span className="print-k">{t.yoga} / {t.karana}:</span>{' '}
          {chart.panchanga.yoga[locale]} / {chart.panchanga.karana[locale]}
        </div>
        <div>
          <span className="print-k">{t.sunrise}:</span> {sunriseStr} / {sunsetStr}
        </div>
        {chart.panchanga.gulika && (
          <div>
            <span className="print-k">Gk / Md:</span>{' '}
            {formatRashiName(chart.panchanga.gulika.signIndex, locale, terminology)}{' '}
            {formatDms(chart.panchanga.gulika.degreeInSign)}
            {chart.panchanga.mandi
              ? ` · ${formatRashiName(chart.panchanga.mandi.signIndex, locale, terminology)} ${formatDms(chart.panchanga.mandi.degreeInSign)}`
              : ''}
          </div>
        )}
      </div>

      {/* Grahas Table */}
      <table className="print-table">
        <thead>
          <tr>
            <th>{locale === 'ru' ? 'Граха' : 'Graha'}</th>
            <th>D-1</th>
            <th>{locale === 'ru' ? 'Градусы' : 'Deg'}</th>
            <th>{locale === 'ru' ? 'Дом' : 'H'}</th>
            <th>{locale === 'ru' ? 'Чалит' : 'Ch'}</th>
            <th>D-9</th>
            <th>D-10</th>
            <th>{t.nakshatra}</th>
            <th>{locale === 'ru' ? 'Статус' : 'Status'}</th>
          </tr>
        </thead>
        <tbody>
          {ALL_GRAHAS.map((body) => {
            const g = chart.grahas[body];
            const chalitH = chart.chalit.grahaChalitHouse[body];
            const shifted = chalitH !== g.wholeSignHouse;
            const statuses = [
              g.dignity !== 'neutral' ? formatDignity(g.dignity, locale, terminology) : '',
              g.isVargottama ? '▫' : '',
              g.isRetrograde && body !== 'Rahu' && body !== 'Ketu'
                ? formatRetroTableBadge(retroStyle)
                : '',
              g.isStationary ? 'S' : '',
              g.isCombust ? '^' : '',
              g.isGandanta ? t.badgeGandantaShort : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <tr key={body}>
                <td>
                  <strong>{formatGrahaName(body, locale, terminology)}</strong>
                </td>
                <td>{formatRashiName(g.signIndex, locale, terminology)}</td>
                <td>{formatDms(g.degreeInSign)}</td>
                <td>{g.wholeSignHouse}</td>
                <td>
                  {chalitH}
                  {shifted ? '*' : ''}
                </td>
                <td>{formatRashiName(chart.vargas.D9.grahas[body].signIndex, locale, terminology)}</td>
                <td>{formatRashiName(chart.vargas.D10.grahas[body].signIndex, locale, terminology)}</td>
                <td>
                  {g.nakshatra[locale]} ({g.pada})
                </td>
                <td>{statuses || '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {/* Vimshottari Mahadashas (all 10) */}
      <div className="print-dasha-block">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '4pt' }}>
          <strong style={{ fontSize: '9pt' }}>{t.printDashaHeading}</strong>
          {activeChain.length > 0 && (
            <span style={{ fontSize: '8pt', color: '#333' }}>
              {locale === 'ru' ? 'Сейчас: ' : 'Now: '}
              {activeChain.map((p) => formatGrahaName(p.lord, locale, terminology)).join(' → ')} (
              {activeChain[activeChain.length - 1]!.startDate} —{' '}
              {activeChain[activeChain.length - 1]!.endDate})
            </span>
          )}
        </div>
        <div className="print-dasha-grid">
          {chart.vimshottari.mahadashas.map((md) => (
            <div key={`${md.lord}-${md.rawStartJd}`}>
              <strong>{formatGrahaName(md.lord, locale, terminology)}:</strong> {md.startDate} —{' '}
              {md.endDate}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});
