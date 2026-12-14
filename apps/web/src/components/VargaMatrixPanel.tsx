import {
  ALL_GRAHAS,
  SHODASHAVARGAS,
  formatSignedNearest,
  type CelestialBody,
  type FullChartResult,
  type RashiIndex,
  type VargaId,
} from '@jyotish/core';
import {
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';
import { Term } from './Term.tsx';
import './vargas.css';

export interface VargaMatrixPanelProps {
  chart: FullChartResult;
  current: CelestialBody;
  locale: Locale;
  terminology: TerminologyStyle;
  corridorMinutes: number;
  changeCorridor: (minutes: number) => void;
  onSelectPlanet: (body: CelestialBody) => void;
  onVarga: (id: VargaId, body: CelestialBody) => void;
  hint: boolean;
  dismiss: () => void;
}

export function VargaMatrixPanel({
  chart,
  current,
  locale,
  terminology,
  corridorMinutes,
  changeCorridor,
  onSelectPlanet,
  onVarga,
  hint,
  dismiss,
}: VargaMatrixPanelProps) {
  const ru = locale === 'ru';
  const name = (body: CelestialBody) => formatGrahaName(body, locale, terminology);
  const sign = (i: RashiIndex) => formatRashiName(i, locale, terminology);
  const vargaGuide = ru
    ? 'Строка открывает карту. В последнем столбце ближайшая смена лагны раньше (−) или позже (+). Прочерк означает, что в выбранном интервале смены нет.'
    : 'Select a row to open a chart. The last column shows the closest ascendant change earlier (−) or later (+). A dash means no change within the interval.';

  return (
    <>
      {hint && (
        <div className="pos-hint">
          <span>
            {vargaGuide} {ru ? 'Справка в ⓘ.' : 'See ⓘ for details.'}
          </span>
          <button type="button" onClick={dismiss}>
            {ru ? 'Понятно' : 'Got it'}
          </button>
        </div>
      )}
      <div className="pos-line varga-controls">
        <select
          className="pos-select"
          aria-label={ru ? 'Планета для разбора' : 'Planet to inspect'}
          value={current}
          onChange={(e) => onSelectPlanet(e.target.value as CelestialBody)}
        >
          {ALL_GRAHAS.map((b) => (
            <option key={b} value={b}>
              {name(b)}
            </option>
          ))}
        </select>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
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
        </div>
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
              const label = `D-${v.division} · ${v[locale]}`;
              return (
                <tr
                  key={v.id}
                  onClick={() => onVarga(v.id, current)}
                  title={`${label} · ${domain}`}
                >
                  <td>
                    <button type="button" aria-label={`${ru ? 'Открыть ' : 'Open '}${label}`}>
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
  );
}

export default VargaMatrixPanel;
