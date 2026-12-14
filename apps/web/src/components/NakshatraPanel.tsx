import { useRef, useState, type KeyboardEvent } from 'react';
import {
  ALL_GRAHAS,
  NAKSHATRAS,
  calcVargaSign,
  formatDms,
  type FullChartResult,
  type CelestialBody,
} from '@jyotish/core';
import {
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { Term } from './Term.tsx';
import './nakshatra.css';

interface Props {
  chart: FullChartResult;
  current: CelestialBody;
  locale: Locale;
  terminology: TerminologyStyle;
  follow: (body: CelestialBody) => void;
  inspect: (body: CelestialBody) => void;
}

const points = ['Lagna', ...ALL_GRAHAS] as const;
type Point = (typeof points)[number];

// One pada = 200 arcminutes. Work in whole minutes so the last quarter
// in each sign ends at 30°00′, never 00°00′ in the same sign.
function angle(minutes: number) {
  return (
    String(Math.floor(minutes / 60)).padStart(2, '0') +
    '°' +
    String(minutes % 60).padStart(2, '0') +
    '′'
  );
}

export function NakshatraPanel({ chart, current, locale, terminology, follow, inspect }: Props) {
  const ru = locale === 'ru';
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const [lagna, setLagna] = useState(false);
  const [sector, setSector] = useState<number | null>(null);
  const [previous, setPrevious] = useState(current);
  // Following a new graha from any chart also ends manual browsing.
  if (previous !== current) {
    setPrevious(current);
    setSector(null);
    setLagna(false);
  }
  const position = (p: Point) => (p === 'Lagna' ? chart.lagna : chart.grahas[p]);
  const name = (p: Point) =>
    p === 'Lagna' ? (ru ? 'Лагна' : 'Lagna') : formatGrahaName(p, locale, terminology);
  const anchor = lagna ? 'Lagna' : current;
  const pos = position(anchor);
  const nak = NAKSHATRAS[sector ?? pos.nakshatra.index]!;
  const inSector = (index: number) => points.filter((p) => position(p).nakshatra.index === index);
  const occupied = inSector(nak.index);
  const move = (e: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const size = NAKSHATRAS.length;
    const next = {
      ArrowLeft: (index + size - 1) % size,
      ArrowUp: (index + size - 1) % size,
      ArrowRight: (index + 1) % size,
      ArrowDown: (index + 1) % size,
      Home: 0,
      End: size - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setSector(next);
    buttons.current[next]?.focus();
  };

  return (
    <>
      <div className="pos-line star-controls">
        <select
          className="pos-select"
          aria-label={ru ? 'Найти на круге' : 'Locate on wheel'}
          value={sector === null ? anchor : ''}
          onChange={(e) => {
            const point = e.target.value as Point;
            setSector(null);
            setLagna(point === 'Lagna');
            if (point !== 'Lagna') follow(point);
          }}
        >
          <option value="" disabled>
            {ru ? 'К объекту…' : 'Locate…'}
          </option>
          {points.map((p) => (
            <option value={p} key={p}>
              {name(p)}
            </option>
          ))}
        </select>
        {sector === null ? (
          <span>
            {ru ? 'Пада' : 'Pada'} {pos.pada} · D-9{' '}
            {formatRashiName(
              anchor === 'Lagna'
                ? chart.vargas.D9.lagnaSign
                : chart.vargas.D9.grahas[anchor].signIndex,
              locale,
              terminology,
            )}
          </span>
        ) : (
          <button type="button" className="star-reset" onClick={() => setSector(null)}>
            {ru ? 'Вернуться' : 'Return'} · {name(anchor)}
          </button>
        )}
      </div>
      <div className="star-content">
        <div className="star-wheel">
          <div
            className="star-ring"
            role="group"
            aria-label={ru ? 'Накшатра-чакра' : 'Nakshatra chakra'}
          >
            {NAKSHATRAS.map((n) => {
              const theta = (n.index * 2 * Math.PI) / NAKSHATRAS.length;
              const here = inSector(n.index);
              const active = nak.index === n.index;
              const label = [`${n.number}. ${n[locale]}`, ...here.map(name)].join(' · ');
              return (
                <button
                  key={n.index}
                  type="button"
                  ref={(el) => {
                    buttons.current[n.index] = el;
                  }}
                  style={{
                    left: `${50 + 44 * Math.sin(theta)}%`,
                    top: `${50 - 44 * Math.cos(theta)}%`,
                  }}
                  title={label}
                  aria-label={label}
                  aria-pressed={active}
                  tabIndex={active ? 0 : -1}
                  className={here.length ? 'occupied' : ''}
                  onClick={() => setSector(n.index)}
                  onKeyDown={(e) => move(e, n.index)}
                >
                  {n.number}
                </button>
              );
            })}
            <div className="star-center" aria-live="polite" aria-atomic="true">
              <small>
                {ru ? 'Накшатра' : 'Nakshatra'} {nak.number} / 27
              </small>
              <strong>
                <Term key={nak.index} id={`nakshatra.${nak.index}`}>
                  {nak[locale]}
                </Term>
              </strong>
              <span className="tabular">
                {formatDms((nak.index * 40) / 3)} – {formatDms((nak.number * 40) / 3)}
              </span>
              <span>
                <Term id="concept.nakshatra_lord">{ru ? 'Управитель' : 'Lord'}</Term> ·{' '}
                {name(nak.lord)}
              </span>
            </div>
          </div>
        </div>
        <table
          className="data-table pada-table tabular"
          aria-label={(ru ? 'Пады · ' : 'Padas · ') + nak[locale]}
        >
          <thead>
            <tr>
              <th>
                <Term id="concept.pada">{ru ? 'Пада' : 'Pada'}</Term>
              </th>
              <th>
                <Term id="chart.D1">D-1</Term> · {ru ? 'границы' : 'range'}
              </th>
              <th>
                <Term id="chart.D9">D-9</Term>
              </th>
              <th>{ru ? 'В карте' : 'In chart'}</th>
            </tr>
          </thead>
          <tbody>
            {[1, 2, 3, 4].map((pada) => {
              const first = (nak.index * 4 + pada - 1) * 200;
              const mid = (first + 100) / 60;
              const start = first % 1800;
              const inPada = occupied.filter((b) => position(b).pada === pada);
              const active = sector === null && pos.pada === pada;
              return (
                <tr key={pada} aria-current={active ? 'true' : undefined}>
                  <td>{pada}</td>
                  <td>
                    {formatRashiName(calcVargaSign(mid, 'D1'), locale, terminology)}{' '}
                    <span>
                      {angle(start)}–{angle(start + 200)}
                    </span>
                  </td>
                  <td>{formatRashiName(calcVargaSign(mid, 'D9'), locale, terminology)}</td>
                  <td>
                    {inPada.length
                      ? inPada.map((b) =>
                          b === 'Lagna' ? (
                            <Term key={b} id="concept.lagna">
                              {name(b)}
                            </Term>
                          ) : (
                            <button
                              type="button"
                              key={b}
                              onClick={() => {
                                setSector(null);
                                setLagna(false);
                                inspect(b);
                              }}
                            >
                              {name(b)}
                            </button>
                          ),
                        )
                      : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default NakshatraPanel;
