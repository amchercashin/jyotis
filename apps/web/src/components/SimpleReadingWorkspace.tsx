import {
  ALL_GRAHAS,
  analyzeTransitInsights,
  assessChartSensitivity,
  type CelestialBody,
  calculateShadbala,
  type FullChartResult,
  findActiveVimshottariChainFromSummary,
  formatDms,
  RASHIS,
  type RashiIndex,
  type TransitResult,
} from '@jyotish/core';
import { ArrowRight, Database, PenLine, Plus, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { HOUSE_TOPICS } from '../data/houseTopics.ts';
import {
  formatDignity,
  formatGrahaName,
  formatOrdinalEn,
  formatRashiName,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { formatOffsetStr } from '../utils/chartHelpers.ts';
import { ChartLegendPopover } from './ChartLegendPopover.tsx';
import { Term } from './Term.tsx';
import { type ChartLayers, type ChartStyle, VedicChartSvg } from './VedicChartSvg.tsx';
import './simpleMode.css';

export interface SimpleReadingWorkspaceProps {
  chart: FullChartResult;
  displayChartTitle: string;
  birthDate: string;
  birthTime: string;
  utcOffsetMinutes: number;
  displayPlace: string;
  corridorMinutes: number;
  nowJdUt: number;
  locale: Locale;
  terminology: TerminologyStyle;
  chartStyle: ChartStyle;
  retroStyle: RetrogradeStyle;
  selectedGraha: CelestialBody | null;
  onSelectGraha: (body: CelestialBody | null) => void;
  isDemoChart?: boolean;
  transitSky?: TransitResult | null;
  todayDateLabel?: string | undefined;
  todayPlaceLabel?: string | undefined;
  showChartHighlightHint?: boolean;
  onDismissChartHighlightHint?: () => void;
  onCreateNewChart?: () => void;
  onOpenInput: () => void;
  onOpenDb: () => void;
  onOpenAi: () => void;
  onSwitchToAstrologer: (opts?: { openHouse?: number }) => void;
}

const SIMPLE_LAYERS: ChartLayers = {
  degrees: false,
  statuses: true,
  upagrahas: false,
  chalitShift: false,
  moonHouses: false,
  yogaMarkers: false,
};

export function SimpleReadingWorkspace({
  chart,
  displayChartTitle,
  birthDate,
  birthTime,
  utcOffsetMinutes,
  displayPlace,
  corridorMinutes,
  nowJdUt,
  locale,
  terminology,
  chartStyle,
  retroStyle,
  selectedGraha,
  onSelectGraha,
  isDemoChart = false,
  transitSky = null,
  todayDateLabel,
  todayPlaceLabel,
  showChartHighlightHint = false,
  onDismissChartHighlightHint,
  onCreateNewChart,
  onOpenInput,
  onOpenDb,
  onOpenAi,
  onSwitchToAstrologer,
}: SimpleReadingWorkspaceProps) {
  const ru = locale === 'ru';
  const [selectedHouse, setSelectedHouse] = useState<number>(1);
  const [houseHighlighted, setHouseHighlighted] = useState(false);
  const name = (b: CelestialBody) => formatGrahaName(b, locale, terminology);
  const sign = (idx: RashiIndex) => formatRashiName(idx, locale, terminology);
  const lagnesh = RASHIS[chart.lagna.signIndex]!.lord;
  const lagneshHouse = chart.grahas[lagnesh].wholeSignHouse;
  const moon = chart.grahas.Moon;
  const sun = chart.grahas.Sun;

  const assessment = chart.sensitivity?.d1Lagna
    ? assessChartSensitivity(chart.sensitivity, corridorMinutes)
    : null;
  const activeChain = chart.vimshottari?.mahadashas
    ? findActiveVimshottariChainFromSummary(chart.vimshottari, chart.jdUt, nowJdUt, 2)
    : [];
  const mahadasha = activeChain[0];
  const antardasha = activeChain[1];
  const firstMahadasha = chart.vimshottari?.mahadashas?.[0];
  const lastMahadasha = chart.vimshottari?.mahadashas?.[chart.vimshottari.mahadashas.length - 1];
  const historicalVimshottariEnded = Boolean(
    !mahadasha && firstMahadasha && lastMahadasha && nowJdUt >= lastMahadasha.endJd,
  );

  const shadbala = useMemo(() => {
    try {
      return chart.vargas?.D1 ? calculateShadbala(chart) : null;
    } catch {
      return null;
    }
  }, [chart]);
  const strongestGraha = shadbala?.orderedGrahas[0] ?? null;
  const strongestHouse = useMemo(
    () => (shadbala ? (shadbala.bhavas.find((b) => b.rank === 1) ?? null) : null),
    [shadbala],
  );
  const todayInsights = useMemo(
    () => (transitSky ? analyzeTransitInsights(chart, transitSky) : null),
    [chart, transitSky],
  );

  const highlights = ALL_GRAHAS.flatMap((body) => {
    const g = chart.grahas[body];
    const tags: { label: string; tone: 'good' | 'warn' | 'neutral' }[] = [];
    if (g.dignity === 'exalted') {
      tags.push({ label: ru ? 'сильное положение' : 'exalted', tone: 'good' });
    } else if (g.dignity === 'moolatrikona') {
      tags.push({ label: ru ? 'мулатрикона (сильна)' : 'moolatrikona', tone: 'good' });
    } else if (g.dignity === 'own') {
      tags.push({ label: ru ? 'в своём знаке' : 'own sign', tone: 'good' });
    } else if (g.dignity === 'debilitated') {
      tags.push({ label: ru ? 'ослаблена' : 'debilitated', tone: 'warn' });
    }
    if (g.isVargottama) {
      tags.push({ label: ru ? 'варготтама (устойчива)' : 'vargottama', tone: 'good' });
    }
    if (g.isCombust) {
      tags.push({ label: ru ? 'рядом с Солнцем' : 'combust', tone: 'warn' });
    }
    if (g.isRetrograde && body !== 'Rahu' && body !== 'Ketu') {
      tags.push({ label: ru ? 'ретроградная' : 'retrograde', tone: 'neutral' });
    }
    return tags.length > 0 ? [{ body, tags }] : [];
  });

  const houseSign = ((chart.lagna.signIndex + selectedHouse - 1) % 12) as RashiIndex;
  const houseRuler = RASHIS[houseSign]!.lord;
  const houseOccupants = ALL_GRAHAS.filter((b) => chart.grahas[b].signIndex === houseSign);
  const houseRulerPlace = chart.grahas[houseRuler].wholeSignHouse;

  const selectedInfo = selectedGraha ? chart.grahas[selectedGraha] : null;
  const selectedRuled =
    selectedGraha && selectedGraha !== 'Rahu' && selectedGraha !== 'Ketu'
      ? chart.functionalNature.ruledHouses[selectedGraha]
      : [];

  // A selected planet moves the house focus to where it sits; an explicit
  // house choice highlights the house itself and its ruler separately.
  const selectGraha = (body: CelestialBody | null) => {
    if (body) {
      setSelectedHouse(chart.grahas[body].wholeSignHouse);
      setHouseHighlighted(true);
    } else {
      setHouseHighlighted(false);
    }
    onSelectGraha(body);
  };
  const chooseHouse = (num: number) => {
    setSelectedHouse(num);
    setHouseHighlighted(true);
    const chosenSign = ((chart.lagna.signIndex + num - 1) % 12) as RashiIndex;
    onSelectGraha(RASHIS[chosenSign]!.lord);
  };
  const highlightedHouse = houseHighlighted ? selectedHouse : null;

  return (
    <div className="simple-workspace" data-testid="simple-reading-workspace">
      <div className="simple-chart-col">
        <div className="panel simple-header-card">
          <div className="simple-who">
            <strong>
              {displayChartTitle}
              {isDemoChart && (
                <span
                  className="badge"
                  style={{ marginLeft: 6, fontSize: 10.5, verticalAlign: 'middle' }}
                >
                  {ru ? 'пример' : 'demo'}
                </span>
              )}
            </strong>
            <span className="tabular">
              {birthDate} {birthTime} · {formatOffsetStr(utcOffsetMinutes)}
              {displayPlace ? ` · ${displayPlace}` : ''}
            </span>
          </div>
          <div className="simple-actions">
            {onCreateNewChart && (
              <button type="button" className="btn btn-primary" onClick={onCreateNewChart}>
                <Plus size={14} /> {ru ? 'Построить свою карту' : 'Build your chart'}
              </button>
            )}
            <button type="button" className="btn" onClick={onOpenInput}>
              <PenLine size={14} /> {ru ? 'Данные' : 'Birth data'}
            </button>
            <button type="button" className="btn" onClick={onOpenDb}>
              <Database size={14} /> {ru ? 'База' : 'Charts'}
            </button>
            <button type="button" className="btn" onClick={() => onSwitchToAstrologer()}>
              {ru ? 'Режим астролога' : 'Astrologer mode'} <ArrowRight size={13} />
            </button>
          </div>
        </div>

        <div className="panel charts-panel">
          <div className="chart-card-head" style={{ marginBottom: 6 }}>
            <div className="chart-card-head-left">
              <strong style={{ fontSize: 13.5 }}>
                <Term id="chart.D1">{ru ? 'Основная карта · D-1' : 'Birth chart · D-1'}</Term>
              </strong>
              <ChartLegendPopover
                locale={locale}
                ketuAspects={chart.config.ketuAspects !== false}
                retroStyle={retroStyle}
                align="left"
                triggerClassName="chart-legend-btn"
              />
            </div>
            <span className="tabular chart-slot-ref">
              {sign(chart.lagna.signIndex)} {formatDms(chart.lagna.degreeInSign)}
            </span>
          </div>
          <div className="chart-svg-wrap">
            <VedicChartSvg
              chart={chart}
              varga="D1"
              style={chartStyle}
              retroStyle={retroStyle}
              layers={SIMPLE_LAYERS}
              locale={locale}
              terminology={terminology}
              selectedGraha={selectedGraha}
              onSelectGraha={selectGraha}
              highlightedHouse={highlightedHouse}
              onSelectHouse={chooseHouse}
            />
          </div>
        </div>

        {selectedGraha && selectedInfo && (
          <div className="simple-selected-planet">
            {showChartHighlightHint && (
              <div className="chart-highlight-hint" role="note">
                <div className="chart-highlight-hint-top">
                  <div className="chart-highlight-swatches">
                    <span className="chart-highlight-key">
                      <span className="legend-swatch house" aria-hidden="true" />
                      <span>{ru ? 'Выбранный дом' : 'Selected house'}</span>
                    </span>
                    <span className="chart-highlight-key">
                      <span className="legend-swatch own" aria-hidden="true" />
                      <span>{ru ? 'Дом грахи' : "Graha's house"}</span>
                    </span>
                    <span className="chart-highlight-key">
                      <span className="legend-swatch drishti tabular" aria-hidden="true">
                        7↗
                      </span>
                      <span>{ru ? 'Аспекты (дришти)' : 'Aspects (drishti)'}</span>
                    </span>
                  </div>
                  {onDismissChartHighlightHint && (
                    <button
                      type="button"
                      className="chart-highlight-dismiss"
                      onClick={onDismissChartHighlightHint}
                    >
                      {ru ? 'Понятно' : 'Got it'}
                    </button>
                  )}
                </div>
                <p className="chart-highlight-hint-sub">
                  {ru
                    ? 'Рамка — выбранный дом из «12 сфер жизни»; заливка — дом выбранной грахи. Повторный клик снимает выбор; полная легенда — в ⓘ у названия карты.'
                    : 'Outline marks the house chosen in “12 areas of life”; fill marks the selected graha’s house. Click again to clear; full legend lives under ⓘ by the chart title.'}
                </p>
              </div>
            )}
            <div className="simple-selected-planet-head">
              <strong>
                {name(selectedGraha)} · {sign(selectedInfo.signIndex)}{' '}
                {formatDms(selectedInfo.degreeInSign)}
              </strong>
              <button
                type="button"
                className="btn"
                style={{ padding: '2px 7px', fontSize: 11.5 }}
                onClick={() => selectGraha(null)}
              >
                {ru ? 'Сбросить' : 'Clear'}
              </button>
            </div>
            <div>
              {ru ? 'Стоит в' : 'Placed in'}{' '}
              <strong>
                {ru
                  ? `${selectedInfo.wholeSignHouse}-м доме`
                  : `${formatOrdinalEn(selectedInfo.wholeSignHouse)} house`}
              </strong>{' '}
              ({HOUSE_TOPICS[selectedInfo.wholeSignHouse - 1]![locale]}),{' '}
              <Term id={`nakshatra.${selectedInfo.nakshatra.index}`}>
                {selectedInfo.nakshatra[locale]}
              </Term>{' '}
              ({ru ? 'пада' : 'pada'} {selectedInfo.pada}).{' '}
              {formatDignity(selectedInfo.dignity, locale, 'localized')}.
            </div>
            {selectedRuled.length > 0 && (
              <div style={{ marginTop: 4, color: 'var(--ink-secondary)' }}>
                {ru ? 'Отвечает за сферы:' : 'Governs:'}{' '}
                {selectedRuled.map((h) => `${h} (${HOUSE_TOPICS[h - 1]![locale]})`).join('; ')}.
              </div>
            )}
          </div>
        )}
      </div>

      <div className="simple-guide-col">
        <section className="panel simple-section">
          <h2>
            <span>{ru ? 'Точность времени рождения' : 'Birth time reliability'}</span>
          </h2>
          {assessment && (
            <div className={`simple-sensitivity risk-${assessment.riskLevel}`}>
              <strong>{ru ? assessment.badgeRu : assessment.badgeEn}</strong>
              <span>{ru ? assessment.summaryRu : assessment.summaryEn}</span>
            </div>
          )}
        </section>

        <section className="panel simple-section">
          <h2>{ru ? 'Три главных ориентира карты' : 'Three core reference points'}</h2>
          <p className="simple-lead">
            {ru
              ? 'Нажмите на любую карточку или планету на чертеже, чтобы увидеть её место и связи. Подчёркнутые слова открывают объяснение термина.'
              : 'Select any card or planet on the chart to highlight it. Underlined terms open an explanation.'}
          </p>
          <div className="simple-triad">
            <div
              className={`simple-card ${selectedGraha === lagnesh ? 'is-selected' : ''}`}
              onClick={() => selectGraha(selectedGraha === lagnesh ? null : lagnesh)}
            >
              <small>
                <Term id="concept.lagna">{ru ? 'Восходящий знак' : 'Rising sign'}</Term>
              </small>
              <button
                type="button"
                className="simple-card-trigger"
                aria-pressed={selectedGraha === lagnesh}
                aria-label={`${ru ? 'Восходящий знак' : 'Rising sign'}: ${sign(chart.lagna.signIndex)}, ${ru ? 'управитель' : 'ruler'} ${name(lagnesh)}`}
              >
                <strong>{sign(chart.lagna.signIndex)}</strong>
                <p>
                  {ru ? 'Управитель' : 'Ruler'}: {name(lagnesh)} ({ru ? 'дом' : 'house'}{' '}
                  {lagneshHouse} — {HOUSE_TOPICS[lagneshHouse - 1]![locale]}).
                </p>
              </button>
            </div>

            <div
              className={`simple-card ${selectedGraha === 'Moon' ? 'is-selected' : ''}`}
              onClick={() => selectGraha(selectedGraha === 'Moon' ? null : 'Moon')}
            >
              <small>{ru ? 'Луна и накшатра' : 'Moon & nakshatra'}</small>
              <button
                type="button"
                className="simple-card-trigger"
                aria-pressed={selectedGraha === 'Moon'}
                aria-label={`${ru ? 'Луна и накшатра' : 'Moon & nakshatra'}: ${sign(moon.signIndex)}, ${moon.nakshatra[locale]}, ${ru ? 'пада' : 'pada'} ${moon.pada}`}
              >
                <strong>{sign(moon.signIndex)}</strong>
              </button>
              <p>
                <Term id={`nakshatra.${moon.nakshatra.index}`}>{moon.nakshatra[locale]}</Term> (
                {ru ? 'пада' : 'pada'} {moon.pada}), {ru ? 'дом' : 'house'} {moon.wholeSignHouse}.
              </p>
            </div>

            <div
              className={`simple-card ${selectedGraha === 'Sun' ? 'is-selected' : ''}`}
              onClick={() => selectGraha(selectedGraha === 'Sun' ? null : 'Sun')}
            >
              <small>{ru ? 'Солнце' : 'Sun'}</small>
              <button
                type="button"
                className="simple-card-trigger"
                aria-pressed={selectedGraha === 'Sun'}
                aria-label={`${ru ? 'Солнце' : 'Sun'}: ${sign(sun.signIndex)}, ${ru ? 'дом' : 'house'} ${sun.wholeSignHouse}`}
              >
                <strong>{sign(sun.signIndex)}</strong>
                <p>
                  {ru ? 'Дом' : 'House'} {sun.wholeSignHouse} —{' '}
                  {HOUSE_TOPICS[sun.wholeSignHouse - 1]![locale]}.
                </p>
              </button>
            </div>
          </div>
        </section>

        {(mahadasha || historicalVimshottariEnded || todayInsights) && (
          <section className="panel simple-section">
            <h2>
              <span>
                <Term id="dasha.vimshottari">
                  {mahadasha
                    ? ru
                      ? 'Текущий период (Вимшоттари)'
                      : 'Current period (Vimshottari)'
                    : ru
                      ? 'Периоды и фон дня'
                      : 'Periods & today’s sky'}
                </Term>
              </span>
            </h2>
            {mahadasha ? (
              <div className="simple-period-row tabular">
                <div className="simple-period-box">
                  <small>{ru ? 'Большой период (Махадаша)' : 'Main period (Mahadasha)'}</small>
                  <strong>{name(mahadasha.lord)}</strong>
                  <span>
                    {mahadasha.startDate} — {mahadasha.endDate} · {ru ? 'дом' : 'house'}{' '}
                    {chart.grahas[mahadasha.lord].wholeSignHouse} (
                    {HOUSE_TOPICS[chart.grahas[mahadasha.lord].wholeSignHouse - 1]![locale]})
                  </span>
                </div>
                {antardasha && (
                  <div className="simple-period-box">
                    <small>{ru ? 'Подпериод (Антардаша)' : 'Sub-period (Antardasha)'}</small>
                    <strong>{name(antardasha.lord)}</strong>
                    <span>
                      {antardasha.startDate} — {antardasha.endDate} · {ru ? 'дом' : 'house'}{' '}
                      {chart.grahas[antardasha.lord].wholeSignHouse} (
                      {HOUSE_TOPICS[chart.grahas[antardasha.lord].wholeSignHouse - 1]![locale]})
                    </span>
                  </div>
                )}
              </div>
            ) : (
              historicalVimshottariEnded &&
              firstMahadasha &&
              lastMahadasha && (
                <p className="simple-now-note" role="status">
                  {ru
                    ? `120-летний цикл Вимшоттари для этой исторической карты завершился (${firstMahadasha.startDate.slice(0, 4)}–${lastMahadasha.endDate.slice(0, 4)}). Периоды на любую дату жизни можно посмотреть в режиме астролога.`
                    : `The 120-year Vimshottari cycle for this historical chart ended (${firstMahadasha.startDate.slice(0, 4)}–${lastMahadasha.endDate.slice(0, 4)}). You can inspect periods for any date of life in Astrologer mode.`}
                </p>
              )
            )}
            {todayInsights && (
              <>
                <div className="simple-now-head">
                  <strong>{ru ? 'Фон сегодняшнего дня' : 'Today’s background'}</strong>
                  {(todayDateLabel || todayPlaceLabel) && (
                    <span className="simple-now-date tabular">
                      {ru ? 'на' : 'for'} {todayDateLabel}
                      {todayPlaceLabel ? ` · ${todayPlaceLabel}` : ''}
                    </span>
                  )}
                </div>
                <p className="simple-now-note">
                  {ru
                    ? 'Считается на текущий момент, независимо от даты события в разделе даш.'
                    : 'Calculated for the current moment, regardless of the event date chosen in Dashas.'}
                </p>
                <div className="simple-now-strip">
                  <div className="simple-now-item">
                    <small>
                      <Term id="concept.sade_sati">{ru ? 'Цикл Сатурна' : 'Saturn cycle'}</Term>
                    </small>
                    <strong>
                      {ru ? todayInsights.sadeSati.labelRu : todayInsights.sadeSati.labelEn}
                    </strong>
                    <span>
                      {ru ? todayInsights.sadeSati.summaryRu : todayInsights.sadeSati.summaryEn}
                    </span>
                  </div>
                  <div className="simple-now-item">
                    <small>
                      <Term id="concept.tarabala">
                        {ru ? 'Тарабала и Чандрабала' : 'Tarabala & Chandrabala'}
                      </Term>
                    </small>
                    <strong>
                      {todayInsights.tarabala.number}.{' '}
                      {ru ? todayInsights.tarabala.nameRu : todayInsights.tarabala.nameEn} ·{' '}
                      {ru
                        ? `${todayInsights.chandrabala.houseFromNatalMoon}-й от Луны`
                        : `${formatOrdinalEn(todayInsights.chandrabala.houseFromNatalMoon)} from Moon`}
                    </strong>
                    <span>
                      {ru ? todayInsights.tarabala.meaningRu : todayInsights.tarabala.meaningEn}
                    </span>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {(strongestGraha || strongestHouse) && (
          <section className="panel simple-section">
            <h2>
              <span>
                <Term id="concept.shadbala">
                  {ru ? 'Главная опора карты (по силе)' : 'Strongest pillars of the chart'}
                </Term>
              </span>
            </h2>
            <p className="simple-now-note">
              {ru
                ? 'Шадбала и Бхавабала — реализация БПХШ 27 с допущениями; независимой сверки с JHora/экспертом нет.'
                : 'Shadbala and Bhavabala follow BPHS 27 with documented conventions; no independent JHora/expert cross-check.'}
            </p>
            <div className="simple-period-row tabular">
              {strongestGraha && (
                <button
                  type="button"
                  className="simple-period-box simple-pillar-btn"
                  aria-pressed={selectedGraha === strongestGraha.body}
                  onClick={() =>
                    selectGraha(selectedGraha === strongestGraha.body ? null : strongestGraha.body)
                  }
                >
                  <small>
                    {ru ? 'Сильнейшая планета (Шадбала)' : 'Strongest planet (Shadbala)'}
                  </small>
                  <strong>
                    {name(strongestGraha.body)} · {Math.round(strongestGraha.strengthRatio * 100)}%{' '}
                    {ru ? 'нормы' : 'of norm'}
                  </strong>
                  <span>
                    {ru ? 'Дом' : 'House'} {chart.grahas[strongestGraha.body].wholeSignHouse} —{' '}
                    {HOUSE_TOPICS[chart.grahas[strongestGraha.body].wholeSignHouse - 1]![locale]}
                  </span>
                </button>
              )}
              {strongestHouse && (
                <button
                  type="button"
                  className="simple-period-box simple-pillar-btn"
                  aria-pressed={houseHighlighted && selectedHouse === strongestHouse.house}
                  onClick={() => chooseHouse(strongestHouse.house)}
                >
                  <small>
                    {ru ? 'Сильнейшая сфера (Бхавабала)' : 'Strongest house (Bhavabala)'}
                  </small>
                  <strong>
                    {ru
                      ? `${strongestHouse.house}-й дом`
                      : `${formatOrdinalEn(strongestHouse.house)} house`}{' '}
                    · {sign(strongestHouse.signIndex)}
                  </strong>
                  <span>{HOUSE_TOPICS[strongestHouse.house - 1]![locale]}</span>
                </button>
              )}
            </div>
          </section>
        )}

        {highlights.length > 0 && (
          <section className="panel simple-section">
            <h2>{ru ? 'На что обратить внимание в карте' : 'Notable planetary placements'}</h2>
            <div className="simple-highlights">
              {highlights.map(({ body, tags }) => (
                <button
                  key={body}
                  type="button"
                  className={`simple-highlight-chip ${selectedGraha === body ? 'is-selected' : ''}`}
                  aria-pressed={selectedGraha === body}
                  onClick={() => selectGraha(selectedGraha === body ? null : body)}
                >
                  <strong>{name(body)}</strong>
                  {tags.map((tag) => (
                    <span
                      key={tag.label}
                      className={
                        tag.tone === 'good'
                          ? 'dot-good'
                          : tag.tone === 'warn'
                            ? 'dot-warn'
                            : undefined
                      }
                    >
                      · {tag.label}
                    </span>
                  ))}
                </button>
              ))}
            </div>
          </section>
        )}

        <section className="panel simple-section">
          <h2>{ru ? '12 сфер жизни (дома карты)' : '12 areas of life (houses)'}</h2>
          <div className="simple-topics-grid">
            {HOUSE_TOPICS.map((topic, idx) => {
              const num = idx + 1;
              return (
                <button
                  key={num}
                  type="button"
                  className="simple-topic-btn"
                  aria-pressed={selectedHouse === num}
                  onClick={() => chooseHouse(num)}
                >
                  <strong>{num}.</strong> {topic[locale]}
                </button>
              );
            })}
          </div>
          <div className="simple-topic-detail">
            <div>
              <strong>
                {ru ? `${selectedHouse}-й дом` : `House ${selectedHouse}`} ·{' '}
                {HOUSE_TOPICS[selectedHouse - 1]![locale]}
              </strong>{' '}
              — {ru ? 'знак' : 'sign'} <strong>{sign(houseSign)}</strong>.
            </div>
            <div style={{ marginTop: 4 }}>
              {ru ? 'Управитель:' : 'Ruler:'} <strong>{name(houseRuler)}</strong> (
              {ru
                ? `стоит в ${houseRulerPlace}-м доме`
                : `placed in ${formatOrdinalEn(houseRulerPlace)} house`}{' '}
              — {HOUSE_TOPICS[houseRulerPlace - 1]![locale]}).{' '}
              {houseOccupants.length > 0
                ? `${ru ? 'Планеты в доме:' : 'Planets here:'} ${houseOccupants.map(name).join(', ')}.`
                : ru
                  ? 'В этом доме нет планет — тему в первую очередь оценивают по управителю и аспектам.'
                  : 'No planets occupy this house — read it primarily through its ruler and aspects.'}
            </div>
          </div>
        </section>

        <div className="simple-footer-cta">
          <button type="button" className="btn btn-primary" onClick={onOpenAi}>
            <Sparkles size={14} />{' '}
            {ru ? 'Задать вопрос ИИ по этой карте' : 'Ask AI about this chart'}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => onSwitchToAstrologer({ openHouse: selectedHouse })}
          >
            {ru ? 'Открыть полный рабочий стол астролога' : 'Open full astrologer workbench'}{' '}
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default SimpleReadingWorkspace;
