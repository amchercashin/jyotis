import { memo, useMemo, useState } from 'react';
import {
  expandVimshottariSubPeriods,
  jdUtToLocalDateTime,
  periodLocalTimeToJd,
  type CelestialBody,
  findActiveVimshottariChainFromSummary,
  type DashaPeriod,
  type VimshottariSummary,
} from '@jyotish/core';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { formatGrahaName, type Locale, type TerminologyStyle } from '../i18n/terms.ts';
import { InfoPopover } from './InfoPopover.tsx';
import { formatOffsetStr } from '../utils/chartHelpers.ts';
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

export interface PeriodLookup {
  value: string | null;
  onChange: (value: string | null) => void;
  inspect: (body: CelestialBody) => void;
  hint: boolean;
  dismiss: () => void;
}

interface DashaTreeProps {
  lookup: PeriodLookup;
  vimshottari: VimshottariSummary;
  birthJdUt: number;
  nowJdUt: number;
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
}: {
  period: DashaPeriod;
  birthJdUt: number;
  utcOffsetMinutes: number;
  nowJdUt: number | null;
  locale: Locale;
  terminology: TerminologyStyle;
  defaultExpanded: boolean;
}) {
  const isNow = nowJdUt !== null && nowJdUt >= period.startJd && nowJdUt < period.endJd;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const canExpand = period.level < 5;
  const children = useMemo(
    () =>
      expanded && canExpand ? expandVimshottariSubPeriods(period, birthJdUt, utcOffsetMinutes) : [],
    [expanded, canExpand, period, birthJdUt, utcOffsetMinutes],
  );

  const rowContent = (
    <>
      <div className="dasha-title">
        {canExpand ? (
          expanded ? (
            <ChevronDown size={14} style={{ flexShrink: 0 }} />
          ) : (
            <ChevronRight size={14} style={{ flexShrink: 0 }} />
          )
        ) : (
          <span style={{ width: 14, display: 'inline-block', flexShrink: 0 }} />
        )}
        <span>{formatGrahaName(period.lord, locale, terminology)}</span>
        <span className="dasha-level">
          <Term id={LEVEL_TERM_IDS[period.level] ?? 'dasha.mahadasha'}>
            {LEVEL_NAMES[locale][period.level]}
          </Term>
        </span>
      </div>
      <span className="dasha-dates" title={`${period.startDateTime} — ${period.endDateTime}`}>
        {period.startDate} — {period.endDate}
      </span>
    </>
  );

  return (
    <div>
      {canExpand ? (
        <div
          role="button"
          tabIndex={0}
          aria-expanded={expanded}
          className={`dasha-row tabular ${isNow ? 'active-now' : ''}`}
          onClick={() => setExpanded((e) => !e)}
          onKeyDown={(e) => {
            if (e.target !== e.currentTarget) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpanded((prev) => !prev);
            }
          }}
        >
          {rowContent}
        </div>
      ) : (
        <div className={`dasha-row tabular ${isNow ? 'active-now' : ''}`}>{rowContent}</div>
      )}
      {expanded && children.length > 0 && (
        <div className="dasha-children">
          {children.map((ch) => (
            <DashaNode
              key={`${ch.level}-${ch.lord}-${ch.rawStartJd}`}
              period={ch}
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
  vimshottari,
  birthJdUt,
  nowJdUt,
  locale,
  terminology,
  lookup,
}: DashaTreeProps) {
  const ru = locale === 'ru';
  const offset = vimshottari.utcOffsetMinutes;
  const date = lookup.value ?? jdUtToLocalDateTime(nowJdUt, offset).dateTime.replace(' ', 'T');
  const target = lookup.value === null ? nowJdUt : periodLocalTimeToJd(date, offset);
  const balYears = Math.floor(vimshottari.balanceYears);
  const balMonths = Math.floor((vimshottari.balanceYears - balYears) * 12);
  const activeChain = useMemo(
    () =>
      target === null ? [] : findActiveVimshottariChainFromSummary(vimshottari, birthJdUt, target),
    [vimshottari, birthJdUt, target],
  );
  const label = ru ? 'Дата события' : 'Event date';
  const help = ru ? 'Как проверить период' : 'How to check a period';
  return (
    <div className="dasha-lookup">
      <div className="period-time">
        <label>
          <span>
            {label} · {formatOffsetStr(offset)}
          </span>
          <input
            className="input tabular"
            type="datetime-local"
            aria-label={label}
            value={date}
            onChange={(e) => lookup.onChange(e.currentTarget.value)}
          />
        </label>
        <button
          className="btn"
          type="button"
          aria-pressed={lookup.value === null}
          onClick={() => lookup.onChange(null)}
        >
          {ru ? 'Сейчас' : 'Now'}
        </button>
        <InfoPopover ariaLabel={help} title={help}>
          <p>
            {ru
              ? 'Все пять периодов рассчитаны на выбранный момент. Их даты показаны с постоянным смещением времени рождения. Для события в другом часовом поясе или при смене летнего времени пересчитайте часы в указанное UTC-смещение.'
              : 'All five periods use the selected instant. Dates keep the fixed UTC offset at birth. For events in another time zone or with daylight saving changes, convert the time to the offset shown.'}
          </p>
          <p>
            {ru
              ? 'Имя управителя открывает его в карте. Стрелка в дереве раскрывает подпериоды. Начало входит в период, конец относится к следующему. Время округлено до минуты.'
              : 'Choose a lord to inspect it on the chart. Expand the tree with the arrows. Each period includes its start and excludes its end. Times are rounded to the minute.'}
          </p>
        </InfoPopover>
      </div>
      {lookup.hint && (
        <div className="pos-hint">
          <span>
            {ru
              ? 'Дата меняет только периоды. Нажмите имя управителя для разбора в карте. О времени и границах — в ⓘ.'
              : 'This date only changes periods. Select a lord to inspect it on the chart. See ⓘ for timing and boundaries.'}
          </span>
          <button type="button" onClick={lookup.dismiss}>
            {ru ? 'Понятно' : 'Got it'}
          </button>
        </div>
      )}
      {activeChain.length ? (
        <div className="period-chain tabular" aria-live="polite">
          {activeChain.map((period) => (
            <div key={period.level}>
              <span className="dasha-level">
                <Term id={LEVEL_TERM_IDS[period.level]!}>{LEVEL_NAMES[locale][period.level]}</Term>
              </span>
              <button
                type="button"
                onClick={() => lookup.inspect(period.lord)}
                title={ru ? 'Разобрать в карте' : 'Inspect on chart'}
              >
                {formatGrahaName(period.lord, locale, terminology)}
              </button>
              <span className="period-boundaries">
                {period.startDateTime} — {period.endDateTime}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="notice-warn" role="status">
          {target === null
            ? ru
              ? 'Укажите дату и время события.'
              : 'Enter the event date and time.'
            : target < birthJdUt
              ? ru
                ? 'Событие раньше рождения.'
                : 'The event precedes birth.'
              : ru
                ? 'Дата за пределами рассчитанных периодов.'
                : 'The date falls outside the computed periods.'}
        </p>
      )}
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
      <div key={`${activeChain[0]?.startJd}-${activeChain[1]?.startJd}`}>
        {vimshottari.mahadashas.map((md) => (
          <DashaNode
            key={`${md.lord}-${md.rawStartJd}`}
            period={md}
            birthJdUt={birthJdUt}
            utcOffsetMinutes={offset}
            nowJdUt={target}
            locale={locale}
            terminology={terminology}
            defaultExpanded={target !== null && target >= md.startJd && target < md.endJd}
          />
        ))}
      </div>
    </div>
  );
});
