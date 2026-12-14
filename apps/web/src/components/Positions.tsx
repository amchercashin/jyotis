import { lazy, Suspense, useState } from 'react';
import {
  ALL_GRAHAS,
  CHARA_KARAKAS,
  CHARA_KARAKAS_8,
  type CharaKaraka,
  RASHIS,
  charaKarakas,
  formatDms,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
  type VargaId,
} from '@jyotish/core';
import { HOUSE_TOPICS, type HouseLookup } from '../data/houseTopics.ts';
import {
  formatDignity,
  formatDignityShortTag,
  formatGrahaName,
  formatPanchadha,
  formatRashiName,
  formatRetroTableBadge,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { TABLE_VIEWS, type TableView } from '../services/uiPrefs.ts';
import { ChunkErrorBoundary } from './ChunkErrorBoundary.tsx';
import { InfoPopover } from './InfoPopover.tsx';
import { Term } from './Term.tsx';
import './positions.css';

const AshtakavargaPanel = lazy(() => import('./AshtakavargaPanel.tsx'));
const HousePanel = lazy(() => import('./HousePanel.tsx'));
const NakshatraPanel = lazy(() => import('./NakshatraPanel.tsx'));
const VargaMatrixPanel = lazy(() => import('./VargaMatrixPanel.tsx'));
const ChakraCentersPanel = lazy(() => import('./ChakraCentersPanel.tsx'));
const ShadbalaPanel = lazy(() => import('./ShadbalaPanel.tsx'));

export interface PositionsControls {
  view: TableView;
  onView: (view: TableView) => void;
  hint: boolean;
  dismiss: () => void;
  onVarga: (id: VargaId, body: CelestialBody) => void;
  houseLookup: HouseLookup;
  corridorMinutes: number;
  changeCorridor: (minutes: number) => void;
  followPlanet: (body: CelestialBody) => void;
  /** Optional filter of sub-tabs to display in pos-nav (used when top-level navigation exposes panels directly). */
  visibleViews?: readonly TableView[];
  /** Hide the internal sub-nav when rendered as a standalone tool panel. */
  hideNav?: boolean;
}

interface Props extends PositionsControls {
  onReloadApp?: () => void;
  chart: FullChartResult;
  locale: Locale;
  terminology: TerminologyStyle;
  retroStyle: RetrogradeStyle;
  selected: CelestialBody | null;
  select: (body: CelestialBody | null) => void;
}

const names: Record<Locale, Record<CharaKaraka, string>> = {
  ru: {
    AK: 'Атма · личность',
    AmK: 'Аматья · дело',
    BK: 'Бхратри · братья и сёстры',
    MK: 'Матри · мать',
    PiK: 'Питри · отец',
    PK: 'Путра · дети',
    GK: 'Гнати · родня',
    DK: 'Дара · партнёр',
  },
  en: {
    AK: 'Atma · self',
    AmK: 'Amatya · work',
    BK: 'Bhratri · siblings',
    MK: 'Matri · mother',
    PiK: 'Pitri · father',
    PK: 'Putra · children',
    GK: 'Jnati · kin',
    DK: 'Dara · partner',
  },
};

const labels = {
  ru: {
    positions: 'Положения',
    shadbala: 'Шадбала',
    details: 'Связи',
    houses: 'Дома',
    vargas: 'Варги',
    chakra: 'Накшатры',
    centers: 'Чакры',
    ashtakavarga: 'Аштакаварга',
    plain: 'Я не астролог',
  },
  en: {
    positions: 'Positions',
    shadbala: 'Shadbala',
    details: 'Links',
    houses: 'Houses',
    vargas: 'Vargas',
    chakra: 'Nakshatras',
    centers: 'Chakras',
    ashtakavarga: 'Ashtakavarga',
    plain: 'Basics',
  },
};

export function Positions({
  view,
  onView,
  onReloadApp,
  hint,
  dismiss,
  onVarga,
  houseLookup,
  corridorMinutes,
  changeCorridor,
  followPlanet,
  visibleViews,
  hideNav = false,
  chart,
  locale,
  terminology,
  retroStyle,
  selected,
  select,
}: Props) {
  const ru = locale === 'ru';
  const [focus, setFocus] = useState<CelestialBody>('Moon');
  const current = selected ?? focus;
  const name = (body: CelestialBody) => formatGrahaName(body, locale, terminology);
  const sign = (i: RashiIndex) => formatRashiName(i, locale, terminology);
  const lord = (i: RashiIndex) => RASHIS[i]!.lord;
  const lagnesh = lord(chart.lagna.signIndex);
  const scheme = chart.config.charaKarakaScheme;
  const order = scheme === 8 ? CHARA_KARAKAS_8 : CHARA_KARAKAS;
  const roles = charaKarakas(chart.grahas, scheme);
  const currentRole = roles[current];
  const houses = (body: CelestialBody) =>
    body === 'Rahu' || body === 'Ketu' ? [] : chart.functionalNature.ruledHouses[body];
  const detailed = view === 'details';
  const g = chart.grahas[current];
  const toggle = (b: CelestialBody) => {
    setFocus(b);
    select(selected === b ? null : b);
  };
  const reloadFallback = onReloadApp ?? (() => window.location.reload());
  const nakshatraGuide = ru
    ? 'Нажмите номер или используйте стрелки. В закрашенных секторах есть грахи или лагна, контур отмечает выбранную накшатру.'
    : 'Select a number or use arrow keys. Filled sectors contain a graha or the ascendant. The outline marks your selection.';
  const legend = ru ? 'Как читать таблицу' : 'Reading the table';
  const navViews = visibleViews ?? TABLE_VIEWS;

  const renderTableHelpPopover = () => (
    <InfoPopover title={legend} ariaLabel={legend} align="right" width={365}>
      <p>
        {ru
          ? 'Выберите строку, чтобы увидеть планету на картах и открыть её разбор. Дом отсчитывается от лагны D-1. В скобках после накшатры указана пада (четверть).'
          : 'Select a row to locate a planet on the charts and inspect it. Houses count from the D-1 ascendant. The number after each nakshatra is its quarter (pada).'}
      </p>
      <p>
        {ru
          ? 'Зелёный — сильное положение, красный — ослабление или особое условие. ▫ — один знак в D-1 и D-9, ^ — сожжение, S — стоянка, * — смена дома в Чалите, Ганд. — ганданта.'
          : 'Green marks strength, red marks debility or a special condition. ▫ same sign in D-1 and D-9, ^ combustion, S stationary, * shifted house in Chalit, Gand. gandanta.'}{' '}
        {formatRetroTableBadge(retroStyle)} — {ru ? 'ретроградность' : 'retrograde'}.
      </p>
      <p>
        {(['exalted', 'moolatrikona', 'own', 'debilitated'] as const)
          .map((value) =>
            [
              formatDignityShortTag(value, locale, terminology)?.text,
              formatDignity(value, locale, 'localized').replace(/ [↑↓]$/, ''),
            ].join(' — '),
          )
          .join(' · ')}
      </p>
      <p>
        {ru
          ? 'В таблице «Связи» столбец «Связь» показывает отношение грахи к управителю её знака (диспозитору). Для узлов и собственного знака оно не вычисляется. Скорость в градусах за сутки доступна и в разборе грахи.'
          : 'In Links, relation is the graha’s attitude to its sign lord (dispositor). It is omitted for nodes and a planet in its own sign. Daily speed is also shown in the planet panel.'}
      </p>
      <strong>
        {ru ? 'Чара-караки' : 'Chara karakas'} · {scheme}
      </strong>
      <p>
        {scheme === 8
          ? ru
            ? 'По убыванию градуса в знаке. Для Раху берём 30° минус его градус. Кету исключён.'
            : 'Descending degrees in the sign. Rahu counts back from 30°. Ketu is excluded.'
          : ru
            ? 'По убыванию градуса в знаке, без Раху и Кету.'
            : 'Descending degrees in the sign, excluding both nodes.'}{' '}
        {ru ? 'При точном равенстве роль оставляем пустой.' : 'Exact ties remain unassigned.'}
      </p>
      {order.map((k) => (
        <div key={k}>
          {k} — {names[locale][k]}
        </div>
      ))}
    </InfoPopover>
  );

  const renderNakshatraHelpPopover = () => (
    <InfoPopover
      align="right"
      title={ru ? 'Накшатра-чакра' : 'Nakshatra chakra'}
      ariaLabel={ru ? 'Как читать круг накшатр' : 'Reading the nakshatra wheel'}
    >
      <p>{nakshatraGuide}</p>
      <p>
        {ru
          ? 'В центре даны долготы от 0° Овна. В таблице каждая четверть (пада) занимает 3°20′ в знаке D-1 и соответствует одному знаку D-9. Правая граница относится к следующей паде. Выбор планеты в строке открывает её разбор.'
          : 'The centre counts from 0° Aries. Each quarter (pada) spans 3°20′ within a D-1 sign and maps to one D-9 sign. The right endpoint belongs to the next quarter. Select a planet in the table to inspect it.'}
      </p>
    </InfoPopover>
  );

  return (
    <div className="positions">
      {!hideNav && (
        <div className="pos-nav" role="group" aria-label={ru ? 'Вид таблицы' : 'Table view'}>
          {navViews.map((v) => (
            <button type="button" key={v} aria-pressed={view === v} onClick={() => onView(v)}>
              {labels[locale][v]}
            </button>
          ))}
          {(view === 'positions' || detailed) && renderTableHelpPopover()}
          {view === 'chakra' && renderNakshatraHelpPopover()}
        </div>
      )}
      {hideNav && view === 'chakra' && (
        <div className="pos-line" style={{ justifyContent: 'space-between' }}>
          <strong>{ru ? 'Круг 27 накшатр и пады' : '27 Nakshatras & padas'}</strong>
          {renderNakshatraHelpPopover()}
        </div>
      )}
      {hint && view === 'chakra' && (
        <div className="pos-hint">
          <span>
            {nakshatraGuide} {ru ? 'Справка в ⓘ.' : 'See ⓘ for details.'}
          </span>
          <button type="button" onClick={dismiss}>
            {ru ? 'Понятно' : 'Got it'}
          </button>
        </div>
      )}
      {hint && (view === 'positions' || detailed) && (
        <div className="pos-hint">
          <span>
            {ru
              ? 'Строка открывает разбор, подчёркнутый термин — справку. Обозначения — в ⓘ.'
              : 'Select a row to inspect a planet or an underlined term for help. Symbols are in ⓘ.'}
          </span>
          <button type="button" onClick={dismiss}>
            {ru ? 'Понятно' : 'Got it'}
          </button>
        </div>
      )}
      {(view === 'positions' || detailed) && (
        <>
          <div className="table-wrap tabular" key={view}>
            <table
              aria-label={
                detailed
                  ? ru
                    ? 'Связи и управление'
                    : 'Relationships and rulers'
                  : labels[locale].positions
              }
              className={
                detailed ? 'data-table pos-table expanded' : 'data-table pos-table compact'
              }
            >
              <thead>
                <tr>
                  <th>
                    <Term id="concept.graha">{ru ? 'Граха' : 'Graha'}</Term>
                  </th>
                  {detailed && (
                    <>
                      <th>
                        <Term id="concept.chara_karakas">
                          {ru ? 'Карака' : 'Karaka'} · {scheme}
                        </Term>
                      </th>
                      <th>
                        <Term id="concept.nakshatra_lord">
                          {ru ? 'Упр. накшатры' : 'Star lord'}
                        </Term>
                      </th>
                      <th>
                        <Term id="concept.dispositor">{ru ? 'Диспозитор' : 'Dispositor'}</Term>
                      </th>
                      <th>
                        <Term id="concept.panchadha_maitri">{ru ? 'Связь' : 'Relation'}</Term>
                      </th>
                      <th>
                        <Term id="concept.house_lordship">{ru ? 'Владеет' : 'Rules'}</Term>
                      </th>
                      <th>
                        <Term id="concept.bhava_chalit">{ru ? 'Чалит' : 'Chalit'}</Term>
                      </th>
                      <th>
                        <Term id="chart.D10">D-10</Term>
                      </th>
                      <th>
                        <Term id="concept.graha_speed">{ru ? '°/сут' : '°/day'}</Term>
                      </th>
                    </>
                  )}
                  {!detailed && (
                    <>
                      <th>
                        <Term id="chart.D1">{ru ? 'Знак' : 'Sign'}</Term>
                      </th>
                      <th>{ru ? 'Градусы' : 'Degree'}</th>
                      <th>
                        <Term id="concept.bhava">{ru ? 'Дом' : 'House'}</Term>
                      </th>
                      <th>
                        <Term id="concept.nakshatra">{ru ? 'Накшатра' : 'Nakshatra'}</Term> ·{' '}
                        <Term id="concept.pada">{ru ? 'пада' : 'pada'}</Term>
                      </th>
                      <th>
                        <Term id="chart.D9">D-9</Term>
                      </th>
                      <th>
                        <Term id="concept.dignity">{ru ? 'Статус' : 'Status'}</Term>
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                <tr className="pos-asc">
                  <td>
                    <Term id="concept.lagna">{ru ? 'Лагна' : 'Lagna'}</Term>
                  </td>
                  {detailed && (
                    <>
                      <td>—</td>
                      <td>{name(chart.lagna.nakshatra.lord)}</td>
                      <td>{name(lagnesh)}</td>
                      <td>—</td>
                      <td>—</td>
                      <td>1</td>
                      <td>{sign(chart.vargas.D10.lagnaSign)}</td>
                      <td>—</td>
                    </>
                  )}
                  {!detailed && (
                    <>
                      <td>{sign(chart.lagna.signIndex)}</td>
                      <td>{formatDms(chart.lagna.degreeInSign)}</td>
                      <td>1</td>
                      <td>
                        {chart.lagna.nakshatra[locale]} ({chart.lagna.pada})
                      </td>
                      <td>{sign(chart.vargas.D9.lagnaSign)}</td>
                      <td>
                        {chart.lagna.isVargottama ? '▫ ' : ''}
                        {chart.lagna.isGandanta ? (ru ? 'Ганд.' : 'Gand.') : ''}
                      </td>
                    </>
                  )}
                </tr>
                {ALL_GRAHAS.map((body) => {
                  const item = chart.grahas[body];
                  const d = lord(item.signIndex);
                  const role = roles[body];
                  const ch = chart.chalit.grahaChalitHouse[body];
                  const node = body === 'Rahu' || body === 'Ketu';
                  const status = formatDignityShortTag(item.dignity, locale, terminology);
                  const dignity = formatDignity(item.dignity, locale, terminology);
                  return (
                    <tr
                      key={body}
                      className={selected === body ? 'selected' : ''}
                      aria-selected={selected === body}
                      tabIndex={0}
                      onClick={() => toggle(body)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          toggle(body);
                        }
                      }}
                    >
                      <td>
                        <strong>{name(body)}</strong>
                      </td>
                      {detailed && (
                        <>
                          <td title={role ? names[locale][role] : undefined}>{role ?? '—'}</td>
                          <td>{name(item.nakshatra.lord)}</td>
                          <td>{name(d)}</td>
                          <td>
                            {node || body === d
                              ? '—'
                              : formatPanchadha(
                                  chart.panchadhaMaitri[body][d as SevenGraha],
                                  locale,
                                  terminology,
                                )}
                          </td>
                          <td>{houses(body).join(', ') || '—'}</td>
                          <td>
                            {ch}
                            {ch !== item.wholeSignHouse ? '*' : ''}
                          </td>
                          <td>{sign(chart.vargas.D10.grahas[body].signIndex)}</td>
                          <td>{item.speedLon.toFixed(4)}</td>
                        </>
                      )}
                      {!detailed && (
                        <>
                          <td>{sign(item.signIndex)}</td>
                          <td>{formatDms(item.degreeInSign)}</td>
                          <td>{item.wholeSignHouse}</td>
                          <td>
                            {item.nakshatra[locale]} ({item.pada})
                          </td>
                          <td>{sign(chart.vargas.D9.grahas[body].signIndex)}</td>
                          <td>
                            {status && (
                              <span className={`badge ${status.tone}`} title={dignity}>
                                <span className="pos-full">{dignity}</span>
                                <span className="pos-short" aria-hidden="true">
                                  {status.text}
                                </span>
                              </span>
                            )}
                            {item.isVargottama && (
                              <span
                                className="badge benefic"
                                title={ru ? 'Варготтама' : 'Vargottama'}
                              >
                                ▫
                              </span>
                            )}
                            {item.isRetrograde && !node && (
                              <span className="badge" title={ru ? 'Ретроградность' : 'Retrograde'}>
                                {formatRetroTableBadge(retroStyle)}
                              </span>
                            )}
                            {item.isStationary && (
                              <span className="badge warn" title={ru ? 'Стоянка' : 'Stationary'}>
                                S
                              </span>
                            )}
                            {item.isCombust && (
                              <span className="badge malefic" title={ru ? 'Сожжение' : 'Combust'}>
                                ^
                              </span>
                            )}
                            {item.isGandanta && (
                              <span className="badge malefic" title={ru ? 'Ганданта' : 'Gandanta'}>
                                {ru ? 'Ганд.' : 'Gand.'}
                              </span>
                            )}
                          </td>
                        </>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {selected && (
            <div className="pos-summary">
              <strong>{name(current)}</strong> · {ru ? 'дом' : 'house'} {g.wholeSignHouse} (
              {HOUSE_TOPICS[g.wholeSignHouse - 1]![locale]})
              {houses(current).length > 0 && (
                <>
                  {' '}
                  · <Term id="concept.house_lordship">{ru ? 'управляет домами' : 'rules'}</Term>{' '}
                  {houses(current).join(', ')}
                </>
              )}
              . <Term id="concept.dispositor">{ru ? 'Диспозитор' : 'Dispositor'}</Term> —{' '}
              {name(lord(g.signIndex))} ({ru ? 'дом' : 'house'}{' '}
              {chart.grahas[lord(g.signIndex)].wholeSignHouse}).{' '}
              <Term id={`nakshatra.${g.nakshatra.index}`}>{g.nakshatra[locale]}</Term> ·{' '}
              {ru ? 'управитель' : 'lord'} {name(g.nakshatra.lord)}.
              {currentRole && (
                <>
                  {' '}
                  {currentRole} — {names[locale][currentRole]}.
                </>
              )}
            </div>
          )}
        </>
      )}
      {view === 'vargas' && (
        <ChunkErrorBoundary locale={locale} onReloadApp={reloadFallback}>
          <Suspense fallback={<p role="status">{ru ? 'Загрузка варг…' : 'Loading vargas…'}</p>}>
            <VargaMatrixPanel
              chart={chart}
              current={current}
              locale={locale}
              terminology={terminology}
              corridorMinutes={corridorMinutes}
              changeCorridor={changeCorridor}
              onSelectPlanet={(b) => {
                setFocus(b);
                followPlanet(b);
              }}
              onVarga={onVarga}
              hint={hint}
              dismiss={dismiss}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}
      {view === 'houses' && (
        <ChunkErrorBoundary locale={locale} onReloadApp={reloadFallback}>
          <Suspense fallback={<p role="status">{ru ? 'Загрузка домов…' : 'Loading houses…'}</p>}>
            <HousePanel
              chart={chart}
              locale={locale}
              terminology={terminology}
              hint={hint}
              dismiss={dismiss}
              lookup={houseLookup}
              selected={selected}
              inspect={select}
              follow={followPlanet}
              onVarga={onVarga}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}
      {view === 'ashtakavarga' && (
        <ChunkErrorBoundary locale={locale} onReloadApp={reloadFallback}>
          <Suspense
            fallback={<p role="status">{ru ? 'Загрузка аштакаварги…' : 'Loading ashtakavarga…'}</p>}
          >
            <AshtakavargaPanel
              chart={chart}
              locale={locale}
              terminology={terminology}
              hint={hint}
              dismiss={dismiss}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}
      {view === 'shadbala' && (
        <ChunkErrorBoundary locale={locale} onReloadApp={reloadFallback}>
          <Suspense
            fallback={<p role="status">{ru ? 'Расчёт Шадбалы…' : 'Calculating Shadbala…'}</p>}
          >
            <ShadbalaPanel
              chart={chart}
              locale={locale}
              terminology={terminology}
              selected={selected}
              select={select}
              hint={hint}
              dismiss={dismiss}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}
      {view === 'centers' && (
        <ChunkErrorBoundary locale={locale} onReloadApp={reloadFallback}>
          <Suspense fallback={<p role="status">{ru ? 'Загрузка…' : 'Loading…'}</p>}>
            <ChakraCentersPanel
              chart={chart}
              locale={locale}
              terminology={terminology}
              selected={selected}
              onToggle={toggle}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}
      {view === 'chakra' && (
        <ChunkErrorBoundary locale={locale} onReloadApp={reloadFallback}>
          <Suspense
            fallback={<p role="status">{ru ? 'Загрузка накшатр…' : 'Loading nakshatras…'}</p>}
          >
            <NakshatraPanel
              key={`${chart.jdUt}/${chart.lagna.longitude}`}
              chart={chart}
              current={current}
              locale={locale}
              terminology={terminology}
              follow={(body) => {
                setFocus(body);
                followPlanet(body);
              }}
              inspect={toggle}
            />
          </Suspense>
        </ChunkErrorBoundary>
      )}
      {view === 'plain' && (
        <div className="plain-reading">
          <p>
            {ru
              ? 'Начните с трёх ориентиров. Дома — это двенадцать областей карты. У каждого знака есть планета-управитель.'
              : 'Start with three reference points. Houses are twelve areas of the chart. Each sign has a ruling planet.'}
          </p>
          <h3>
            <Term id="concept.lagna">{ru ? 'Восходящий знак' : 'Rising sign'}</Term> ·{' '}
            {sign(chart.lagna.signIndex)}
          </h3>
          <p>
            {ru
              ? 'Этот знак восходил на востоке в момент рождения. С него начинается отсчёт домов.'
              : 'This sign rose in the east at birth. It marks the first house.'}
          </p>
          <h3>
            {ru ? 'Управитель первого дома' : 'First house ruler'} · {name(lagnesh)}
          </h3>
          <p>
            {ru
              ? 'Его положение связывает первый дом с темой'
              : 'Its position links the first house to'}{' '}
            «{HOUSE_TOPICS[chart.grahas[lagnesh].wholeSignHouse - 1]![locale]}» (
            {ru ? 'дом' : 'house'} {chart.grahas[lagnesh].wholeSignHouse}).
          </p>
          <h3>
            {name('Moon')} · {sign(chart.grahas.Moon.signIndex)}
          </h3>
          <p>
            {ru
              ? 'Лунный путь делят на 27 участков. При рождении Луна находилась на участке'
              : 'The lunar path has 27 sectors. At birth the Moon occupied'}{' '}
            <Term id={`nakshatra.${chart.grahas.Moon.nakshatra.index}`}>
              {chart.grahas.Moon.nakshatra[locale]}
            </Term>
            .{' '}
            {ru
              ? 'От него отсчитывают периоды Вимшоттари.'
              : 'This sets the starting point for Vimshottari periods.'}
          </p>
          <p>
            {ru
              ? 'Темы домов отражают традиционный способ чтения карты.'
              : 'House themes reflect a traditional way of reading the chart.'}
          </p>
          <button
            type="button"
            className="btn"
            onClick={() => {
              houseLookup.onChange(chart.grahas[lagnesh].wholeSignHouse);
              onView('houses');
            }}
          >
            {ru ? 'Посмотреть темы всех 12 домов' : 'Explore all 12 house themes'}
          </button>
        </div>
      )}
    </div>
  );
}
