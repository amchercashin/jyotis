import { useState } from 'react';
import {
  ALL_GRAHAS,
  CHARA_KARAKAS,
  CHARA_KARAKAS_8,
  type CharaKaraka,
  NAKSHATRAS,
  RASHIS,
  SHODASHAVARGAS,
  charaKarakas,
  formatDms,
  formatSignedNearest,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
  type VargaId,
} from '@jyotish/core';
import {
  formatDignity,
  formatDignityShortTag,
  formatGrahaName,
  formatRashiName,
  formatRetroTableBadge,
  formatPanchadha,
  type Locale,
  type TerminologyStyle,
  type RetrogradeStyle,
} from '../i18n/terms.ts';
import { TABLE_VIEWS, type TableView } from '../services/uiPrefs.ts';
import { Term } from './Term.tsx';
import { InfoPopover } from './InfoPopover.tsx';
import './positions.css';

export interface PositionsControls {
  view: TableView;
  onView: (view: TableView) => void;
  hint: boolean;
  dismiss: () => void;
  onVarga: (id: VargaId) => void;
  corridorMinutes: number;
  changeCorridor: (minutes: number) => void;
  followPlanet: (body: CelestialBody) => void;
}
interface Props extends PositionsControls {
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
    details: 'Подробно',
    vargas: 'Варги',
    chakra: 'Накшатры',
    centers: 'Чакры',
    plain: 'Я не астролог',
  },
  en: {
    positions: 'Positions',
    details: 'Details',
    vargas: 'Vargas',
    chakra: 'Nakshatras',
    centers: 'Chakras',
    plain: 'Plain language',
  },
};
const themes = {
  ru: [
    'личность',
    'ресурсы и речь',
    'усилия и общение',
    'дом и семья',
    'дети и творчество',
    'служение и споры',
    'партнёрство',
    'перемены',
    'наставники',
    'профессия',
    'доходы и связи',
    'расходы и уединение',
  ],
  en: [
    'self',
    'resources and speech',
    'effort and communication',
    'home and family',
    'children and creativity',
    'service and conflict',
    'partnership',
    'change',
    'mentors',
    'profession',
    'gains and networks',
    'expenses and solitude',
  ],
};
export function Positions({
  view,
  onView,
  hint,
  dismiss,
  onVarga,
  corridorMinutes,
  changeCorridor,
  followPlanet,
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
  const [star, setStar] = useState<number | null>(null);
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
  const starIndex = star ?? g.nakshatra.index;
  const nak = NAKSHATRAS[starIndex]!;
  const occupants = ALL_GRAHAS.filter((b) => chart.grahas[b].nakshatra.index === starIndex);
  const toggle = (b: CelestialBody) => {
    setFocus(b);
    setStar(null);
    select(selected === b ? null : b);
  };
  const chooser = (
    <select
      className="pos-select"
      aria-label={ru ? 'Планета для разбора' : 'Planet to inspect'}
      value={current}
      onChange={(e) => {
        const b = e.target.value as CelestialBody;
        setFocus(b);
        setStar(null);
        followPlanet(b);
      }}
    >
      {ALL_GRAHAS.map((b) => (
        <option key={b} value={b}>
          {name(b)}
        </option>
      ))}
    </select>
  );
  const nakshatraGuide = ru
    ? 'От Ашвини по часовой стрелке. Заливка отмечает занятые накшатры, контур — выбранную. В скобках указана пада.'
    : 'Clockwise from Ashwini. A fill marks occupied nakshatras, the outline marks your selection. Numbers in parentheses are padas.';
  const vargaGuide = ru
    ? 'Строка открывает карту. В последнем столбце ближайшая смена лагны раньше (−) или позже (+). Прочерк означает, что в выбранном интервале смены нет.'
    : 'Select a row to open a chart. The last column shows the closest ascendant change earlier (−) or later (+). A dash means no change within the interval.';
  const legend = ru ? 'Как читать таблицу' : 'Reading the table';
  return (
    <div className="positions">
      <div className="pos-nav" role="group" aria-label={ru ? 'Вид таблицы' : 'Table view'}>
        {TABLE_VIEWS.map((v) => (
          <button
            type="button"
            key={v}
            aria-pressed={view === v}
            onClick={() => {
              onView(v);
              setStar(null);
            }}
          >
            {labels[locale][v]}
          </button>
        ))}
        {(view === 'positions' || detailed) && (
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
                ? 'В «Подробно» связь показывает отношение грахи к управителю её знака (диспозитору). Для узлов и собственного знака оно не вычисляется. Скорость в градусах за сутки доступна и в разборе грахи.'
                : 'In Details, relation is the graha’s attitude to its sign lord (dispositor). It is omitted for nodes and a planet in its own sign. Daily speed is also shown in the planet panel.'}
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
        )}
        {view === 'vargas' && (
          <InfoPopover
            align="right"
            width={355}
            title={ru ? 'Лагна в варгах' : 'Varga ascendants'}
            ariaLabel={ru ? 'Как читать варги' : 'Reading vargas'}
          >
            <p>{vargaGuide}</p>
            <p>
              {ru
                ? 'Открытые карты остаются на месте. Для новой используется четвёртое окно. Погрешность связана с проверкой устойчивости вверху и не меняет время рождения. Знак планеты рассчитан на исходное время.'
                : 'Open charts keep their slots. A new chart uses slot 4. This interval is shared with the stability indicator. Planet signs use the original birth time, which stays unchanged.'}
            </p>
            {SHODASHAVARGAS.map((v) => (
              <div key={v.id}>
                <b>
                  D-{v.division} · {v[locale]}
                </b>{' '}
                — {ru ? v.domainRu : v.domainEn}
              </div>
            ))}
          </InfoPopover>
        )}
        {view === 'chakra' && (
          <InfoPopover
            align="right"
            title={ru ? 'Накшатра-чакра' : 'Nakshatra chakra'}
            ariaLabel={ru ? 'Как читать круг накшатр' : 'Reading the nakshatra wheel'}
          >
            <p>{nakshatraGuide}</p>
            <p>
              {ru
                ? 'Границы указаны от 0° Овна. Выберите номер для просмотра участка или планету, чтобы перейти к её накшатре.'
                : 'Angles start at 0° Aries. Select a number to inspect that sector or a planet to locate its nakshatra.'}
            </p>
          </InfoPopover>
        )}
      </div>
      {hint && (view === 'vargas' || view === 'chakra') && (
        <div className="pos-hint">
          <span>
            {view === 'vargas' ? vargaGuide : nakshatraGuide}{' '}
            {ru ? 'Справка в ⓘ.' : 'See ⓘ for details.'}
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
                  const item = chart.grahas[body],
                    d = lord(item.signIndex),
                    role = roles[body],
                    ch = chart.chalit.grahaChalitHouse[body];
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
                              <span
                                className={'badge ' + status.tone}
                                title={dignity}
                                aria-label={dignity}
                              >
                                <span className="pos-full">{dignity}</span>
                                <span className="pos-short">{status.text}</span>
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
              {themes[locale][g.wholeSignHouse - 1]})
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
        <>
          <div className="pos-line varga-controls">
            {chooser}
            <label>
              {ru ? 'Допуск' : 'Tolerance'}
              <select
                aria-label={ru ? 'Время рождения' : 'Birth time'}
                title={ru ? 'Допуск для времени рождения' : 'Birth time tolerance'}
                className="pos-select"
                value={corridorMinutes}
                onChange={(e) => changeCorridor(Number(e.target.value))}
              >
                {[2, 5, 15].map((m) => (
                  <option key={m} value={m}>
                    ±{m} {ru ? 'мин' : 'min'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="table-wrap tabular">
            <table className="data-table varga-table">
              <thead>
                <tr>
                  <th>{ru ? 'Карта' : 'Chart'}</th>
                  <th className="varga-topic">{ru ? 'Тема' : 'Topic'}</th>
                  <th>
                    <Term id="concept.lagna">{ru ? 'Лагна' : 'Asc'}</Term>
                  </th>
                  <th>{name(current)}</th>
                  <th>{ru ? 'Дом' : 'House'}</th>
                  <th>{ru ? 'Смена лагны' : 'Asc shift'}</th>
                </tr>
              </thead>
              <tbody>
                {SHODASHAVARGAS.map((v) => {
                  const data = chart.vargas[v.id];
                  const planet = data.grahas[current];
                  const w = chart.sensitivity.vargaLagna?.[v.id];
                  const measured = w && w.maxSearchMin >= corridorMinutes;
                  const shift =
                    measured && w.nearestMinutes !== null && w.nearestMinutes <= corridorMinutes
                      ? formatSignedNearest(w, locale)
                      : null;
                  const domain = ru ? v.domainRu : v.domainEn;
                  const label = 'D-' + v.division + ' · ' + v[locale];
                  return (
                    <tr key={v.id} onClick={() => onVarga(v.id)} title={label + ' · ' + domain}>
                      <td>
                        <button type="button" aria-label={(ru ? 'Открыть ' : 'Open ') + label}>
                          <b>D-{v.division}</b>
                          <span>{v.id === 'D1' && ru ? 'Раши' : v[locale]}</span>
                        </button>
                      </td>
                      <td className="varga-topic">{domain}</td>
                      <td>{sign(data.lagnaSign)}</td>
                      <td>{sign(planet.signIndex)}</td>
                      <td>{planet.house}</td>
                      <td className={shift ? 'varga-change' : 'varga-holds'}>
                        {measured ? (shift ?? '—') : ru ? 'нет данных' : 'n/a'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
      {view === 'centers' && (
        <div className="centers">
          <div className="pos-line">
            <strong>{ru ? 'Планеты на чакрах · D-1' : 'Planets by chakra · D-1'}</strong>
            <InfoPopover
              title={ru ? 'Как сгруппированы знаки' : 'Sign groups'}
              ariaLabel={ru ? 'Метод расчёта чакр' : 'Chakra method'}
            >
              <p>
                {ru
                  ? 'Два знака одного управителя образуют пару. Рак и Лев относятся к светилам. В строках показаны грахи в этих знаках по D-1, включая узлы. Это символическая классификация.'
                  : 'Signs with a common lord form a pair. Cancer and Leo pair the luminaries. Each row lists the D-1 grahas in those signs, including nodes. This is a symbolic classification.'}
              </p>
            </InfoPopover>
          </div>
          <table className="data-table">
            <thead>
              <tr>
                <th>{ru ? 'Чакра' : 'Chakra'}</th>
                <th>{ru ? 'Знаки' : 'Signs'}</th>
                <th>{ru ? 'Грахи' : 'Grahas'}</th>
              </tr>
            </thead>
            <tbody>
              {(
                [
                  [4, 3],
                  [5, 2],
                  [6, 1],
                  [7, 0],
                  [8, 11],
                  [9, 10],
                ] as const
              ).map(([a, b], idx) => {
                const bodies = ALL_GRAHAS.filter((body) =>
                  [a, b].some((i) => chart.grahas[body].signIndex === i),
                );
                return (
                  <tr key={a}>
                    <td>{6 - idx}</td>
                    <td>
                      {sign(a)}, {sign(b)}
                    </td>
                    <td>
                      {bodies.length
                        ? bodies.map((body) => (
                            <button
                              type="button"
                              key={body}
                              className="btn"
                              aria-pressed={selected === body}
                              onClick={() => toggle(body)}
                            >
                              {name(body)}
                            </button>
                          ))
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {view === 'chakra' && (
        <>
          <div className="pos-line">
            {chooser}
            <span>
              {g.nakshatra[locale]} · <Term id="concept.pada">{ru ? 'пада' : 'pada'}</Term> {g.pada}{' '}
              · D-9 {sign(chart.vargas.D9.grahas[current].signIndex)}
            </span>
          </div>
          <div className="star-wheel">
            <div className="star-ring">
              {NAKSHATRAS.map((n) => {
                const angle = (n.index * 2 * Math.PI) / 27;
                const count = ALL_GRAHAS.filter(
                  (b) => chart.grahas[b].nakshatra.index === n.index,
                ).length;
                return (
                  <button
                    key={n.index}
                    type="button"
                    style={{
                      left: 50 + 44 * Math.sin(angle) + '%',
                      top: 50 - 44 * Math.cos(angle) + '%',
                    }}
                    title={n[locale]}
                    aria-label={n[locale]}
                    aria-pressed={starIndex === n.index}
                    className={count ? 'occupied' : ''}
                    onClick={() => setStar(n.index)}
                  >
                    {n.number}
                  </button>
                );
              })}
              <div className="star-center">
                <small>
                  {ru ? 'Накшатра-чакра' : 'Nakshatra chakra'} · {nak.number}/27
                </small>
                <strong>
                  <Term key={nak.index} id={`nakshatra.${nak.index}`}>
                    {nak[locale]}
                  </Term>
                </strong>
                <span>
                  {formatDms((nak.index * 40) / 3)} – {formatDms((nak.number * 40) / 3)}
                </span>
                <span>
                  <Term id="concept.nakshatra_lord">{ru ? 'Управитель' : 'Lord'}</Term> ·{' '}
                  {name(nak.lord)}
                </span>
                <span>
                  {occupants.map((b) => name(b) + ' (' + chart.grahas[b].pada + ')').join(' · ') ||
                    (ru ? 'Нет грах' : 'No grahas')}
                </span>
              </div>
            </div>
          </div>
        </>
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
            «{themes[locale][chart.grahas[lagnesh].wholeSignHouse - 1]}» ({ru ? 'дом' : 'house'}{' '}
            {chart.grahas[lagnesh].wholeSignHouse}).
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
              ? 'Темы домов — традиционная интерпретация, а не предсказание событий.'
              : 'House themes are traditional interpretations, not predictions.'}
          </p>
        </div>
      )}
    </div>
  );
}
