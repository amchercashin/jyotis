import { useMemo, useState, type KeyboardEvent } from 'react';
import {
  SEVEN_GRAHAS,
  calculateAshtakavarga,
  explainAshtakavargaCell,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
} from '@jyotish/core';
import {
  formatGrahaName,
  formatGrahaShort,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { Term } from './Term.tsx';
import { InfoPopover } from './InfoPopover.tsx';
import './ashtakavarga.css';

interface Props {
  chart: FullChartResult;
  locale: Locale;
  terminology: TerminologyStyle;
  hint: boolean;
  dismiss: () => void;
}

const sum = (values: readonly number[]) => values.reduce((n, v) => n + v, 0);
const source =
  'https://chestofbooks.com/new-age/astrology/Brihat-Jataka/Chapter-IX-On-Ashtakavargas.html';

function Breakdown({
  chart,
  locale,
  terminology,
  sign,
  planet,
}: Omit<Props, 'hint' | 'dismiss'> & { sign: RashiIndex; planet: SevenGraha }) {
  const ru = locale === 'ru';
  return (
    <>
      <p>
        {ru
          ? 'Начальный знак считаем первым. Совпадение с числом в списке даёт балл.'
          : 'Count the original sign as one. A distance in the list adds one point.'}
      </p>
      <table className="av-breakdown tabular">
        <thead>
          <tr>
            <th>{ru ? 'Откуда' : 'From'}</th>
            <th>{ru ? 'Счёт' : 'Count'}</th>
            <th>{ru ? 'Дают балл' : 'Scoring distances'}</th>
            <th>{ru ? 'Балл' : 'Point'}</th>
          </tr>
        </thead>
        <tbody>
          {explainAshtakavargaCell(chart, planet, sign).map(
            ({ source, origin, distance, places, point }) => (
              <tr key={source}>
                <td>
                  {source === 'Lagna'
                    ? ru
                      ? 'Лагна'
                      : 'Lagna'
                    : formatGrahaName(source, locale, terminology)}
                  <small>{formatRashiName(origin, locale, terminology)}</small>
                </td>
                <td>{distance}</td>
                <td>
                  <div className="av-places">
                    {places.map((n) => (
                      <span key={n}>{n === distance ? <strong>{n}</strong> : n} </span>
                    ))}
                  </div>
                </td>
                <td>{point}</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      <a className="av-source" href={source} target="_blank" rel="noreferrer">
        {ru ? 'Брихат-джатака' : 'Brihat Jataka'} IX.{SEVEN_GRAHAS.indexOf(planet) + 1} · N. C.
        Aiyar ↗
      </a>
    </>
  );
}

export default function AshtakavargaPanel({ chart, locale, terminology, hint, dismiss }: Props) {
  const ru = locale === 'ru';
  const { bav, sav } = useMemo(() => calculateAshtakavarga(chart), [chart]);
  const [tabStop, setTabStop] = useState(0);
  const name = (p: SevenGraha) => formatGrahaName(p, locale, terminology);
  const signs = Array.from(
    { length: 12 },
    (_, i) => ((chart.lagna.signIndex + i) % 12) as RashiIndex,
  );
  const tip = ru
    ? 'Балл открывает расчёт. Подчёркнут знак планеты при рождении.'
    : 'Select a score to see its calculation. Underlining marks the natal sign.';
  const guide = ru ? 'Как читать аштакаваргу' : 'Reading ashtakavarga';
  const move = (e: KeyboardEvent<HTMLTableSectionElement>) => {
    if (!(e.target instanceof HTMLButtonElement) || !e.currentTarget.contains(e.target)) return;
    const index = Array.from(e.currentTarget.querySelectorAll('button')).indexOf(e.target);
    const row = Math.floor(index / 7),
      col = index % 7;
    const next = {
      ArrowDown: row === 11 ? index : index + 7,
      ArrowUp: row === 0 ? index : index - 7,
      ArrowLeft: col === 0 ? index : index - 1,
      ArrowRight: col === 6 ? index : index + 1,
      Home: index - col,
      End: index - col + 6,
    }[e.key];
    if (next === undefined || index === -1) return;
    e.preventDefault();
    setTabStop(next);
    e.currentTarget.querySelectorAll('button')[next]?.focus();
  };
  return (
    <div className="av-panel">
      <div className="pos-line">
        <strong>
          <Term id="concept.ashtakavarga">{ru ? 'Аштакаварга' : 'Ashtakavarga'}</Term> · D-1
        </strong>
        <span>
          <Term id="concept.bav">BAV</Term> · 0–8
        </span>
        <span>
          <Term id="concept.sav">SAV</Term> · {ru ? 'сумма' : 'sum'}
        </span>
        <InfoPopover title={guide} ariaLabel={guide} width={380} align="right">
          <p>{tip}</p>
          <p>
            {ru
              ? 'Строки идут от лагны D-1. BAV — вклады семи планет и лагны, до сокращений. SAV — сумма по семи планетам, без отдельной таблицы лагны. Сумма по знакам всегда 337.'
              : 'Rows start from the D-1 ascendant. BAV counts contributions from seven planets and the ascendant before reductions. SAV sums seven planetary columns, without an extra ascendant table. The total is always 337.'}
          </p>
          <p>{SEVEN_GRAHAS.map((p) => [formatGrahaShort(p), name(p)].join(' — ')).join(' · ')}</p>
          <p>
            {ru
              ? 'Стрелками можно перемещаться по таблице. Enter открывает расчёт, Esc возвращает в ячейку.'
              : 'Use the arrow keys to move, Enter to check a cell and Esc to return.'}
          </p>
          <a className="av-source" href={source} target="_blank" rel="noreferrer">
            {ru ? 'Правила · Брихат-джатака' : 'Rules · Brihat Jataka'} IX.1–7 ↗
          </a>
        </InfoPopover>
      </div>
      {hint && (
        <div className="pos-hint">
          <span>
            {tip} {ru ? 'Обозначения в ⓘ.' : 'See ⓘ for codes.'}
          </span>
          <button type="button" onClick={dismiss}>
            {ru ? 'Понятно' : 'Got it'}
          </button>
        </div>
      )}
      <table
        className="av-table tabular"
        aria-label={ru ? 'Аштакаварга по знакам' : 'Ashtakavarga by sign'}
      >
        <thead>
          <tr>
            <th scope="col">{ru ? 'Дом · знак' : 'House · sign'}</th>
            {SEVEN_GRAHAS.map((planet) => (
              <th key={planet} scope="col" title={name(planet)} aria-label={name(planet)}>
                {formatGrahaShort(planet)}
              </th>
            ))}
            <th scope="col">SAV</th>
          </tr>
        </thead>
        <tbody onKeyDown={move}>
          {signs.map((sign, i) => {
            const title = formatRashiName(sign, locale, terminology);
            return (
              <tr key={sign}>
                <th scope="row">
                  <span>{i + 1}</span> {title}
                </th>
                {SEVEN_GRAHAS.map((planet, j) => {
                  const score = bav[planet][sign]!;
                  const natal = chart.grahas[planet].signIndex === sign;
                  const label = `${name(planet)} · ${title} · ${score}/8`;
                  const id = i * 7 + j;
                  return (
                    <td
                      key={planet}
                      className={natal ? 'av-natal' : undefined}
                      onFocus={() => setTabStop(id)}
                    >
                      <InfoPopover
                        trigger={String(score)}
                        title={label}
                        width={398}
                        cardClassName="av-popup"
                        triggerClassName="av-value"
                        triggerTabIndex={id === tabStop ? 0 : -1}
                        ariaLabel={
                          natal ? label + (ru ? ' · знак рождения' : ' · natal sign') : label
                        }
                      >
                        <Breakdown
                          chart={chart}
                          locale={locale}
                          terminology={terminology}
                          planet={planet}
                          sign={sign}
                        />
                      </InfoPopover>
                    </td>
                  );
                })}
                <td>{sav[sign]}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">{ru ? 'Итого' : 'Total'}</th>
            {SEVEN_GRAHAS.map((p) => (
              <td key={p}>{sum(bav[p])}</td>
            ))}
            <td>{sum(sav)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
