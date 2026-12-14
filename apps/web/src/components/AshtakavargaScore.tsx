import {
  SEVEN_GRAHAS,
  explainAshtakavargaCell,
  type FullChartResult,
  type RashiIndex,
  type SevenGraha,
} from '@jyotish/core';
import {
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';
import './ashtakavarga.css';

interface Props {
  chart: FullChartResult;
  locale: Locale;
  terminology: TerminologyStyle;
  sign: RashiIndex;
  planet: SevenGraha;
}

export const ashtakavargaSource =
  'https://chestofbooks.com/new-age/astrology/Brihat-Jataka/Chapter-IX-On-Ashtakavargas.html';

function Breakdown({ chart, locale, terminology, sign, planet }: Props) {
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
      <a className="av-source" href={ashtakavargaSource} target="_blank" rel="noreferrer">
        {ru ? 'Брихат-джатака' : 'Brihat Jataka'} IX.{SEVEN_GRAHAS.indexOf(planet) + 1} · N. C.
        Aiyar ↗
      </a>
    </>
  );
}

export function AshtakavargaScore({
  score,
  natal,
  tabIndex,
  ...props
}: Props & { score: number; natal?: boolean; tabIndex?: number }) {
  const { planet, sign, locale, terminology } = props;
  const name = formatGrahaName(planet, locale, terminology);
  const title = formatRashiName(sign, locale, terminology);
  const label = `${name} · ${title} · ${score}/8`;
  return (
    <InfoPopover
      trigger={String(score)}
      title={label}
      width={398}
      cardClassName="av-popup"
      triggerClassName="av-value"
      {...(tabIndex !== undefined ? { triggerTabIndex: tabIndex } : {})}
      ariaLabel={natal ? label + (locale === 'ru' ? ' · знак рождения' : ' · natal sign') : label}
    >
      <Breakdown {...props} />
    </InfoPopover>
  );
}
