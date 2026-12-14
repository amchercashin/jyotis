import { useMemo, useState } from 'react';
import {
  calculateCharaMahadashas,
  calculateYoginiMahadashas,
  expandCharaAntardashas,
  expandYoginiSubPeriods,
  findActiveCharaChain,
  findActiveYoginiChain,
  type CharaPeriod,
  type FullChartResult,
  type YoginiPeriod,
} from '@jyotish/core';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  formatGrahaName,
  formatRashiName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import type { PeriodLookup } from './DashaTree.tsx';
import { Term } from './Term.tsx';

interface AltDashasViewProps {
  system: 'yogini' | 'chara';
  chart: FullChartResult;
  targetJd: number | null;
  locale: Locale;
  terminology: TerminologyStyle;
  format: PeriodLookup['format'];
  onInspectGraha: PeriodLookup['inspect'];
}

function YoginiRow({
  period,
  daysPerYear,
  utcOffsetMinutes,
  targetJd,
  locale,
  terminology,
  format,
  defaultExpanded,
}: {
  period: YoginiPeriod;
  daysPerYear: number;
  utcOffsetMinutes: number;
  targetJd: number | null;
  locale: Locale;
  terminology: TerminologyStyle;
  format: PeriodLookup['format'];
  defaultExpanded: boolean;
}) {
  const isNow = targetJd !== null && targetJd >= period.startJd && targetJd < period.endJd;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const canExpand = period.level < 3;
  const children = useMemo(
    () =>
      expanded && canExpand ? expandYoginiSubPeriods(period, daysPerYear, utcOffsetMinutes) : [],
    [expanded, canExpand, period, daysPerYear, utcOffsetMinutes],
  );
  const ru = locale === 'ru';
  const yName = ru ? period.yogini.ru : period.yogini.en;
  const lordName = formatGrahaName(period.yogini.lord, locale, terminology);
  const levelLabel =
    period.level === 1
      ? ru
        ? 'Маха'
        : 'MD'
      : period.level === 2
        ? ru
          ? 'Антар'
          : 'AD'
        : ru
          ? 'Пратьянтар'
          : 'PD';

  return (
    <div>
      <div
        className={`dasha-row tabular ${isNow ? 'active-now' : ''}`}
        aria-current={isNow ? 'time' : undefined}
      >
        <div className="dasha-title">
          {canExpand ? (
            <button
              type="button"
              className="dasha-open"
              aria-expanded={expanded}
              onClick={() => setExpanded((p) => !p)}
            >
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              {yName} <small className="alt-dasha-sub">({lordName})</small>
            </button>
          ) : (
            <span className="dasha-leaf">
              {yName} <small className="alt-dasha-sub">({lordName})</small>
            </span>
          )}
          <span className="dasha-level">{levelLabel}</span>
        </div>
        <span className="dasha-dates">
          {format(period.startJd, false)} — {format(period.endJd, false)}
        </span>
      </div>
      {expanded && children.length > 0 && (
        <div className="dasha-children">
          {children.map((ch) => (
            <YoginiRow
              key={`${ch.level}-${ch.yogini.id}-${ch.startJd}`}
              period={ch}
              daysPerYear={daysPerYear}
              utcOffsetMinutes={utcOffsetMinutes}
              targetJd={targetJd}
              locale={locale}
              terminology={terminology}
              format={format}
              defaultExpanded={
                ch.level < 3 && targetJd !== null && targetJd >= ch.startJd && targetJd < ch.endJd
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

function CharaRow({
  chart,
  period,
  daysPerYear,
  utcOffsetMinutes,
  targetJd,
  locale,
  terminology,
  format,
  defaultExpanded,
}: {
  chart: FullChartResult;
  period: CharaPeriod;
  daysPerYear: number;
  utcOffsetMinutes: number;
  targetJd: number | null;
  locale: Locale;
  terminology: TerminologyStyle;
  format: PeriodLookup['format'];
  defaultExpanded: boolean;
}) {
  const isNow = targetJd !== null && targetJd >= period.startJd && targetJd < period.endJd;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const canExpand = period.level < 2;
  const children = useMemo(
    () =>
      expanded && canExpand
        ? expandCharaAntardashas(chart, period, daysPerYear, utcOffsetMinutes)
        : [],
    [expanded, canExpand, chart, period, daysPerYear, utcOffsetMinutes],
  );
  const ru = locale === 'ru';
  const signName = formatRashiName(period.signIndex, locale, terminology);
  const lordName = formatGrahaName(period.lord, locale, terminology);

  return (
    <div>
      <div
        className={`dasha-row tabular ${isNow ? 'active-now' : ''}`}
        aria-current={isNow ? 'time' : undefined}
      >
        <div className="dasha-title">
          {canExpand ? (
            <button
              type="button"
              className="dasha-open"
              aria-expanded={expanded}
              onClick={() => setExpanded((p) => !p)}
            >
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              {signName}{' '}
              <small className="alt-dasha-sub">
                ({lordName} · {period.durationYears} {ru ? 'л.' : 'y'})
              </small>
            </button>
          ) : (
            <span className="dasha-leaf">
              {signName} <small className="alt-dasha-sub">({lordName})</small>
            </span>
          )}
          <span className="dasha-level">
            {period.level === 1 ? (ru ? 'Маха' : 'MD') : ru ? 'Антар' : 'AD'}
          </span>
        </div>
        <span className="dasha-dates">
          {format(period.startJd, false)} — {format(period.endJd, false)}
        </span>
      </div>
      {expanded && children.length > 0 && (
        <div className="dasha-children">
          {children.map((ch) => (
            <CharaRow
              key={`${ch.level}-${ch.signIndex}-${ch.startJd}`}
              chart={chart}
              period={ch}
              daysPerYear={daysPerYear}
              utcOffsetMinutes={utcOffsetMinutes}
              targetJd={targetJd}
              locale={locale}
              terminology={terminology}
              format={format}
              defaultExpanded={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function AltDashasView({
  system,
  chart,
  targetJd,
  locale,
  terminology,
  format,
  onInspectGraha,
}: AltDashasViewProps) {
  const ru = locale === 'ru';
  const yogini = useMemo(
    () => (system === 'yogini' ? calculateYoginiMahadashas(chart, 3) : null),
    [system, chart],
  );
  const chara = useMemo(
    () => (system === 'chara' ? calculateCharaMahadashas(chart, 2) : null),
    [system, chart],
  );

  const activeYogini = useMemo(
    () =>
      yogini && targetJd !== null
        ? findActiveYoginiChain(yogini, targetJd, chart.utcOffsetMinutes)
        : [],
    [yogini, targetJd, chart.utcOffsetMinutes],
  );
  const activeChara = useMemo(
    () =>
      chara && targetJd !== null
        ? findActiveCharaChain(chart, chara, targetJd, chart.utcOffsetMinutes)
        : [],
    [chart, chara, targetJd],
  );

  if (system === 'yogini' && yogini) {
    return (
      <div className="alt-dasha-wrap">
        <div className="alt-dasha-meta">
          <Term id="concept.yogini_dasha">
            {ru ? 'Йогини-даша (цикл 36 лет)' : 'Yogini Dasha (36-year cycle)'}
          </Term>
          {activeYogini.length > 0 && (
            <span className="alt-dasha-chain">
              {activeYogini.map((p, idx) => (
                <span key={`${p.level}-${p.yogini.id}`}>
                  {idx > 0 && ' / '}
                  <button
                    type="button"
                    className="dasha-chain-link"
                    onClick={() => onInspectGraha(p.yogini.lord)}
                  >
                    {ru ? p.yogini.ru : p.yogini.en}
                  </button>
                </span>
              ))}
            </span>
          )}
        </div>
        <div className="dasha-tree">
          {yogini.mahadashas.map((md, idx) => (
            <YoginiRow
              key={`${md.yogini.id}-${idx}`}
              period={md}
              daysPerYear={yogini.daysPerYear}
              utcOffsetMinutes={chart.utcOffsetMinutes}
              targetJd={targetJd}
              locale={locale}
              terminology={terminology}
              format={format}
              defaultExpanded={targetJd !== null && targetJd >= md.startJd && targetJd < md.endJd}
            />
          ))}
        </div>
      </div>
    );
  }

  if (system === 'chara' && chara) {
    return (
      <div className="alt-dasha-wrap">
        <div className="alt-dasha-meta">
          <Term id="concept.chara_dasha">
            {ru
              ? `Чара-даша К.Н. Рао · ${chara.direction === 'direct' ? 'прямой' : 'обратный'} порядок`
              : `K.N. Rao Chara Dasha · ${chara.direction} order`}
          </Term>
          <span
            className="alt-dasha-rule"
            title={
              ru
                ? 'Правило К.Н. Рао: 12 равных Антардаш; первая — следующий знак, последняя — сам знак МД; направление — по savya-статусу 9-го знака от знака Махадаши (не самого знака). Схема BPHS 51 иная.'
                : 'K.N. Rao rule: 12 equal antardashas; first = next sign, last = the MD sign; direction from the savya status of the 9th sign from the MD sign (not the MD sign itself). BPHS 51 uses a different scheme.'
            }
          >
            {ru ? 'АД: 9-й знак от МД' : 'AD: 9th from MD'}
          </span>
          {activeChara.length > 0 && (
            <span className="alt-dasha-chain">
              {activeChara.map((p, idx) => (
                <span key={`${p.level}-${p.signIndex}`}>
                  {idx > 0 && ' / '}
                  <button
                    type="button"
                    className="dasha-chain-link"
                    onClick={() => onInspectGraha(p.lord)}
                  >
                    {formatRashiName(p.signIndex, locale, terminology)}
                  </button>
                </span>
              ))}
            </span>
          )}
        </div>
        <div className="dasha-tree">
          {chara.mahadashas.map((md, idx) => (
            <CharaRow
              key={`${md.signIndex}-${idx}`}
              chart={chart}
              period={md}
              daysPerYear={chara.daysPerYear}
              utcOffsetMinutes={chart.utcOffsetMinutes}
              targetJd={targetJd}
              locale={locale}
              terminology={terminology}
              format={format}
              defaultExpanded={targetJd !== null && targetJd >= md.startJd && targetJd < md.endJd}
            />
          ))}
        </div>
      </div>
    );
  }

  return null;
}
