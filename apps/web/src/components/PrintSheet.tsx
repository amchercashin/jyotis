import { memo, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from 'react';
import './printSheet.css';
import {
  ALL_GRAHAS,
  RASHIS,
  assessChartSensitivity,
  calculateCharaMahadashas,
  calculateJaiminiSummary,
  calculateShadbala,
  calculateYoginiMahadashas,
  expandVimshottariSubPeriods,
  findActiveCharaChain,
  findActiveVimshottariChainFromSummary,
  findActiveYoginiChain,
  formatDms,
  formatMinutesCompact,
  jdUtToLocalDateTime,
  type CalendarSystem,
  type DashaPeriod,
  type FullChartResult,
  type RashiIndex,
  type TzUncertaintyContext,
} from '@jyotish/core';
import { buildSimpleReading, makeCitation } from '@jyotish/rules/simple-reading';
import { formatSourceRef } from '@jyotish/knowledge/sources';
import {
  evaluateChartYogas,
  type DetectedYoga,
  type YogaCategory,
  type YogaLens,
} from '@jyotish/rules';
import {
  UI_TEXT,
  formatAyanamshaName,
  formatDignity,
  formatGrahaName,
  formatGrahaShort,
  formatOrdinalEn,
  formatRashiName,
  formatRetroTableBadge,
  formatVaraCounterpart,
  formatVaraName,
  type Locale,
} from '../i18n/terms.ts';
import { formatSlotRefCaption } from '../utils/chartHelpers.ts';
import {
  buildPrintBlocks,
  measurePrintBody,
  PRINT_HEIGHT,
  PRINT_WIDTH,
  PRINT_VIEWS,
  type PrintPage,
  type PrintBlock,
} from '../utils/printLayout.ts';
import { VedicChartSvg, getChartViewMeta, type ChartLayers } from './VedicChartSvg.tsx';

export interface PrintSheetProps {
  chart: FullChartResult;
  title: string;
  birthDate: string;
  birthTime: string;
  calendar?: CalendarSystem;
  offsetStr: string;
  placeStr: string;
  anonymize: boolean;
  locale: Locale;
  nowJdUt: number;
  sunriseStr: string;
  sunsetStr: string;
  notes?: string;
  tzUncertainty?: TzUncertaintyContext | undefined;
}

const NOOP_SELECT_GRAHA = () => {};

const CATEGORY_LABEL: Record<YogaCategory, { readonly ru: string; readonly en: string }> = {
  mahapurusha: { ru: 'Махапуруша', en: 'Mahapurusha' },
  raja: { ru: 'Раджа', en: 'Raja' },
  dhana: { ru: 'Дхана', en: 'Dhana' },
  chandra: { ru: 'Лунная ☾', en: 'Lunar ☾' },
  parivartana: { ru: 'Обмен ⇄', en: 'Exchange ⇄' },
  bhanga: { ru: 'Отмена', en: 'Bhanga' },
  sambandha: { ru: 'Связь', en: 'Link' },
  dosha: { ru: 'Вызов', en: 'Dosha' },
  varga_feature: { ru: 'D-9', en: 'D-9' },
};

const LENS_SHORT: Record<YogaLens, { readonly ru: string; readonly en: string }> = {
  D1: { ru: 'D-1', en: 'D-1' },
  CHANDRA: { ru: '☾', en: '☾' },
  D9: { ru: 'D-9', en: 'D-9' },
};

function formatDashaDurationYears(
  period: DashaPeriod,
  daysPerYear: number,
  locale: Locale,
): string {
  const years = Math.max(0, period.durationDays / (daysPerYear || 365.2425));
  const rounded = years >= 10 ? years.toFixed(0) : years.toFixed(1).replace(/\.0$/, '');
  return `${rounded}${locale === 'ru' ? 'г' : 'y'}`;
}

function formatCompactDeg(degInSign: number): string {
  const d = Math.floor(degInSign);
  const m = Math.floor((degInSign - d) * 60);
  return `${String(d).padStart(2, '0')}°${String(m).padStart(2, '0')}'`;
}

// A consultation uses the same profile regardless of the visible workspace.
const terminology = 'localized';
const retroStyle = 'parentheses';
const timeCorridorMin = 5;
const layers: ChartLayers = {
  degrees: true,
  statuses: true,
  upagrahas: false,
  chalitShift: true,
  moonHouses: false,
};

// One replaced element per sheet. WebKit can scale it for printer margins,
// but cannot paginate a flex item, table or footer inside the viewBox.
function Sheet({
  number,
  label,
  children,
}: {
  number: number;
  label: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`print-page ${number === 1 ? 'print-page-charts' : 'print-page-analytics'}`}
      data-print-page={number}
    >
      <svg
        className="print-viewport"
        viewBox={`0 0 ${PRINT_WIDTH} ${PRINT_HEIGHT}`}
        role="img"
        aria-label={label}
      >
        <title>{label}</title>
        <foreignObject width={PRINT_WIDTH} height={PRINT_HEIGHT}>
          <div className="print-paper">{children}</div>
        </foreignObject>
      </svg>
    </section>
  );
}

