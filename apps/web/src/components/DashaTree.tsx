import { memo, useEffect, useMemo, useState } from 'react';
import {
  expandVimshottariSubPeriods,
  type CelestialBody,
  findActiveVimshottariChainFromSummary,
  type DashaPeriod,
  type FullChartResult,
} from '@jyotish/core';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  formatGrahaName,
  type Locale,
  type RetrogradeStyle,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import type { DashaSystemId } from '../services/workflowPresets.ts';
import { AltDashasView } from './AltDashasView.tsx';
import { EventControls, type EventControlsProps } from './EventControls.tsx';
import type { EpheUpgradeStatus } from '../services/computeService.ts';
import { TransitPanel } from './TransitPanel.tsx';
import './dasha.css';
import { Term } from './Term.tsx';

const LEVEL_TERM_IDS = [
  '',
  'dasha.mahadasha',
  'dasha.antardasha',
  'dasha.pratyantardasha',
  'dasha.sookshmadasha',
  'dasha.pranadasha',
] as const;

export interface PeriodLookup extends EventControlsProps {
  transitHint: boolean;
  dismissTransits: () => void;
  inspect: (body: CelestialBody) => void;
  format: (jd: number, full?: boolean) => string;
  dashaSystem?: DashaSystemId;
  onChangeDashaSystem?: (sys: DashaSystemId) => void;
  autoOpenTransits?: boolean;
}

interface DashaTreeProps {
  lookup: PeriodLookup;
  chart: FullChartResult;
  ephe: EpheUpgradeStatus;
  retroStyle: RetrogradeStyle;
  locale: Locale;
  terminology: TerminologyStyle;
}

const LEVEL_NAMES = {
  ru: ['', 'Махадаша', 'Антардаша', 'Пратьянтар', 'Сукшма', 'Прана'],
  en: ['', 'Mahadasha', 'Antardasha', 'Pratyantar', 'Sookshma', 'Prana'],
} as const;

const DashaNode = memo(function DashaNode({
  period,
  birthJdUt,
  utcOffsetMinutes,
  nowJdUt,
  locale,
  terminology,
  defaultExpanded,
  format,
}: {
  period: DashaPeriod;
  birthJdUt: number;
  utcOffsetMinutes: number;
  nowJdUt: number | null;
  locale: Locale;
  terminology: TerminologyStyle;
  defaultExpanded: boolean;
  format: PeriodLookup['format'];
}) {
  const isNow = nowJdUt !== null && nowJdUt >= period.startJd && nowJdUt < period.endJd;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const canExpand = period.level < 5;
  const children = useMemo(
    () =>
      expanded && canExpand ? expandVimshottariSubPeriods(period, birthJdUt, utcOffsetMinutes) : [],
    [expanded, canExpand, period, birthJdUt, utcOffsetMinutes],
  );

  const name = formatGrahaName(period.lord, locale, terminology);
  const times = `${format(period.startJd)} — ${format(period.endJd)}`;
  const label = LEVEL_NAMES[locale][period.level];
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
              aria-label={`${label} · ${name} · ${times}`}
              onClick={() => setExpanded((prev) => !prev)}
            >
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
              {name}
            </button>
          ) : (
            <span className="dasha-leaf">{name}</span>
          )}
          <span className="dasha-level">
            <Term id={LEVEL_TERM_IDS[period.level] ?? 'dasha.mahadasha'}>{label}</Term>
          </span>
        </div>
        <span className="dasha-dates" title={times}>
          {period.level >= 4
            ? times
            : `${format(period.startJd, false)} — ${format(period.endJd, false)}`}
        </span>
      </div>
      {expanded && children.length > 0 && (
        <div className="dasha-children">
          {children.map((ch) => (
            <DashaNode
              key={`${ch.level}-${ch.lord}-${ch.rawStartJd}`}
              period={ch}
              format={format}
              birthJdUt={birthJdUt}
              utcOffsetMinutes={utcOffsetMinutes}
              nowJdUt={nowJdUt}
              locale={locale}
              terminology={terminology}
              defaultExpanded={
                ch.level <= 2 && nowJdUt !== null && nowJdUt >= ch.startJd && nowJdUt < ch.endJd
              }
            />
          ))}
        </div>
      )}
    </div>
  );
});

