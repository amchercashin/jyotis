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
import { buildSimpleReading, type SimpleCitation } from '@jyotish/rules/simple-reading';
import { ArrowRight, BookOpen, Database, PenLine, Plus, Sparkles } from 'lucide-react';
import { type KeyboardEvent as ReactKeyboardEvent, useMemo, useRef, useState } from 'react';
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
import { InfoPopover } from './InfoPopover.tsx';
import { Term } from './Term.tsx';
import { useTermContext } from './TermContext.tsx';
import { type ChartLayers, type ChartStyle, VedicChartSvg } from './VedicChartSvg.tsx';
import './simpleMode.css';

export type SimpleTabId = 'overview' | 'houses' | 'planets' | 'now';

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

const TAB_ORDER: readonly SimpleTabId[] = ['overview', 'houses', 'planets', 'now'];

function SourcePills({
  citations,
  onOpen,
}: {
  citations: readonly SimpleCitation[];
  onOpen: (c: SimpleCitation) => void;
}) {
  if (citations.length === 0) return null;
  return (
    <span className="simple-sources">
      {citations.map((c) => (
        <button
          key={`${c.source.treatiseId}:${c.source.chapter ?? ''}:${c.source.verses ?? ''}`}
          type="button"
          className="simple-source-pill"
          title={c.title}
          onClick={(e) => {
            e.stopPropagation();
            onOpen(c);
          }}
        >
          <BookOpen size={11} aria-hidden="true" />
          <span>{c.label}</span>
        </button>
      ))}
    </span>
  );
}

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
  const { openPedia } = useTermContext();
  const [activeTab, setActiveTab] = useState<SimpleTabId>('overview');
  const [selectedHouse, setSelectedHouse] = useState<number>(1);
  const [houseHighlighted, setHouseHighlighted] = useState(false);
  const [inspectedPlanet, setInspectedPlanet] = useState<CelestialBody | null>(null);
  const tabsRef = useRef<HTMLDivElement>(null);

  const name = (b: CelestialBody) => formatGrahaName(b, locale, terminology);
  const sign = (idx: RashiIndex) => formatRashiName(idx, locale, terminology);
  const lagnesh = RASHIS[chart.lagna.signIndex]!.lord;
  const lagneshHouse = chart.grahas[lagnesh].wholeSignHouse;
  const moon = chart.grahas.Moon;
  const sun = chart.grahas.Sun;

  const assessment = useMemo(
    () =>
      chart.sensitivity?.d1Lagna
        ? assessChartSensitivity(chart.sensitivity, corridorMinutes)
        : null,
    [chart.sensitivity, corridorMinutes],
  );
  const activeChain = useMemo(
    () =>
      chart.vimshottari?.mahadashas
        ? findActiveVimshottariChainFromSummary(chart.vimshottari, chart.jdUt, nowJdUt, 2)
        : [],
    [chart.vimshottari, chart.jdUt, nowJdUt],
  );
  const mahadasha = activeChain[0] ?? null;
  const antardasha = activeChain[1] ?? null;
  const firstMahadasha = chart.vimshottari?.mahadashas?.[0];
  const lastMahadasha = chart.vimshottari?.mahadashas?.[chart.vimshottari.mahadashas.length - 1];
  const historicalVimshottariEnded = Boolean(
    !mahadasha && firstMahadasha && lastMahadasha && nowJdUt >= lastMahadasha.endJd,
  );

  const reading = useMemo(
    () =>
      buildSimpleReading({
        chart,
        assessment,
        activeMahadasha: mahadasha,
        activeAntardasha: antardasha,
        locale,
        terminology,
      }),
    [chart, assessment, mahadasha, antardasha, locale, terminology],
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

  const occupantCountByHouse = useMemo(() => {
    const counts = new Array<number>(12).fill(0);
    for (const body of ALL_GRAHAS) {
      const h = chart.grahas[body].wholeSignHouse;
      counts[h - 1] = (counts[h - 1] ?? 0) + 1;
    }
    return counts;
  }, [chart]);

  const highlightByBody = useMemo(
    () => new Map(reading.highlights.map((chip) => [chip.body, chip])),
    [reading.highlights],
  );

  const inspectedGraha: CelestialBody = selectedGraha ?? inspectedPlanet ?? lagnesh;
  const inspectedInfo = chart.grahas[inspectedGraha];
  const inspectedGrahaReading = useMemo(
    () => reading.getGrahaReading(inspectedGraha),
    [reading, inspectedGraha],
  );
  const inspectedRuled =
    inspectedGraha !== 'Rahu' && inspectedGraha !== 'Ketu'
      ? chart.functionalNature.ruledHouses[inspectedGraha]
      : [];

  const houseReading = useMemo(
    () => reading.getHouseReading(selectedHouse),
    [reading, selectedHouse],
  );

  const openCitation = (c: SimpleCitation) => {
    openPedia(c.route);
  };

  // Structural overview items (exclude moon item when it simply duplicates the Moon triad card,
  // unless D-1 is unstable or Moon has Neecha Bhanga compensation worth calling out).
  const keyAccents = useMemo(
    () =>
      reading.overview.filter((item) => {
        if (item.kind !== 'moon') return true;
        return (
          reading.d1Unstable ||
          item.text.includes('Ничабханга') ||
          item.text.includes('Neecha Bhanga')
        );
      }),
    [reading],
  );

  // Selecting a planet highlights it on the SVG and opens the "9 planets" inspector.
  const selectGraha = (body: CelestialBody | null, opts?: { switchTab?: boolean }) => {
    if (body) {
      setInspectedPlanet(body);
      setSelectedHouse(chart.grahas[body].wholeSignHouse);
      setHouseHighlighted(true);
      if (opts?.switchTab !== false) setActiveTab('planets');
    } else {
      setHouseHighlighted(false);
    }
    onSelectGraha(body);
  };

  // Choosing a house highlights the house & its ruler and opens the "12 areas" tab.
  const chooseHouse = (num: number, opts?: { switchTab?: boolean }) => {
    setSelectedHouse(num);
    setHouseHighlighted(true);
    const chosenSign = ((chart.lagna.signIndex + num - 1) % 12) as RashiIndex;
    const ruler = RASHIS[chosenSign]!.lord;
    setInspectedPlanet(ruler);
    onSelectGraha(ruler);
    if (opts?.switchTab !== false) setActiveTab('houses');
  };

  const handleTabKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') {
      return;
    }
    e.preventDefault();
    const idx = TAB_ORDER.indexOf(activeTab);
    let nextIdx = idx;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TAB_ORDER.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = TAB_ORDER.length - 1;
    const nextTab = TAB_ORDER[nextIdx]!;
    setActiveTab(nextTab);
    const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    buttons[nextIdx]?.focus();
  };

  const highlightedHouse = houseHighlighted ? selectedHouse : null;
  const hasNowContent = Boolean(mahadasha || historicalVimshottariEnded || todayInsights);

  const tabMeta: readonly { id: SimpleTabId; label: string; badge?: string }[] = [
    { id: 'overview', label: ru ? 'Главное' : 'Overview' },
    { id: 'houses', label: ru ? '12 сфер' : '12 areas' },
    {
      id: 'planets',
      label: ru ? '9 планет' : '9 planets',
      ...(selectedGraha ? { badge: name(selectedGraha) } : {}),
    },
    { id: 'now', label: ru ? 'Сейчас' : 'Now' },
  ];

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
              onSelectGraha={(body) => selectGraha(body)}
              highlightedHouse={highlightedHouse}
              onSelectHouse={(num) => chooseHouse(num)}
            />
          </div>
          {selectedGraha && showChartHighlightHint ? (
            <div className="chart-highlight-hint simple-chart-hint-inline" role="note">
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
                  ? 'Рамка — выбранный дом; заливка — дом выбранной грахи. Полная легенда — в ⓘ у названия карты.'
                  : 'Outline marks the chosen house; fill marks the selected graha’s house. Full legend lives under ⓘ by the chart title.'}
              </p>
            </div>
          ) : (
            <div className="simple-chart-footnote">
              {selectedGraha ? (
                <>
                  <span>
                    {ru ? 'Выбрано:' : 'Selected:'} <strong>{name(selectedGraha)}</strong> (
                    {ru
                      ? `${chart.grahas[selectedGraha].wholeSignHouse}-й дом`
                      : `${formatOrdinalEn(chart.grahas[selectedGraha].wholeSignHouse)} house`}
                    )
                  </span>
                  <span className="simple-chart-footnote-actions">
                    <button
                      type="button"
                      className="simple-inline-link simple-mobile-jump"
                      onClick={() =>
                        tabsRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
                      }
                    >
                      {ru ? 'К описанию ↓' : 'Read below ↓'}
                    </button>
                    <button
                      type="button"
                      className="simple-inline-link"
                      onClick={() => selectGraha(null, { switchTab: false })}
                    >
                      {ru ? 'Сбросить' : 'Clear'}
                    </button>
                  </span>
                </>
              ) : (
                <span>
                  {ru
                    ? 'Нажмите на планету или дом на чертеже — пояснение откроется справа.'
                    : 'Select any planet or house on the chart — its explanation opens on the right.'}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="simple-guide-col">
        {assessment && (
          <div className={`simple-sensitivity-bar risk-${assessment.riskLevel}`}>
            <strong>{ru ? assessment.badgeRu : assessment.badgeEn}</strong>
            <span>{ru ? assessment.summaryRu : assessment.summaryEn}</span>
          </div>
        )}

        <div
          ref={tabsRef}
          className="simple-tabs"
          role="tablist"
          aria-label={ru ? 'Разделы простого режима' : 'Simple mode sections'}
          onKeyDown={handleTabKeyDown}
        >
          {tabMeta.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`simple-tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`simple-panel-${tab.id}`}
                tabIndex={active ? 0 : -1}
                className={`simple-tab-btn${active ? ' is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span>{tab.label}</span>
                {tab.badge && <span className="simple-tab-pill">{tab.badge}</span>}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div
            id="simple-panel-overview"
            role="tabpanel"
            aria-labelledby="simple-tab-overview"
            className="simple-tabpanel"
          >
            <section className="panel simple-section" data-testid="simple-plain-overview">
              <h2>
                <span>{ru ? 'Карта простыми словами' : 'Chart in plain language'}</span>
                <InfoPopover
                  title={ru ? 'Как строится автоматическое пояснение' : 'How this summary is built'}
                  ariaLabel={ru ? 'О пояснениях простого режима' : 'About plain-language reading'}
                  align="right"
                  width={360}
                >
                  <p>
                    {ru
                      ? 'Пояснения формируются локально в браузере по базовым правилам классического джйотиш — без нейросетей и фаталистичных прогнозов. Учитываются знак, дом, управитель, накшатра, компенсации слабости (Ничабханга), сильные йоги и точность времени рождения.'
                      : 'Notes are generated locally in the browser from foundational classical Jyotish rules — without AI guesswork or fatalistic predictions. They combine sign, house, ruler, nakshatra, debilitation cancellations (Neecha Bhanga), clear yogas, and birth-time reliability.'}
                  </p>
                  <p>
                    {ru
                      ? 'Ссылки вида «БПХШ 11.8» или «БПХШ 24.10» ведут прямо к стиху в читалке первоисточников. Первые главы БПХШ уже имеют рабочий перевод; остальные главы и новые трактаты подключаются по тем же ссылкам по мере готовности.'
                      : 'Links such as “BPHS 11.8” or “BPHS 24.10” open the corresponding passage in the built-in text reader. Early BPHS chapters carry working translations; later chapters and future treatises connect through the same source links as they arrive.'}
                  </p>
                  <p>
                    {ru
                      ? 'Автоматический разбор даёт главные ориентиры карты. Для синтеза противоречивых факторов и личных вопросов передайте паспорт в ИИ или обсудите карту с практиком.'
                      : 'Automated notes outline the main pillars of the chart. To weigh conflicting factors or explore a personal life question, use the AI passport below or consult a practitioner.'}
                  </p>
                </InfoPopover>
              </h2>

              <div
                className="simple-triad"
                role="group"
                aria-label={ru ? 'Три главных ориентира карты' : 'Three core reference points'}
              >
                <div
                  className={`simple-card ${selectedGraha === lagnesh ? 'is-selected' : ''}`}
                  onClick={() => selectGraha(lagnesh)}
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
                  <p className="simple-card-plain">{reading.triad.lagna.meaning}</p>
                  <div className="simple-sources-row">
                    <SourcePills citations={reading.triad.lagna.citations} onOpen={openCitation} />
                  </div>
                </div>

                <div
                  className={`simple-card ${selectedGraha === 'Moon' ? 'is-selected' : ''}`}
                  onClick={() => selectGraha('Moon')}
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
                    {ru ? 'пада' : 'pada'} {moon.pada}), {ru ? 'дом' : 'house'}{' '}
                    {moon.wholeSignHouse}.
                  </p>
                  <p className="simple-card-plain">{reading.triad.moon.meaning}</p>
                  <div className="simple-sources-row">
                    <SourcePills citations={reading.triad.moon.citations} onOpen={openCitation} />
                  </div>
                </div>

                <div
                  className={`simple-card ${selectedGraha === 'Sun' ? 'is-selected' : ''}`}
                  onClick={() => selectGraha('Sun')}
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
                  <p className="simple-card-plain">{reading.triad.sun.meaning}</p>
                  <div className="simple-sources-row">
                    <SourcePills citations={reading.triad.sun.citations} onOpen={openCitation} />
                  </div>
                </div>
              </div>

              {keyAccents.length > 0 && (
                <div className="simple-overview-list" style={{ marginTop: 10 }}>
                  {keyAccents.map((item) => {
                    const interactive = Boolean(item.focusGraha || item.focusHouse);
                    const handleActivate = () => {
                      if (item.kind === 'stellium' && item.focusHouse) {
                        chooseHouse(item.focusHouse);
                      } else if (item.focusGraha) {
                        selectGraha(item.focusGraha);
                      } else if (item.focusHouse) {
                        chooseHouse(item.focusHouse);
                      }
                    };
                    return (
                      <div
                        key={item.id}
                        className={`simple-overview-item tone-${item.tone ?? 'neutral'}`}
                      >
                        <div className="simple-overview-head">
                          {interactive ? (
                            <button
                              type="button"
                              className="simple-overview-trigger"
                              onClick={handleActivate}
                            >
                              <strong>{item.heading}</strong>
                            </button>
                          ) : (
                            <strong>{item.heading}</strong>
                          )}
                          <SourcePills citations={item.citations} onOpen={openCitation} />
                        </div>
                        <p>{item.text}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {(reading.yogas.length > 0 || reading.hiddenD9Note) && (
              <section className="panel simple-section" data-testid="simple-yogas-section">
                <h2>
                  <span>
                    {ru ? 'Выделенные сочетания карты (йоги)' : 'Notable chart patterns (yogas)'}
                  </span>
                </h2>
                {reading.yogas.length > 0 && (
                  <div className="simple-yogas-list">
                    {reading.yogas.map((card) => {
                      const primaryGraha = card.yoga.grahas[0] ?? null;
                      return (
                        <div key={card.yoga.id} className="simple-yoga-item">
                          <div className="simple-yoga-head">
                            <div className="simple-yoga-title-wrap">
                              {primaryGraha ? (
                                <button
                                  type="button"
                                  className="simple-overview-trigger"
                                  onClick={() => selectGraha(primaryGraha)}
                                >
                                  <strong>{card.title}</strong>
                                </button>
                              ) : (
                                <strong>{card.title}</strong>
                              )}
                              <span
                                className={`simple-yoga-badge ${card.yoga.strength === 'full' ? 'is-full' : 'is-mod'}`}
                              >
                                {card.badge}
                              </span>
                            </div>
                            <SourcePills citations={card.citations} onOpen={openCitation} />
                          </div>
                          <p>{card.plainText}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
                {reading.hiddenD9Note && <p className="simple-now-note">{reading.hiddenD9Note}</p>}
              </section>
            )}

            {(strongestGraha || strongestHouse) && (
              <details className="panel simple-more-details">
                <summary>
                  <span>
                    {ru
                      ? 'Дополнительно: расчётная сила планет и домов (Шадбала · БПХШ 27)'
                      : 'More: calculated planetary & house strength (Shadbala · BPHS 27)'}
                  </span>
                </summary>
                <div className="simple-more-body">
                  <p className="simple-now-note" style={{ marginTop: 0, marginBottom: 8 }}>
                    {ru
                      ? 'Шадбала и Бхавабала — реализация БПХШ 27 с документированными допущениями; независимой сверки с JHora/экспертом нет.'
                      : 'Shadbala and Bhavabala follow BPHS 27 with documented conventions; no independent JHora/expert cross-check.'}
                  </p>
                  <div className="simple-period-row tabular">
                    {strongestGraha && (
                      <button
                        type="button"
                        className="simple-period-box simple-pillar-btn"
                        aria-pressed={selectedGraha === strongestGraha.body}
                        onClick={() => selectGraha(strongestGraha.body)}
                      >
                        <small>
                          {ru ? 'Сильнейшая планета (Шадбала)' : 'Strongest planet (Shadbala)'}
                        </small>
                        <strong>
                          {name(strongestGraha.body)} ·{' '}
                          {Math.round(strongestGraha.strengthRatio * 100)}%{' '}
                          {ru ? 'нормы' : 'of norm'}
                        </strong>
                        <span>
                          {ru ? 'Дом' : 'House'} {chart.grahas[strongestGraha.body].wholeSignHouse}{' '}
                          —{' '}
                          {
                            HOUSE_TOPICS[chart.grahas[strongestGraha.body].wholeSignHouse - 1]![
                              locale
                            ]
                          }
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
                </div>
              </details>
            )}
          </div>
        )}

        {activeTab === 'houses' && (
          <div
            id="simple-panel-houses"
            role="tabpanel"
            aria-labelledby="simple-tab-houses"
            className="simple-tabpanel"
          >
            <section className="panel simple-section">
              <h2>{ru ? '12 сфер жизни (дома карты)' : '12 areas of life (houses)'}</h2>
              {reading.reliabilityNote && (
                <p className="simple-now-note" style={{ marginBottom: 8 }}>
                  {reading.reliabilityNote}
                </p>
              )}
              <div className="simple-topics-grid">
                {HOUSE_TOPICS.map((topic, idx) => {
                  const num = idx + 1;
                  const occCount = occupantCountByHouse[idx] ?? 0;
                  return (
                    <button
                      key={num}
                      type="button"
                      className="simple-topic-btn"
                      aria-pressed={selectedHouse === num}
                      onClick={() => chooseHouse(num, { switchTab: false })}
                    >
                      <span className="simple-topic-label">
                        <strong>{num}.</strong> {topic[locale]}
                      </span>
                      {occCount > 0 && (
                        <span
                          className="simple-topic-count tabular"
                          title={
                            ru ? `Планет в доме: ${occCount}` : `Planets in house: ${occCount}`
                          }
                        >
                          {occCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="simple-topic-detail" data-testid="simple-house-detail">
                <div className="simple-house-detail-head">
                  <div>
                    <strong>
                      {ru ? `${selectedHouse}-й дом` : `House ${selectedHouse}`} ·{' '}
                      {houseReading.title}
                    </strong>{' '}
                    — {ru ? 'знак' : 'sign'} <strong>{sign(houseReading.signIndex)}</strong>.
                  </div>
                  <SourcePills citations={houseReading.citations} onOpen={openCitation} />
                </div>
                <div className="simple-explain-stack">
                  <p>
                    <strong>{ru ? 'О чём сфера:' : 'Scope:'}</strong> {houseReading.scope}
                  </p>
                  <p>
                    <strong>{ru ? 'Управитель:' : 'Ruler:'}</strong>{' '}
                    <button
                      type="button"
                      className="simple-inline-link"
                      onClick={() => selectGraha(houseReading.ruler)}
                    >
                      {name(houseReading.ruler)}
                    </button>{' '}
                    (
                    {ru
                      ? `в ${houseReading.rulerHouse}-м доме`
                      : `in ${formatOrdinalEn(houseReading.rulerHouse)} house`}
                    ) — {houseReading.rulerText}
                  </p>
                  {houseReading.parivartanaNote && (
                    <p className="simple-highlight-note">{houseReading.parivartanaNote}</p>
                  )}
                  {houseReading.emptyNote ? (
                    <p className="simple-muted-line">{houseReading.emptyNote}</p>
                  ) : (
                    <div className="simple-subblock">
                      <strong>{ru ? 'Планеты в этом доме:' : 'Planets in this house:'}</strong>
                      <ul className="simple-detail-list">
                        {houseReading.occupants.map((occ) => (
                          <li key={occ.body}>
                            <button
                              type="button"
                              className="simple-inline-link"
                              onClick={() => selectGraha(occ.body)}
                            >
                              {name(occ.body)}
                            </button>
                            : {occ.text}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {houseReading.aspects.length > 0 && (
                    <div className="simple-subblock">
                      <strong>
                        {ru ? 'Влияния со стороны (аспекты):' : 'Incoming influences (aspects):'}
                      </strong>
                      <ul className="simple-detail-list">
                        {houseReading.aspects.map((asp) => (
                          <li key={asp.body}>{asp.text}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'planets' && (
          <div
            id="simple-panel-planets"
            role="tabpanel"
            aria-labelledby="simple-tab-planets"
            className="simple-tabpanel"
          >
            <section className="panel simple-section">
              <h2>{ru ? 'Все 9 планет карты' : 'All 9 planets in the chart'}</h2>
              <p className="simple-lead">
                {ru
                  ? 'Выберите любую планету — на чертеже подсветится её дом и аспекты, а ниже откроется подробное пояснение.'
                  : 'Choose any planet to highlight its house and aspects on the chart and read its plain explanation below.'}
              </p>
              <div className="simple-planets-grid">
                {ALL_GRAHAS.map((body) => {
                  const g = chart.grahas[body];
                  const chip = highlightByBody.get(body);
                  const active = inspectedGraha === body;
                  const firstTag = chip?.tags[0];
                  return (
                    <button
                      key={body}
                      type="button"
                      className={`simple-planet-btn${active ? ' is-selected' : ''}`}
                      aria-pressed={active}
                      title={chip?.summary}
                      onClick={() => selectGraha(body, { switchTab: false })}
                    >
                      <span className="simple-planet-btn-top">
                        <strong>{name(body)}</strong>
                        <span className="simple-planet-house tabular">
                          {ru ? `${g.wholeSignHouse}д` : `H${g.wholeSignHouse}`}
                        </span>
                      </span>
                      <span className="simple-planet-btn-meta">
                        {firstTag ? (
                          <span
                            className={
                              firstTag.tone === 'good'
                                ? 'dot-good'
                                : firstTag.tone === 'warn'
                                  ? 'dot-warn'
                                  : undefined
                            }
                          >
                            {firstTag.label}
                          </span>
                        ) : (
                          <span>{sign(g.signIndex)}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="simple-selected-planet" data-testid="simple-selected-planet">
                <div className="simple-selected-planet-head">
                  <strong>
                    {name(inspectedGraha)} · {sign(inspectedInfo.signIndex)}{' '}
                    {formatDms(inspectedInfo.degreeInSign)}
                  </strong>
                  <SourcePills citations={inspectedGrahaReading.citations} onOpen={openCitation} />
                </div>
                <div className="simple-planet-coords">
                  {ru ? 'Стоит в' : 'Placed in'}{' '}
                  <button
                    type="button"
                    className="simple-inline-link"
                    onClick={() => chooseHouse(inspectedInfo.wholeSignHouse)}
                  >
                    {ru
                      ? `${inspectedInfo.wholeSignHouse}-м доме`
                      : `${formatOrdinalEn(inspectedInfo.wholeSignHouse)} house`}
                  </button>{' '}
                  ({HOUSE_TOPICS[inspectedInfo.wholeSignHouse - 1]![locale]}),{' '}
                  <Term id={`nakshatra.${inspectedInfo.nakshatra.index}`}>
                    {inspectedInfo.nakshatra[locale]}
                  </Term>{' '}
                  ({ru ? 'пада' : 'pada'} {inspectedInfo.pada}).{' '}
                  {formatDignity(inspectedInfo.dignity, locale, 'localized')}.
                </div>
                <div className="simple-explain-stack">
                  <p>
                    <strong>{ru ? 'Символ:' : 'Symbolism:'}</strong>{' '}
                    {inspectedGrahaReading.archetype}
                  </p>
                  <p>
                    <strong>{ru ? 'В этом доме:' : 'In this house:'}</strong>{' '}
                    {inspectedGrahaReading.placementText}
                  </p>
                  {inspectedGrahaReading.roleText && (
                    <p>
                      <strong>{ru ? 'Роль в карте:' : 'Role in chart:'}</strong>{' '}
                      {inspectedGrahaReading.roleText}
                    </p>
                  )}
                  {inspectedRuled.length > 0 && (
                    <p className="simple-muted-line">
                      {ru ? 'Отвечает за сферы:' : 'Governs:'}{' '}
                      {inspectedRuled
                        .map((h) => `${h} (${HOUSE_TOPICS[h - 1]![locale]})`)
                        .join('; ')}
                      .
                    </p>
                  )}
                  {inspectedGrahaReading.nakshatraLine && (
                    <p className="simple-muted-line">{inspectedGrahaReading.nakshatraLine}</p>
                  )}
                  {inspectedGrahaReading.modifiers.length > 0 && (
                    <ul className="simple-mod-list">
                      {inspectedGrahaReading.modifiers.map((mod) => (
                        <li key={mod.code} className={`simple-mod-item tone-${mod.tone}`}>
                          <strong>{mod.label}:</strong> {mod.detail}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeTab === 'now' && (
          <div
            id="simple-panel-now"
            role="tabpanel"
            aria-labelledby="simple-tab-now"
            className="simple-tabpanel"
          >
            {hasNowContent ? (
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
                      <strong>
                        <button
                          type="button"
                          className="simple-inline-link"
                          onClick={() => selectGraha(mahadasha.lord)}
                        >
                          {name(mahadasha.lord)}
                        </button>
                      </strong>
                      <span>
                        {mahadasha.startDate} — {mahadasha.endDate} · {ru ? 'дом' : 'house'}{' '}
                        {chart.grahas[mahadasha.lord].wholeSignHouse} (
                        {HOUSE_TOPICS[chart.grahas[mahadasha.lord].wholeSignHouse - 1]![locale]})
                      </span>
                      {reading.period.mahadasha && (
                        <p className="simple-period-explain">{reading.period.mahadasha.detail}</p>
                      )}
                      {reading.period.mahadasha && (
                        <div className="simple-sources-row">
                          <SourcePills
                            citations={reading.period.mahadasha.citations}
                            onOpen={openCitation}
                          />
                        </div>
                      )}
                    </div>
                    {antardasha && (
                      <div className="simple-period-box">
                        <small>{ru ? 'Подпериод (Антардаша)' : 'Sub-period (Antardasha)'}</small>
                        <strong>
                          <button
                            type="button"
                            className="simple-inline-link"
                            onClick={() => selectGraha(antardasha.lord)}
                          >
                            {name(antardasha.lord)}
                          </button>
                        </strong>
                        <span>
                          {antardasha.startDate} — {antardasha.endDate} · {ru ? 'дом' : 'house'}{' '}
                          {chart.grahas[antardasha.lord].wholeSignHouse} (
                          {HOUSE_TOPICS[chart.grahas[antardasha.lord].wholeSignHouse - 1]![locale]})
                        </span>
                        {reading.period.antardasha && (
                          <p className="simple-period-explain">
                            {reading.period.antardasha.detail}
                          </p>
                        )}
                        {reading.period.antardasha && (
                          <div className="simple-sources-row">
                            <SourcePills
                              citations={reading.period.antardasha.citations}
                              onOpen={openCitation}
                            />
                          </div>
                        )}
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
                            {ru
                              ? 'Лунный ритм дня (Тарабала и Чандрабала)'
                              : 'Daily lunar rhythm (Tarabala & Chandrabala)'}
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
            ) : (
              <section className="panel simple-section">
                <p className="simple-lead" style={{ margin: 0 }}>
                  {ru
                    ? 'Данные о текущем периоде и транзите дня появятся сразу после расчёта карты.'
                    : 'Current period and daily sky data appear once the chart calculation completes.'}
                </p>
              </section>
            )}
          </div>
        )}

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
