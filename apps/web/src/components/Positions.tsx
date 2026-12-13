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
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
  type VargaId,
} from '@jyotish/core';
import {
  formatDignity,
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
        if (selected) select(null);
      }}
    >
      {ALL_GRAHAS.map((b) => (
        <option key={b} value={b}>
          {name(b)}
        </option>
      ))}
    </select>
  );
  const legend = ru ? 'Как читать таблицу' : 'Reading the table';
  return (
    <div className="positions">
      <div className="pos-nav">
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
          <strong>{ru ? 'Чара-караки' : 'Chara karakas'} · {scheme}</strong>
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
      </div>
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
          {detailed && (
            <div className="pos-scroll">
              {ru
                ? 'Прокрутите вправо к координатам и статусам →'
                : 'Scroll right for coordinates and status →'}
            </div>
          )}
          <div className="table-wrap tabular" key={view}>
            <table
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
                        <Term id="concept.chara_karakas">{ru ? 'Карака' : 'Karaka'} · {scheme}</Term>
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
                        <Term id="concept.panchadha_maitri">
                          {ru ? 'К диспозитору' : 'To lord'}
                        </Term>
                      </th>
                      <th>
                        <Term id="concept.house_lordship">
                          {ru ? 'Упр. домами' : 'Rules houses'}
                        </Term>
                      </th>
                      <th>
                        <Term id="concept.bhava_chalit">{ru ? 'Чалит' : 'Chalit'}</Term>
                      </th>
                      <th>
                        <Term id="chart.D10">D-10</Term>
                      </th>
                      <th>
                        <Term id="concept.graha_speed">{ru ? '°/сутки' : '°/day'}</Term>
                      </th>
                    </>
                  )}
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
                </tr>
                {ALL_GRAHAS.map((body) => {
                  const item = chart.grahas[body],
                    d = lord(item.signIndex),
                    role = roles[body],
                    ch = chart.chalit.grahaChalitHouse[body];
                  const node = body === 'Rahu' || body === 'Ketu';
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
                      <td>{sign(item.signIndex)}</td>
                      <td>{formatDms(item.degreeInSign)}</td>
                      <td>{item.wholeSignHouse}</td>
                      <td>
                        {item.nakshatra[locale]} ({item.pada})
                      </td>
                      <td>{sign(chart.vargas.D9.grahas[body].signIndex)}</td>
                      <td>
                        {item.dignity !== 'neutral' && (
                          <span
                            className={
                              'badge ' + (item.dignity === 'debilitated' ? 'malefic' : 'benefic')
                            }
                          >
                            {formatDignity(item.dignity, locale, terminology)}
                          </span>
                        )}
                        {item.isVargottama && <span className="badge benefic">▫</span>}
                        {item.isRetrograde && !node && (
                          <span className="badge">{formatRetroTableBadge(retroStyle)}</span>
                        )}
                        {item.isStationary && <span className="badge warn">S</span>}
                        {item.isCombust && <span className="badge malefic">^</span>}
                        {item.isGandanta && (
                          <span className="badge malefic">{ru ? 'Ганд.' : 'Gand.'}</span>
                        )}
                      </td>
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
          <div className="pos-line">
            {chooser}
            <span>
              {ru ? 'Выберите карту для просмотра в сетке' : 'Open a division in the chart grid'}
            </span>
          </div>
          <div className="varga-list">
            {SHODASHAVARGAS.map((v) => {
              const data = chart.vargas[v.id],
                i = data.grahas[current].signIndex;
              return (
                <button type="button" key={v.id} onClick={() => onVarga(v.id)}>
                  <b>
                    D-{v.division} · {v[locale]}
                  </b>
                  <span>{ru ? v.domainRu : v.domainEn}</span>
                  <span>
                    {ru ? 'Лагна' : 'Asc'} · {sign(data.lagnaSign)}
                  </span>
                  <strong>
                    {name(current)} · {sign(i)} · {ru ? 'дом' : 'H'}{' '}
                    {((i - data.lagnaSign + 12) % 12) + 1}
                  </strong>
                </button>
              );
            })}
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
            <p>
              {ru
                ? 'Выберите одну из 27 накшатр по часовой стрелке от Ашвини. Заливка отмечает занятые, контур — выбранную. В скобках указана пада.'
                : 'Select a mansion clockwise from Ashwini. Filled circles have grahas, the outline marks the selection. Parentheses show padas.'}
            </p>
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