export const DashaTree = memo(function DashaTree({
  chart,
  ephe,
  retroStyle,
  locale,
  terminology,
  lookup,
}: DashaTreeProps) {
  const { vimshottari, jdUt: birthJdUt } = chart;
  const ru = locale === 'ru';
  const [localSystem, setLocalSystem] = useState<DashaSystemId>(
    lookup.dashaSystem ?? 'vimshottari',
  );
  useEffect(() => {
    if (lookup.dashaSystem) setLocalSystem(lookup.dashaSystem);
  }, [lookup.dashaSystem]);
  const dashaSystem = lookup.dashaSystem ?? localSystem;
  const setDashaSystem = (next: DashaSystemId) => {
    setLocalSystem(next);
    lookup.onChangeDashaSystem?.(next);
  };
  const { offset, targetJd: target } = lookup.clock;
  const balYears = Math.floor(vimshottari.balanceYears);
  const balMonths = Math.floor((vimshottari.balanceYears - balYears) * 12);
  const firstMd = vimshottari.mahadashas[0];
  const lastMd = vimshottari.mahadashas[vimshottari.mahadashas.length - 1];
  const vimshottariEnded = Boolean(lastMd && target !== null && target >= lastMd.endJd);
  const cycleSpan =
    firstMd && lastMd
      ? `${lookup.format(firstMd.startJd, false)} — ${lookup.format(lastMd.endJd, false)}`
      : '';
  const activeChain = useMemo(
    () =>
      target === null ? [] : findActiveVimshottariChainFromSummary(vimshottari, birthJdUt, target),
    [vimshottari, birthJdUt, target],
  );
  return (
    <div className="dasha-lookup">
      <EventControls {...lookup} locale={locale} />
      <div className="dasha-system-bar">
        <div
          className="chip-group compact-chips"
          role="tablist"
          aria-label={ru ? 'Система даш' : 'Dasha system'}
        >
          <button
            type="button"
            role="tab"
            aria-selected={dashaSystem === 'vimshottari'}
            className={`chip ${dashaSystem === 'vimshottari' ? 'active' : ''}`}
            onClick={() => setDashaSystem('vimshottari')}
          >
            {ru ? 'Вимшоттари' : 'Vimshottari'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={dashaSystem === 'yogini'}
            className={`chip ${dashaSystem === 'yogini' ? 'active' : ''}`}
            onClick={() => setDashaSystem('yogini')}
          >
            {ru ? 'Йогини (36л)' : 'Yogini (36y)'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={dashaSystem === 'chara'}
            className={`chip ${dashaSystem === 'chara' ? 'active' : ''}`}
            onClick={() => setDashaSystem('chara')}
          >
            {ru ? 'Чара (К.Н. Рао)' : 'Chara (K.N. Rao)'}
          </button>
        </div>
      </div>
      {dashaSystem === 'vimshottari' &&
        (activeChain.length ? (
          <div className="period-chain tabular" aria-live="polite">
            {activeChain.map((period) => (
              <div key={period.level}>
                <span className="dasha-level">
                  <Term id={LEVEL_TERM_IDS[period.level]!}>
                    {LEVEL_NAMES[locale][period.level]}
                  </Term>
                </span>
                <button
                  type="button"
                  onClick={() => lookup.inspect(period.lord)}
                  title={ru ? 'Разобрать в карте' : 'Inspect on chart'}
                >
                  {formatGrahaName(period.lord, locale, terminology)}
                </button>
                <span className="period-boundaries">
                  <span>{lookup.format(period.startJd)}</span> —{' '}
                  <span>{lookup.format(period.endJd)}</span>
                </span>
              </div>
            ))}
          </div>
        ) : (
          target !== null &&
          (target < birthJdUt ? (
            <p className="notice-warn" role="status">
              {ru ? 'Событие раньше рождения.' : 'The event precedes birth.'}
            </p>
          ) : vimshottariEnded ? (
            <p className={lookup.selection.time ? 'notice-warn' : 'period-meta'} role="status">
              {ru
                ? `120-летний цикл Вимшоттари завершился${cycleSpan ? ` (${cycleSpan})` : ''}. Укажите дату события внутри этого диапазона или раскройте Махадаши ниже.`
                : `The 120-year Vimshottari cycle ended${cycleSpan ? ` (${cycleSpan})` : ''}. Enter an event date within this span or expand the Mahadashas below.`}
            </p>
          ) : (
            <p className="notice-warn" role="status">
              {ru
                ? 'Дата за пределами рассчитанных периодов.'
                : 'The date falls outside the computed periods.'}
            </p>
          ))
        ))}
      <TransitPanel
        chart={chart}
        clock={lookup.clock}
        ephe={ephe}
        chain={activeChain}
        locale={locale}
        terminology={terminology}
        retroStyle={retroStyle}
        hint={lookup.transitHint}
        dismiss={lookup.dismissTransits}
        defaultOpen={Boolean(lookup.autoOpenTransits)}
      />
      {dashaSystem !== 'vimshottari' ? (
        <AltDashasView
          system={dashaSystem}
          chart={chart}
          targetJd={target}
          locale={locale}
          terminology={terminology}
          format={lookup.format}
          onInspectGraha={lookup.inspect}
        />
      ) : (
        <>
          <div className="period-meta tabular">
            <span>
              <Term id="dasha.balance">{ru ? 'Баланс при рождении' : 'Balance at birth'}</Term>
              {' · '}
              <strong>
                {formatGrahaName(vimshottari.birthLord, locale, terminology)} {balYears}
                {ru ? ' г. ' : 'y '}
                {balMonths}
                {ru ? ' мес.' : 'm'}
              </strong>
            </span>
            <Term id="dasha.year_length">
              {vimshottari.yearLength === 'solar_360_deg'
                ? ru
                  ? 'Солнечный год 360°'
                  : '360° solar year'
                : ru
                  ? `Год · ${vimshottari.daysPerYear} дн.`
                  : `Year · ${vimshottari.daysPerYear}d`}
            </Term>
          </div>
          {target !== null && offset !== null && (
            <div key={`${activeChain[0]?.startJd}-${activeChain[1]?.startJd}`}>
              {vimshottari.mahadashas.map((md) => (
                <DashaNode
                  key={`${md.lord}-${md.rawStartJd}`}
                  period={md}
                  format={lookup.format}
                  birthJdUt={birthJdUt}
                  utcOffsetMinutes={offset}
                  nowJdUt={target}
                  locale={locale}
                  terminology={terminology}
                  defaultExpanded={target >= md.startJd && target < md.endJd}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
});
