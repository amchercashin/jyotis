import { useRef } from 'react';
import {
  ALL_GRAHAS,
  RASHIS,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  type VargaId,
} from '@jyotish/core';
import { castsFullAspect } from '@jyotish/rules/aspects';
import {
  formatGrahaName,
  formatGrahaShort,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';
import { Term } from './Term.tsx';
import { useTermContext } from './TermContext.tsx';
import './houses.css';

// Short subject headings follow BPHS 11.2–13. Optional shortcuts are editorial
// routes by subject, not an equivalence between a house number and a division.
export const HOUSE_TOPICS: readonly { ru: string; en: string; chart?: VargaId }[] = [
  { ru: 'тело и характер', en: 'body and character' },
  { ru: 'семья и накопления', en: 'family and savings', chart: 'D2' },
  { ru: 'братья и сёстры', en: 'siblings', chart: 'D3' },
  { ru: 'жильё и земля', en: 'home and land', chart: 'D4' },
  { ru: 'дети и знания', en: 'children and learning', chart: 'D7' },
  { ru: 'противники', en: 'adversaries' },
  { ru: 'брак и торговля', en: 'marriage and trade' },
  { ru: 'наследство', en: 'inheritance' },
  { ru: 'удача и дхарма', en: 'fortune and dharma' },
  { ru: 'профессия и статус', en: 'career and status', chart: 'D10' },
  { ru: 'доходы', en: 'gains' },
  { ru: 'расходы и потери', en: 'expenses and losses' },
];

export interface HouseLookup {
  value: number | null;
  onChange: (house: number) => void;
}

interface Props {
  chart: FullChartResult;
  locale: Locale;
  terminology: TerminologyStyle;
  selected: CelestialBody | null;
  lookup: HouseLookup;
  inspect: (body: CelestialBody) => void;
  follow: (body: CelestialBody) => void;
  onVarga: (id: VargaId, body: CelestialBody) => void;
  hint: boolean;
  dismiss: () => void;
}

export function HousePanel({
  chart,
  locale,
  terminology,
  selected,
  lookup,
  inspect,
  follow,
  onVarga,
  hint,
  dismiss,
}: Props) {
  const { openPedia } = useTermContext();
  const ru = locale === 'ru';
  const name = (b: CelestialBody) => formatGrahaName(b, locale, terminology);
  const sign = (s: RashiIndex) => formatRashiName(s, locale, terminology);
  const houseLabel = ru ? 'Дом' : 'House';
  const rows = HOUSE_TOPICS.map((topic, i) => {
    const index = ((chart.lagna.signIndex + i) % 12) as RashiIndex;
    const lord = RASHIS[index]!.lord;
    const occupants = ALL_GRAHAS.filter((b) => chart.grahas[b].signIndex === index);
    const incoming = ALL_GRAHAS.filter((b) =>
      castsFullAspect(b, chart.grahas[b].signIndex, index, chart.config.ketuAspects),
    );
    return {
      house: i + 1,
      topic,
      index,
      lord,
      location: chart.grahas[lord].wholeSignHouse,
      occupants,
      incoming,
    };
  });
  const header = useRef<HTMLDivElement>(null);
  const pick = (house: number) => {
    const row = rows[house - 1];
    if (!row) return;
    lookup.onChange(house);
    follow(row.lord);
    header.current?.scrollIntoView?.({ block: 'nearest' });
  };
  const active =
    rows[(lookup.value ?? (selected ? chart.grahas[selected].wholeSignHouse : 1)) - 1] ?? rows[0]!;
  const { house, topic, lord, location } = active;
  const planets = (group: CelestialBody[]) =>
    group.length === 0
      ? '—'
      : group.map((b) => (
          <span className="house-planet" key={b}>
            <span className="house-name">{name(b)}</span>
            <abbr className="house-code" title={name(b)} aria-label={name(b)}>
              {formatGrahaShort(b)}
            </abbr>
          </span>
        ));
  const guide = ru
    ? 'Выберите дом, чтобы выделить управителя. Нажмите его имя для разбора или номер карты для перехода.'
    : 'Select a subject or row to highlight its ruler. Choose the name to inspect it or the chart number to locate it.';
  const openSource = (verse: number) =>
    openPedia({ view: 'chapter', treatiseId: 'bphs', chapter: '11', verseRef: String(verse) });
  const varga = (id: VargaId) => {
    const planet = chart.vargas[id].grahas[lord];
    const label = id.replace('D', 'D-');
    return (
      <button
        type="button"
        className="house-varga"
        onClick={() => onVarga(id, lord)}
        aria-label={`${ru ? 'Открыть' : 'Open'} ${label} · ${name(lord)} · ${sign(planet.signIndex)} · ${houseLabel} ${planet.house}`}
      >
        <b>{label}</b> {sign(planet.signIndex)} · {planet.house}
      </button>
    );
  };
  return (
    <div className="house-panel">
      {hint && (
        <div className="pos-hint">
          <span>
            {guide} {ru ? 'Справка в ⓘ.' : 'See ⓘ for details.'}
          </span>
          <button type="button" onClick={dismiss}>
            {ru ? 'Понятно' : 'Got it'}
          </button>
        </div>
      )}
      <div className="pos-line" ref={header}>
        <select
          className="pos-select"
          value={house}
          aria-label={ru ? 'Тема дома D-1' : 'D-1 house topic'}
          onChange={(e) => pick(Number(e.target.value))}
        >
          {rows.map((r) => (
            <option key={r.house} value={r.house}>
              {r.house} · {r.topic[locale]}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="house-source"
          onClick={() => openSource(house + 1)}
          title={ru ? 'Читать о теме дома в Джойтишпедии' : 'Read about this house in Jyotishpedia'}
        >
          {ru ? 'БПХШ' : 'BPHS'} 11.{house + 1}
        </button>
        <InfoPopover
          title={ru ? 'Дома D-1' : 'D-1 houses'}
          ariaLabel={ru ? 'Как читать дома' : 'Reading houses'}
          align="right"
          width={345}
        >
          <p>{guide}</p>
          <p>
            {ru
              ? 'Первый дом занимает знак лагны. Следующие идут по порядку знаков. Цифра рядом с управителем показывает дом, в котором он стоит. Для каждой варги дом отсчитан от её лагны.'
              : 'The ascendant sign is house 1. Count forward one sign per house. The number next to the ruler is its house. Each varga uses its own ascendant.'}
          </p>
          <p>
            {ru
              ? 'Показаны полные аспекты грах на этот знак. Прочерк означает, что грах или аспектов нет. Аспекты Кету '
              : 'Only full aspects to the sign are listed. A dash means no planets or aspects. Ketu aspects are '}
            {chart.config.ketuAspects === false
              ? ru
                ? 'выключены.'
                : 'off.'
              : ru
                ? 'включены.'
                : 'on.'}
          </p>
          <p>
            {ru
              ? 'БПХШ — «Брихат-Парашара-хора-шастра». Ссылка у темы ведёт к стиху. Список тем краткий. Варги для перехода подобраны редакцией по теме.'
              : 'BPHS is Brihat Parashara Hora Shastra. Select the verse beside a topic for the text. Topics are abbreviated. Varga shortcuts are editorial suggestions.'}
          </p>
          <p>{ALL_GRAHAS.map((b) => formatGrahaShort(b) + ' — ' + name(b)).join(' · ')}</p>
          <button type="button" className="btn" onClick={() => openSource(14)}>
            {ru ? 'Как читать дом · БПХШ 11.14' : 'Reading a house · BPHS 11.14'}
          </button>
        </InfoPopover>
      </div>
      <div className="house-focus" aria-live="polite">
        <button
          type="button"
          className="house-ruler"
          onClick={() => inspect(lord)}
          aria-label={`${ru ? 'Управитель' : 'Ruler'} · ${name(lord)} · D-1 · ${houseLabel} ${location}`}
        >
          <b>{name(lord)}</b>
          <span className="house-dot"> · </span>
          {ru ? 'дом' : 'house'} {location}
        </button>
        {varga('D9')}
        {topic.chart && varga(topic.chart)}
      </div>
      <table
        className="data-table house-table tabular"
        aria-label={ru ? 'Дома и управители D-1' : 'D-1 houses and rulers'}
      >
        <thead>
          <tr>
            <th>
              <Term id="concept.bhava">{houseLabel}</Term>
            </th>
            <th>
              <Term id="chart.D1">{ru ? 'Знак' : 'Sign'}</Term>
            </th>
            <th>
              <Term id="concept.house_lordship">{ru ? 'Управитель' : 'Ruler'}</Term>
            </th>
            <th>
              <Term id="concept.graha">{ru ? 'В доме' : 'In house'}</Term>
            </th>
            <th>
              <Term id="concept.drishti">{ru ? 'Аспекты от' : 'Aspected by'}</Term>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={r.house}
              className={house === r.house ? 'selected' : ''}
              onClick={() => pick(r.house)}
            >
              <td>
                <button
                  type="button"
                  aria-pressed={house === r.house}
                  aria-label={`${houseLabel} ${r.house} · ${r.topic[locale]}`}
                >
                  {r.house}
                </button>
              </td>
              <td>{sign(r.index)}</td>
              <td>
                {name(r.lord)} · {r.location}
              </td>
              <td>{planets(r.occupants)}</td>
              <td>{planets(r.incoming)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
