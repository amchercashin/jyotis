import {
  ALL_GRAHAS,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
} from '@jyotish/core';
import {
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';

const CHAKRA_ROWS: readonly {
  num: number;
  ru: string;
  en: string;
  signs: readonly [RashiIndex, RashiIndex];
}[] = [
  { num: 6, ru: 'Аджна', en: 'Ajna', signs: [4, 3] },
  { num: 5, ru: 'Вишуддха', en: 'Vishuddha', signs: [5, 2] },
  { num: 4, ru: 'Анахата', en: 'Anahata', signs: [6, 1] },
  { num: 3, ru: 'Манипура', en: 'Manipura', signs: [7, 0] },
  { num: 2, ru: 'Свадхистхана', en: 'Svadhishthana', signs: [8, 11] },
  { num: 1, ru: 'Муладхара', en: 'Muladhara', signs: [9, 10] },
];

export interface ChakraCentersPanelProps {
  chart: FullChartResult;
  locale: Locale;
  terminology: TerminologyStyle;
  selected: CelestialBody | null;
  onToggle: (body: CelestialBody) => void;
}

export function ChakraCentersPanel({
  chart,
  locale,
  terminology,
  selected,
  onToggle,
}: ChakraCentersPanelProps) {
  const ru = locale === 'ru';
  const name = (body: CelestialBody) => formatGrahaName(body, locale, terminology);
  const sign = (i: RashiIndex) => formatRashiName(i, locale, terminology);

  return (
    <div className="centers">
      <div className="pos-line">
        <strong>
          {ru ? 'Планеты на чакрах · D-1 (совр. схема)' : 'Planets by chakra · D-1 (modern scheme)'}
        </strong>
        <InfoPopover
          title={ru ? 'Как сгруппированы знаки' : 'Sign groups'}
          ariaLabel={ru ? 'Метод расчёта чакр' : 'Chakra method'}
        >
          <p>
            {ru
              ? 'Два знака одного управителя образуют пару; Рак и Лев относятся к светилам. В строках показаны грахи в этих знаках по D-1, включая узлы.'
              : 'Signs with a common lord form a pair; Cancer and Leo pair the luminaries. Each row lists the D-1 grahas in those signs, including nodes.'}
          </p>
          <p>
            {ru
              ? 'Это современная символическая схема (популярная в ряде школ), а не классическая техника БПХШ.'
              : 'This is a modern symbolic correspondence used by some schools, not a classical BPHS calculation.'}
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
          {CHAKRA_ROWS.map((row) => {
            const [a, b] = row.signs;
            const bodies = ALL_GRAHAS.filter((body) =>
              row.signs.some((i) => chart.grahas[body].signIndex === i),
            );
            return (
              <tr key={row.num}>
                <td>
                  <strong>{row.num}.</strong> {row[locale]}
                </td>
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
                          onClick={() => onToggle(body)}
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
  );
}

export default ChakraCentersPanel;