export const PrintSheet = memo(function PrintSheet({
  chart,
  title: name,
  birthDate,
  birthTime,
  calendar = 'auto',
  offsetStr,
  placeStr,
  anonymize,
  locale,
  nowJdUt,
  sunriseStr,
  sunsetStr,
  notes = '',
  tzUncertainty,
}: PrintSheetProps) {
  const t = UI_TEXT[locale];
  const title = anonymize ? t.nativeAnon : name.trim() || t.unnamed;
  const ru = locale === 'ru';

  const mahadashas = chart.vimshottari?.mahadashas ?? [];
  const activeChain = useMemo(
    () =>
      mahadashas.length > 0
        ? findActiveVimshottariChainFromSummary(chart.vimshottari, chart.jdUt, nowJdUt, 3)
        : [],
    [chart.vimshottari, chart.jdUt, nowJdUt, mahadashas.length],
  );

  const activeMahadasha = activeChain[0] ?? null;
  const activeAntardasha = activeChain[1] ?? null;

  const activeAntardashas = useMemo(
    () =>
      activeMahadasha
        ? expandVimshottariSubPeriods(
            activeMahadasha,
            chart.jdUt,
            chart.vimshottari.utcOffsetMinutes,
          )
        : [],
    [activeMahadasha, chart.jdUt, chart.vimshottari?.utcOffsetMinutes],
  );

  // v2.2 consultation result: Shadbala/Bhavabala, Jaimini (AK, Karakamsha,
  // AL/UL) and active Chara/Yogini chains at the same "now" as Vimshottari.
  // Keep chart-only calculations independent of the live minute clock.
  const baseStrength = useMemo(
    () => ({
      shadbala: calculateShadbala(chart),
      jaimini: calculateJaiminiSummary(chart),
      charaMahadashas: calculateCharaMahadashas(chart, 2),
      yoginiMahadashas: calculateYoginiMahadashas(chart, 3),
    }),
    [chart],
  );
  const strength = useMemo(
    () => ({
      shadbala: baseStrength.shadbala,
      jaimini: baseStrength.jaimini,
      charaChain: findActiveCharaChain(
        chart,
        baseStrength.charaMahadashas,
        nowJdUt,
        chart.utcOffsetMinutes,
      ),
      yoginiChain: findActiveYoginiChain(
        baseStrength.yoginiMahadashas,
        nowJdUt,
        chart.utcOffsetMinutes,
      ),
      asOfDate: jdUtToLocalDateTime(nowJdUt, chart.utcOffsetMinutes).date,
    }),
    [chart, baseStrength, nowJdUt],
  );

  const hasChalitData = !chart.chalit.hasDegenerateHouses && chart.chalit.houses.length === 12;
  const hasSensitivity = Boolean(chart.sensitivity?.d1Lagna);
  const sensitivityAssessment = useMemo(
    () =>
      hasSensitivity
        ? assessChartSensitivity(chart.sensitivity, timeCorridorMin, tzUncertainty)
        : null,
    [hasSensitivity, chart.sensitivity, tzUncertainty],
  );

  const yogaReport = useMemo(() => evaluateChartYogas(chart, terminology), [chart]);
  const reading = useMemo(
    () =>
      buildSimpleReading({
        chart,
        yogas: yogaReport,
        assessment: sensitivityAssessment,
        locale,
        terminology,
      }),
    [chart, yogaReport, sensitivityAssessment, locale],
  );

  const content = useMemo(
    () => ({
      blocks: buildPrintBlocks(yogaReport, hasChalitData, notes, anonymize),
      reading,
      strength,
    }),
    [yogaReport, hasChalitData, notes, anonymize, reading, strength],
  );
  const measureRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<{ content: typeof content; pages: PrintPage[] }>();
  const continuationPages = layout?.content === content ? layout.pages : null;
  useLayoutEffect(() => {
    const body = measureRef.current;
    if (body && !continuationPages) {
      setLayout({ content, pages: measurePrintBody(body, content.blocks) });
    }
  }, [content, continuationPages]);

  const totalPages = 1 + (continuationPages?.length ?? 1);

  const balYears = chart.vimshottari ? Math.floor(chart.vimshottari.balanceYears) : 0;
  const balMonths = chart.vimshottari
    ? Math.floor((chart.vimshottari.balanceYears - balYears) * 12)
    : 0;

  const lagnaLord = RASHIS[chart.lagna.signIndex]!.lord;
  const fn = chart.functionalNature;

  const calendarBadge = calendar === 'julian' ? (ru ? ' · юлиан.' : ' · Julian') : '';

  const legendItems = [
    ru ? '↑ экзальтация' : '↑ exaltation',
    ru ? '↓ падение' : '↓ debilitation',
    ru ? '▫ варготтама' : '▫ vargottama',
    ru ? '^ сожжение' : '^ combust',
    ru ? 'S стационарность' : 'S stationary',
    ru ? '* сдвиг Чалит' : '* Chalit shift',
    ru ? '(R) ретроградность' : '(R) retrograde',
    ru ? 'Gk / Md — Гулика и Манди' : 'Gk / Md — Gulika and Mandi',
  ];

  const pageLabel = (n: number) => `${ru ? 'Стр.' : 'Page'} ${n} / ${totalPages}`;

  const renderYogaCard = (yoga: DetectedYoga) => {
    const name = ru ? yoga.nameRu : yoga.nameEn;
    const explanation = ru ? yoga.explanationRu : yoga.explanationEn;
    const sourceText = yoga.sources
      .map((s) =>
        s.edition && !s.contextOnly ? makeCitation(s, locale).label : formatSourceRef(s, locale),
      )
      .join(' · ');
    return (
      <article key={yoga.id} className="print-yoga-card">
        <div className="print-yoga-head">
          <div className="print-yoga-name-wrap">
            <strong className="print-yoga-name">{name}</strong>
            <span className="print-yoga-lens">{LENS_SHORT[yoga.lens][locale]}</span>
          </div>
          <div className="print-yoga-tags">
            <span className="print-tag">{CATEGORY_LABEL[yoga.category][locale]}</span>
            {yoga.strength === 'modified' && (
              <span className="print-tag">{ru ? 'с огов.' : 'mod.'}</span>
            )}
            {yoga.strength === 'cancelled' && (
              <span className="print-tag">{ru ? 'отмен.' : 'canc.'}</span>
            )}
          </div>
        </div>
        <div className="print-yoga-detail">
          <div className="print-yoga-formula">{explanation}</div>
          {(yoga.modifiers.length > 0 || sourceText) && (
            <div className="print-yoga-foot">
              {yoga.modifiers.length > 0 && (
                <span>
                  {yoga.modifiers
                    .map(
                      (m) =>
                        `${m.impact === 'boost' ? '↑ ' : m.impact === 'cancel' ? '✓ ' : '↓ '}${ru ? m.labelRu : m.labelEn}`,
                    )
                    .join(' · ')}
                </span>
              )}
              {sourceText && <span className="print-yoga-src">{sourceText}</span>}
            </div>
          )}
        </div>
      </article>
    );
  };

  const renderBlock = (block: PrintBlock, key: string) => {
    switch (block.kind) {
      case 'overview': {
        const { triad, d1Unstable } = content.reading;
        const points = [
          { label: ru ? 'Лагна' : 'Lagna', point: triad.lagna },
          { label: formatGrahaName('Moon', locale, terminology), point: triad.moon },
          { label: formatGrahaName('Sun', locale, terminology), point: triad.sun },
        ];
        return (
          <section key={key} className="print-section print-overview">
            <div className="print-section-head">
              <strong className="print-section-title">
                {ru ? 'Карта простыми словами' : 'Chart in plain language'}
              </strong>
              <span className="print-section-meta">
                {d1Unstable
                  ? ru
                    ? 'Время рождения требует уточнения. Трактовки домов предварительны.'
                    : 'Check the birth time. House interpretations are tentative.'
                  : ru
                    ? 'Автоматическое пояснение'
                    : 'Automated reading'}
              </span>
            </div>
            <div className="print-triad">
              {points.map(({ label, point }) => (
                <div key={label}>
                  <strong>
                    {label} · {point.title}
                  </strong>
                  <div>{point.meaning}</div>
                  <small>{point.citations.map((c) => c.label).join(' · ')}</small>
                </div>
              ))}
            </div>
          </section>
        );
      }
      case 'dasha': {
        const yearRule =
          chart.vimshottari?.yearLength === 'solar_360_deg'
            ? ru
              ? '360° солн.'
              : '360° solar'
            : `${chart.vimshottari?.daysPerYear ?? 365.2425} ${ru ? 'дн.' : 'd'}`;

        const renderMahaTable = (items: readonly DashaPeriod[], heading: string) => (
          <div className="print-subbox">
            <div className="print-subbox-title">{heading}</div>
            <table className="print-mini-table">
              <thead>
                <tr>
                  <th>{ru ? 'Граха' : 'Lord'}</th>
                  <th>{ru ? 'Период' : 'Period'}</th>
                  <th style={{ textAlign: 'right' }}>{ru ? 'Срок' : 'Span'}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((md) => {
                  const isActive =
                    activeMahadasha !== null &&
                    md.lord === activeMahadasha.lord &&
                    md.rawStartJd === activeMahadasha.rawStartJd;
                  return (
                    <tr
                      key={`${md.lord}-${md.rawStartJd}`}
                      className={isActive ? 'is-active' : undefined}
                    >
                      <td>
                        {isActive ? '● ' : ''}
                        <strong>{formatGrahaName(md.lord, locale, terminology)}</strong>
                      </td>
                      <td>
                        {md.startDate} — {md.endDate}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        {formatDashaDurationYears(md, chart.vimshottari.daysPerYear, locale)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        );

        return (
          <section key={key} className="print-section print-dasha-section">
            <div className="print-section-head">
              <div className="print-section-title-group">
                <strong className="print-section-title">
                  {activeAntardashas.length > 0
                    ? ru
                      ? 'Вимшоттари-даша'
                      : 'Vimshottari Dasha'
                    : t.printDashaHeading}
                </strong>
                {chart.vimshottari?.birthLord && (
                  <span className="print-section-meta">
                    {ru ? 'Баланс:' : 'Balance:'}{' '}
                    {formatGrahaName(chart.vimshottari.birthLord, locale, terminology)} {balYears}
                    {ru ? 'г ' : 'y '}
                    {balMonths}
                    {ru ? 'м' : 'm'} · {yearRule}
                  </span>
                )}
              </div>
              {activeChain.length > 0 && (
                <span className="print-active-dasha">
                  <strong>{ru ? 'Сейчас:' : 'Now:'}</strong>{' '}
                  {activeChain.map((p) => formatGrahaName(p.lord, locale, terminology)).join(' → ')}{' '}
                  ({activeChain[activeChain.length - 1]!.startDate} —{' '}
                  {activeChain[activeChain.length - 1]!.endDate})
                </span>
              )}
            </div>

            {activeAntardashas.length > 0 && activeMahadasha ? (
              <div className="print-dasha-split">
                {renderMahaTable(
                  mahadashas,
                  ru ? 'Махадаши (120-летний цикл)' : 'Mahadashas (120-Year Cycle)',
                )}
                <div className="print-subbox">
                  <div className="print-subbox-title">
                    {ru ? 'Антардаши · Махадаша ' : 'Antardashas · '}
                    {formatGrahaName(activeMahadasha.lord, locale, terminology)}
                    {!ru ? ' MD' : ''}
                  </div>
                  <table className="print-mini-table">
                    <thead>
                      <tr>
                        <th>{ru ? 'Подпериод' : 'Sub-period'}</th>
                        <th>{ru ? 'Период' : 'Period'}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeAntardashas.map((ad) => {
                        const isActive =
                          activeAntardasha !== null &&
                          ad.lord === activeAntardasha.lord &&
                          ad.rawStartJd === activeAntardasha.rawStartJd;
                        return (
                          <tr
                            key={`${ad.lord}-${ad.rawStartJd}`}
                            className={isActive ? 'is-active' : undefined}
                          >
                            <td>
                              {isActive ? '● ' : ''}
                              <strong>
                                {formatGrahaName(activeMahadasha.lord, locale, terminology)} /{' '}
                                {formatGrahaName(ad.lord, locale, terminology)}
                              </strong>
                            </td>
                            <td>
                              {ad.startDate} — {ad.endDate}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="print-dasha-split">
                {renderMahaTable(
                  mahadashas.slice(0, 5),
                  ru ? 'Махадаши (1–5)' : 'Mahadashas (1–5)',
                )}
                {renderMahaTable(mahadashas.slice(5), ru ? 'Махадаши (6–10)' : 'Mahadashas (6–10)')}
              </div>
            )}
          </section>
        );
      }

      case 'structure': {
        const shiftedSummary = chart.chalit.hasDegenerateHouses
          ? ru
            ? 'вырождены (высокая широта)'
            : 'degenerate (high latitude)'
          : chart.chalit.shiftedGrahas.length > 0
            ? chart.chalit.shiftedGrahas
                .map(
                  (b) =>
                    `${formatGrahaName(b, locale, terminology)} ${chart.grahas[b].wholeSignHouse}→${chart.chalit.grahaChalitHouse[b]}`,
                )
                .join(', ')
            : ru
              ? 'все грахи совпадают с D-1'
              : 'all grahas match D-1';

        const formatNearest = (mins: number | null, fallbackMax: number) =>
          mins === null
            ? `>${formatMinutesCompact(fallbackMax, locale)}`
            : `±${formatMinutesCompact(mins, locale)}`;

        return (
          <section key={key} className="print-section print-struct-strip">
            <div className="print-subbox">
              <div className="print-subbox-title">
                {ru ? 'Функциональная природа (от Лагны)' : 'Functional Nature (from Lagna)'}
              </div>
              <div className="print-kv-list">
                <div>
                  <span className="print-k">{ru ? 'Лагнеш:' : 'Lagnesha:'}</span>{' '}
                  {formatGrahaName(lagnaLord, locale, terminology)} ·{' '}
                  <span className="print-k">{t.badgeYogakaraka}:</span>{' '}
                  {fn.yogakarakas.length > 0
                    ? fn.yogakarakas.map((g) => formatGrahaName(g, locale, terminology)).join(', ')
                    : '—'}
                </div>
                <div>
                  <span className="print-k">
                    {t.badgeBadhakesha} ({fn.badhakaHouse}
                    {ru ? 'д' : 'H'}):
                  </span>{' '}
                  {formatGrahaName(fn.badhakesha, locale, terminology)} ·{' '}
                  <span className="print-k">{ru ? 'Мараки:' : 'Marakas:'}</span>{' '}
                  {fn.marakas.map((g) => formatGrahaName(g, locale, terminology)).join(', ')}
                </div>
                <div>
                  <span className="print-k">{ru ? 'Сдвиги Чалит:' : 'Chalit shifts:'}</span>{' '}
                  {shiftedSummary}
                </div>
              </div>
            </div>

            <div className="print-subbox">
              <div className="print-subbox-title">
                <span>
                  {ru
                    ? `Устойчивость (±${timeCorridorMin} мин)`
                    : `Stability (±${timeCorridorMin} min)`}
                </span>
                {sensitivityAssessment && (
                  <span className="print-sens-badge">
                    {sensitivityAssessment.riskLevel === 'low'
                      ? '✓ '
                      : sensitivityAssessment.riskLevel === 'medium'
                        ? '~ '
                        : '! '}
                    {ru ? sensitivityAssessment.badgeRu : sensitivityAssessment.badgeEn}
                  </span>
                )}
              </div>
              {sensitivityAssessment ? (
                <div className="print-kv-list">
                  <div>
                    <span className="print-k">D-1:</span>{' '}
                    {formatNearest(
                      chart.sensitivity.d1Lagna.nearestMinutes,
                      chart.sensitivity.d1Lagna.maxSearchMin,
                    )}{' '}
                    · <span className="print-k">D-9:</span>{' '}
                    {formatNearest(
                      chart.sensitivity.d9Lagna.nearestMinutes,
                      chart.sensitivity.d9Lagna.maxSearchMin,
                    )}{' '}
                    · <span className="print-k">D-10:</span>{' '}
                    {formatNearest(
                      chart.sensitivity.d10Lagna.nearestMinutes,
                      chart.sensitivity.d10Lagna.maxSearchMin,
                    )}
                  </div>
                  <div>
                    <span className="print-k">{ru ? 'Сдвиг Даши:' : 'Dasha drift:'}</span> ±
                    {sensitivityAssessment.dashaDriftDays.toFixed(1)} {ru ? 'дн.' : 'd'}
                    {sensitivityAssessment.tzImpact && (
                      <>
                        {' '}
                        · <span className="print-k">{ru ? 'Пояс:' : 'TZ:'}</span>{' '}
                        {ru
                          ? sensitivityAssessment.tzImpact.labelRu
                          : sensitivityAssessment.tzImpact.labelEn}
                      </>
                    )}
                  </div>
                  <div className="print-muted-line">
                    {ru ? sensitivityAssessment.summaryRu : sensitivityAssessment.summaryEn}
                  </div>
                </div>
              ) : (
                <div className="print-muted-line">—</div>
              )}
            </div>
          </section>
        );
      }

      case 'strength': {
        const { shadbala, jaimini, charaChain, yoginiChain, asOfDate } = strength;
        const bhavasByRank = [...shadbala.bhavas].sort((a, b) => a.rank - b.rank);
        const topBhavas = bhavasByRank.slice(0, 3);
        const weakestBhava = bhavasByRank[bhavasByRank.length - 1]!;
        const ak = jaimini.atmakaraka;
        const amk = jaimini.amatyakaraka;
        const dk = jaimini.darakaraka;
        const arudhaStar = (applied: boolean) => (applied ? '*' : '');
        const charaText =
          charaChain.length > 0
            ? charaChain
                .map((p) => {
                  const level =
                    p.level === 1
                      ? ru
                        ? 'Махадаша'
                        : 'Mahadasha'
                      : ru
                        ? 'Антардаша'
                        : 'Antardasha';
                  return `${level} ${formatRashiName(p.signIndex, locale, terminology)} (${p.startDate} — ${p.endDate})`;
                })
                .join(' → ')
            : ru
              ? 'активная цепочка не определена (вне двух 12-знаковых циклов)'
              : 'no active chain (outside two 12-sign cycles)';
        const yoginiLevel = ru
          ? ['Махадаша', 'Антардаша', 'Пратьянтардаша']
          : ['Mahadasha', 'Antardasha', 'Pratyantardasha'];
        const strictArudha = chart.config.arudhaException === 'no_exception';
        const yoginiLeaf = yoginiChain[yoginiChain.length - 1];
        const yoginiText =
          yoginiChain.length > 0
            ? `${yoginiChain
                .map((p) => `${yoginiLevel[p.level - 1]} ${ru ? p.yogini.ru : p.yogini.en}`)
                .join(
                  ' → ',
                )}${yoginiLeaf ? ` (${yoginiLeaf.startDate} — ${yoginiLeaf.endDate})` : ''}`
            : ru
              ? 'активная цепочка не определена (вне трёх 36-летних циклов)'
              : 'no active chain (outside three 36-year cycles)';

        return (
          <section key={key} className="print-section print-strength-section">
            <div className="print-section-head">
              <strong className="print-section-title">
                {ru ? 'Шадбала · Бхавабала · Джаймини' : 'Shadbala · Bhavabala · Jaimini'}
              </strong>
              <span className="print-section-meta">
                {ru
                  ? 'БПХШ 27 с допущениями · без независимого JHora-эталона · не «паритет» · норма — для грах'
                  : 'BPHS 27 conventions · no independent JHora reference · not parity · norm for grahas only'}
              </span>
            </div>
            <div className="print-subbox print-strength-box">
              <div className="print-strength-grahas">
                {shadbala.orderedGrahas.map((g) => (
                  <div key={g.body} className="print-strength-graha">
                    <span className="print-strength-rank">#{g.rank}</span>{' '}
                    <strong>{formatGrahaName(g.body, locale, terminology)}</strong> —{' '}
                    {g.totalRupas.toFixed(2)} {ru ? 'рупы' : 'rupas'} ({g.totalVirupas.toFixed(1)}{' '}
                    {ru ? 'вирупы' : 'virupas'}) · {ru ? 'норма' : 'norm'}{' '}
                    {g.requiredRupas.toFixed(1)} / {g.requiredVirupas} ·{' '}
                    <strong>{Math.round(g.strengthRatio * 100)}%</strong>
                  </div>
                ))}
              </div>
              <div className="print-strength-line">
                <span className="print-k">
                  {ru ? 'Бхавабала (рупы / вирупы):' : 'Bhavabala (rupas / virupas):'}
                </span>{' '}
                {topBhavas
                  .map(
                    (b) =>
                      `#${b.rank} ${ru ? `${b.house}-й` : formatOrdinalEn(b.house)} — ${b.totalRupas.toFixed(2)} / ${b.totalVirupas.toFixed(1)}`,
                  )
                  .join(' · ')}
                {' · '}#{weakestBhava.rank}{' '}
                {ru ? `${weakestBhava.house}-й` : formatOrdinalEn(weakestBhava.house)} —{' '}
                {weakestBhava.totalRupas.toFixed(2)} / {weakestBhava.totalVirupas.toFixed(1)}{' '}
                {ru ? '(слабейший)' : '(weakest)'}
              </div>
              <div className="print-strength-line">
                <span className="print-k">{ru ? 'Джаймини:' : 'Jaimini:'}</span> AK{' '}
                {ak ? formatGrahaName(ak, locale, terminology) : '—'} · AmK{' '}
                {amk ? formatGrahaName(amk, locale, terminology) : '—'} · DK{' '}
                {dk ? formatGrahaName(dk, locale, terminology) : '—'} ·{' '}
                {ru ? 'Каракамша' : 'Karakamsha'}{' '}
                {jaimini.karakamshaSign !== null && jaimini.karakamshaHouseInD1 !== null
                  ? `${formatRashiName(jaimini.karakamshaSign, locale, terminology)} (D-9, ${
                      ru
                        ? `${jaimini.karakamshaHouseInD1}-й дом D-1`
                        : `${formatOrdinalEn(jaimini.karakamshaHouseInD1)} house D-1`
                    })`
                  : '—'}{' '}
                · AL {formatRashiName(jaimini.arudhaLagna.signIndex, locale, terminology)}
                {arudhaStar(jaimini.arudhaLagna.exceptionApplied)} · UL{' '}
                {formatRashiName(jaimini.upapadaLagna.signIndex, locale, terminology)}
                {arudhaStar(jaimini.upapadaLagna.exceptionApplied)}
              </div>
              <div className="print-strength-line">
                <span className="print-k">
                  {ru
                    ? `Чара-даша (К.Н. Рао, на ${asOfDate}):`
                    : `Chara Dasha (K.N. Rao, as of ${asOfDate}):`}
                </span>{' '}
                {charaText}
              </div>
              <div className="print-strength-line">
                <span className="print-k">
                  {ru ? `Йогини-даша (на ${asOfDate}):` : `Yogini Dasha (as of ${asOfDate}):`}
                </span>{' '}
                {yoginiText}
              </div>
            </div>
            <div className="print-strength-note">
              {ru
                ? `Натонната по видимому времени от местной полуночи и солнечного полудня. Дриг и Бхава-дришти для неблагоприятного Меркурия −0.25d + 0.75d. Аяна приближённо по sin δ. Чара-АД от 9-го знака от МД (К.Н. Рао). ${strictArudha ? 'Арудхи без искл. 1/7.' : '* — искл. 1/7→10/4.'}`
                : `Natonnata from local apparent midnight and solar noon. Drig and Bhava Drishti for malefic Mercury −0.25d + 0.75d. Ayana approximated via sin δ. Chara AD from the 9th sign from MD (K.N. Rao). ${strictArudha ? 'Arudhas without 1/7 exception.' : '* = 1/7→10/4 exception.'}`}
            </div>
          </section>
        );
      }

      case 'chalitCusps': {
        const renderCuspsHalf = (houses: typeof chart.chalit.houses) => (
          <table className="print-mini-table">
            <thead>
              <tr>
                <th>{ru ? 'Дом' : 'House'}</th>
                <th>{ru ? 'Сандхи (нач.)' : 'Sandhi (start)'}</th>
                <th>{ru ? 'Мадхья (центр)' : 'Madhya (mid)'}</th>
                <th style={{ textAlign: 'right' }}>{ru ? 'Шир.' : 'Span'}</th>
              </tr>
            </thead>
            <tbody>
              {houses.map((h) => {
                const sStart = (Math.floor(h.sandhiStart / 30) % 12) as RashiIndex;
                return (
                  <tr key={h.house}>
                    <td>
                      <strong>{h.house}</strong>
                    </td>
                    <td>
                      {formatRashiName(sStart, locale, terminology)}{' '}
                      {formatCompactDeg(h.sandhiStart % 30)}
                    </td>
                    <td>
                      {formatRashiName(h.madhyaSign, locale, terminology)}{' '}
                      {formatCompactDeg(h.bhavaMadhya % 30)}
                    </td>
                    <td style={{ textAlign: 'right' }}>{h.spanDeg.toFixed(1)}°</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        );

        return (
          <section key={key} className="print-section print-chalit-block">
            <div className="print-section-head">
              <strong className="print-section-title">
                {ru ? 'Куспиды Бхава-чалит (Шрипати)' : 'Sripati Bhava Chalit Cusps'}
              </strong>
              <span className="print-section-meta">
                {ru
                  ? 'Границы домов для проверки сдвигов (*)'
                  : 'House boundaries verifying Chalit shifts (*)'}
              </span>
            </div>
            <div className="print-dasha-split">
              <div className="print-subbox">{renderCuspsHalf(chart.chalit.houses.slice(0, 6))}</div>
              <div className="print-subbox">
                {renderCuspsHalf(chart.chalit.houses.slice(6, 12))}
              </div>
            </div>
          </section>
        );
      }

      case 'yogas': {
        const headingText = block.continued
          ? ru
            ? `Классические йоги (продолжение)`
            : `Classical Yogas (cont.)`
          : ru
            ? `Классические йоги (${block.totalMajorCount})`
            : `Classical Yogas (${block.totalMajorCount})`;

        return (
          <section key={key} className="print-section print-yogas-section">
            <div className="print-section-head">
              <strong className="print-section-title">✦ {headingText}</strong>
              {!block.continued && block.rows.length > 0 && (
                <span className="print-section-meta">
                  {ru ? 'D-1 · Чандра (☾) · Навамша D-9' : 'D-1 · Chandra (☾) · Navamsha D-9'}
                </span>
              )}
            </div>
            {!block.rows.length ? (
              <div className="print-muted-box">
                {ru
                  ? 'Классические йоги из базового корпуса не обнаружены.'
                  : 'No classical yogas from the core corpus were detected.'}
              </div>
            ) : (
              <div
                className={`print-yogas-rows print-yogas-${block.format}${block.totalMajorCount >= 18 ? ' is-dense' : ''}`}
              >
                {block.rows.map((row, rowIdx) => (
                  <div
                    key={`${row[0]!.id}-${rowIdx}`}
                    className={`print-yoga-row ${row.length === 1 ? 'is-single' : ''}`}
                  >
                    {row.map(renderYogaCard)}
                  </div>
                ))}
              </div>
            )}
          </section>
        );
      }

      case 'sambandha': {
        return (
          <section key={key} className="print-section print-sambandha-box">
            <div className="print-subbox-title">
              {ru
                ? `Связи планет · Самбандха (${block.items.length})`
                : `Planetary Links · Sambandha (${block.items.length})`}
            </div>
            <div className="print-sambandha-list">
              {block.items.map((item) => {
                const name = ru ? item.nameRu : item.nameEn;
                const houses =
                  item.houses.length > 0
                    ? ` (${item.houses.map((h) => (ru ? `${h}д` : `H${h}`)).join('/')})`
                    : '';
                return (
                  <span key={item.id} className="print-sambandha-item">
                    {name}
                    {houses}
                  </span>
                );
              })}
            </div>
          </section>
        );
      }

      case 'notes': {
        return (
          <section key={key} className="print-section print-notes-section">
            <div className="print-section-head">
              <strong className="print-section-title">
                {block.continued
                  ? ru
                    ? 'Заметки консультации (продолжение)'
                    : 'Consultation Notes (cont.)'
                  : ru
                    ? 'Заметки консультации'
                    : 'Consultation Notes'}
              </strong>
            </div>
            <div className="print-notes-box">
              {block.paragraphs.map((para, pIdx) => (
                <p key={pIdx} className="print-notes-para">
                  {para}
                </p>
              ))}
            </div>
          </section>
        );
      }
    }
  };

  const runningHeader = (
    <header className="print-running-header">
      <strong className="print-running-left">{title}</strong>
      <span>
        {birthDate} {birthTime.slice(0, 5)} ({offsetStr}){calendarBadge}
      </span>
      <strong className="print-running-right">
        {t.lagna} · {formatRashiName(chart.lagna.signIndex, locale, terminology)}{' '}
        {formatDms(chart.lagna.degreeInSign)}
      </strong>
    </header>
  );
  const footer = (n: number) => (
    <footer className="print-footer">
      <span>
        {t.appTitle} · {ru ? 'Карта на ' : 'Chart as of '}
        {content.strength.asOfDate}
      </span>
      <span className="print-page-num">{pageLabel(n)}</span>
    </footer>
  );

  // One synchronous layout pass at the actual page width, independent of
  // window size. The temporary, inert copy never reaches the print dialog.
  if (!continuationPages) {
    return (
      <div className="print-measure print-sheet" aria-hidden="true" inert>
        <div className="print-paper" style={{ width: PRINT_WIDTH, height: PRINT_HEIGHT }}>
          {runningHeader}
          <div className="print-page-body" ref={measureRef}>
            {content.blocks.map((block) => renderBlock(block, block.kind))}
          </div>
          {footer(2)}
        </div>
      </div>
    );
  }

  return (
    <div className="print-only print-sheet" data-print-ready="">
      {/* Sheet 1 always contains the same four charts and graha table. */}
      <Sheet number={1} label={pageLabel(1)}>
        {/* Header */}
        <header className="print-header">
          <div className="print-header-left">
            <div className="print-title">{title}</div>
            <div className="print-meta-line">
              {t.ayanamsha}: {formatAyanamshaName(chart.config.ayanamsha, locale)} (
              {formatDms(chart.ayanamshaDeg)}) ·{' '}
              {chart.config.nodeType === 'true' ? t.nodesTrue : t.nodesMean} · {t.lagna}:{' '}
              <strong>
                {formatRashiName(chart.lagna.signIndex, locale, terminology)}{' '}
                {formatDms(chart.lagna.degreeInSign)}
              </strong>{' '}
              ({chart.lagna.nakshatra[locale]}, {chart.lagna.pada})
              {chart.ephemerisSource === 'moshier' && <span> · Moshier</span>}
            </div>
          </div>
          <div className="print-header-right">
            <div className="print-birth-line">
              {birthDate} {birthTime} ({offsetStr}){calendarBadge}
            </div>
            {!anonymize && placeStr && <div className="print-place-line">{placeStr}</div>}
          </div>
        </header>

        {/* All 4 Charts in 2×2 Grid */}
        <div className="print-charts-grid">
          {PRINT_VIEWS.map((viewId) => {
            const meta = getChartViewMeta(viewId, locale);
            return (
              <div key={viewId} className="print-chart-box">
                <div className="print-chart-caption">
                  <strong className="print-chart-caption-title">
                    {meta.id.replace(/^D(\d)/, 'D-$1')} · {ru ? meta.ru : meta.en}
                  </strong>
                  <span className="print-chart-caption-ref">
                    {formatSlotRefCaption(chart, viewId, locale, terminology)}
                  </span>
                </div>
                <div className="print-svg-frame">
                  <VedicChartSvg
                    chart={chart}
                    varga={viewId}
                    style="north"
                    retroStyle={retroStyle}
                    layers={layers}
                    locale={locale}
                    terminology={terminology}
                    selectedGraha={null}
                    onSelectGraha={NOOP_SELECT_GRAHA}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Compact Panchanga Strip */}
        <div className="print-panchanga">
          <div className="print-panchanga-grid">
            <div>
              <span className="print-k">{t.tithi}:</span> {chart.panchanga.tithi[locale]} (
              {(chart.panchanga.tithi.remainingFraction * 100).toFixed(0)}%)
            </div>
            <div>
              <span className="print-k">{t.vara}:</span>{' '}
              {formatVaraName(chart.panchanga.vara, locale, terminology)} (
              {formatVaraCounterpart(chart.panchanga.vara, locale, terminology)})
              {chart.panchanga.vara.isBeforeSunrise && (
                <span> · {ru ? 'до восх.' : 'pre-sun'}</span>
              )}
            </div>
            <div>
              <span className="print-k">{t.nakshatra}:</span>{' '}
              {chart.panchanga.nakshatra.info[locale]} ({chart.panchanga.nakshatra.pada}) ·{' '}
              {formatGrahaName(chart.panchanga.nakshatra.info.lord, locale, terminology)}
            </div>
            <div>
              <span className="print-k">
                {t.yoga} / {t.karana}:
              </span>{' '}
              {chart.panchanga.yoga[locale]} / {chart.panchanga.karana[locale]}
            </div>
            <div>
              <span className="print-k">{t.sunrise}:</span> {sunriseStr} / {sunsetStr} ·{' '}
              {chart.panchanga.isDayBirth ? (ru ? 'День' : 'Day') : ru ? 'Ночь' : 'Night'}
            </div>
            <div>
              {chart.panchanga.gulika ? (
                <>
                  <span className="print-k">Gk / Md:</span>{' '}
                  {formatRashiName(chart.panchanga.gulika.signIndex, locale, terminology)}{' '}
                  {formatCompactDeg(chart.panchanga.gulika.degreeInSign)}
                  {chart.panchanga.mandi
                    ? ` · ${formatRashiName(chart.panchanga.mandi.signIndex, locale, terminology)} ${formatCompactDeg(chart.panchanga.mandi.degreeInSign)}`
                    : ''}
                </>
              ) : (
                <>
                  <span className="print-k">{ru ? 'Баланс даши:' : 'Dasha bal.:'}</span>{' '}
                  {chart.vimshottari?.birthLord
                    ? `${formatGrahaName(chart.vimshottari.birthLord, locale, terminology)} ${balYears}${ru ? 'г' : 'y'} ${balMonths}${ru ? 'м' : 'm'}`
                    : '—'}
                </>
              )}
            </div>
          </div>

          {chart.planetaryWars.length > 0 && (
            <div className="print-war-line">
              <span className="print-k">{ru ? 'Граха-юддха:' : 'Graha Yuddha:'}</span>{' '}
              {chart.planetaryWars
                .map(
                  (w) =>
                    `${formatGrahaName(w.winner, locale, terminology)} ${t.beats} ${formatGrahaName(w.loser, locale, terminology)} (Δ${w.separationDeg.toFixed(2)}°)`,
                )
                .join(' · ')}
            </div>
          )}
        </div>

        {/* Grahas Table */}
        <table className="print-table">
          <thead>
            <tr>
              <th>{ru ? 'Граха' : 'Graha'}</th>
              <th>D-1</th>
              <th>{ru ? 'Градусы' : 'Deg'}</th>
              <th>{ru ? 'Дом' : 'House'}</th>
              <th>{ru ? 'Чалит' : 'Chalit'}</th>
              <th>D-9</th>
              <th>D-10</th>
              <th>{t.nakshatra}</th>
              <th>{ru ? 'Статус' : 'Status'}</th>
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
                g.isGandanta ? t.badgeGandanta : '',
              ]
                .filter(Boolean)
                .join(' ');
              return (
                <tr key={body}>
                  <td>
                    <span className="print-code">{formatGrahaShort(body)}</span>{' '}
                    <strong>{formatGrahaName(body, locale, terminology)}</strong>
                  </td>
                  <td>{formatRashiName(g.signIndex, locale, terminology)}</td>
                  <td>{formatDms(g.degreeInSign)}</td>
                  <td>{g.wholeSignHouse}</td>
                  <td>
                    {chalitH}
                    {shifted ? '*' : ''}
                  </td>
                  <td>
                    {formatRashiName(chart.vargas.D9.grahas[body].signIndex, locale, terminology)}
                  </td>
                  <td>
                    {formatRashiName(chart.vargas.D10.grahas[body].signIndex, locale, terminology)}
                  </td>
                  <td>
                    {g.nakshatra[locale]} ({g.pada})
                  </td>
                  <td className="print-status-cell">{statuses || '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className="print-legend-line">{legendItems.join(' · ')}</div>
        {footer(1)}
      </Sheet>

      {continuationPages.map((page, index) => {
        const number = index + 2;
        const lineCount = Math.floor((page.freeHeight - 28) / 26);
        return (
          <Sheet key={number} number={number} label={pageLabel(number)}>
            {runningHeader}
            <div className="print-page-body">
              {page.blocks.map((block) => renderBlock(block, block.kind))}
              {lineCount >= 1 && (
                <section className="print-blank-notes">
                  <strong className="print-section-title">
                    {ru ? 'Для записей' : 'Working notes'}
                  </strong>
                  <div className="print-ruled-lines" aria-hidden="true">
                    {Array.from({ length: lineCount }, (_, idx) => (
                      <div key={idx} />
                    ))}
                  </div>
                </section>
              )}
            </div>
            {footer(number)}
          </Sheet>
        );
      })}
    </div>
  );
});
