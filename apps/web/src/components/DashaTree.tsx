import { memo, useMemo, useState } from 'react';
import {
  expandVimshottariSubPeriods,
  findActiveVimshottariChainFromSummary,
  type DashaPeriod,
  type VimshottariSummary,
} from '@jyotish/core';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  formatGrahaName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';
import { Term } from './Term.tsx';

const LEVEL_TERM_IDS = [
  '',
  'dasha.mahadasha',
  'dasha.antardasha',
  'dasha.pratyantardasha',
  'dasha.sookshmadasha',
  'dasha.pranadasha',
] as const;

interface DashaTreeProps {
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
  nowJdUt: number;
  locale: Locale;
  terminology: TerminologyStyle;
  defaultExpanded: boolean;
}) {
  const isNow = nowJdUt >= period.startJd && nowJdUt < period.endJd;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const canExpand = period.level < 5;
  const children = useMemo(
    () =>
      expanded && canExpand
        ? expandVimshottariSubPeriods(period, birthJdUt, utcOffsetMinutes)
        : [],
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
      <span className="dasha-dates">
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
                ch.level <= 2 && nowJdUt >= ch.startJd && nowJdUt < ch.endJd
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
}: DashaTreeProps) {
  const balYears = Math.floor(vimshottari.balanceYears);
  const balMonths = Math.floor((vimshottari.balanceYears - balYears) * 12);

  const activeChain = useMemo(
    () => findActiveVimshottariChainFromSummary(vimshottari, birthJdUt, nowJdUt, 3),
    [vimshottari, birthJdUt, nowJdUt],
  );

  return (
    <div>
      {activeChain.length > 0 && (
        <div
          className="explain-card tabular"
          style={{ marginTop: 0, marginBottom: 10, display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}
        >
          <strong>{locale === 'ru' ? 'Сейчас:' : 'Active now:'}</strong>
          <span>
            {activeChain
              .map((p) => formatGrahaName(p.lord, locale, terminology))
              .join(' → ')}
          </span>
          <span style={{ color: 'var(--muted)', fontSize: 11.5 }}>
            ({activeChain[activeChain.length - 1]!.startDate} —{' '}
            {activeChain[activeChain.length - 1]!.endDate})
          </span>
        </div>
      )}

      <div
        style={{
          fontSize: 12,
          color: 'var(--muted)',
          marginBottom: 8,
          display: 'flex',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 6,
        }}
        className="tabular"
      >
        <span>
          <Term id="dasha.balance">
            {locale === 'ru' ? 'Баланс при рождении' : 'Balance at birth'}
          </Term>
          {': '}
          <strong>
            {formatGrahaName(vimshottari.birthLord, locale, terminology)}{' '}
            {balYears}
            {locale === 'ru' ? 'г ' : 'y '}
            {balMonths}
            {locale === 'ru' ? 'м' : 'm'}
          </strong>
        </span>
        <span>
          {vimshottari.yearLength === 'solar_360_deg'
            ? locale === 'ru'
              ? '360° солнечн. год · Нажмите для раскрытия (5 ур.)'
              : '360° solar year · Click to expand (5 levels)'
            : locale === 'ru'
              ? `Год = ${vimshottari.daysPerYear} дн. · Нажмите для раскрытия (5 ур.)`
              : `Year = ${vimshottari.daysPerYear}d · Click to expand (5 levels)`}
        </span>
      </div>

      {vimshottari.mahadashas.map((md) => (
        <DashaNode
          key={`${md.lord}-${md.rawStartJd}`}
          period={md}
          birthJdUt={birthJdUt}
          utcOffsetMinutes={vimshottari.utcOffsetMinutes}
          nowJdUt={nowJdUt}
          locale={locale}
          terminology={terminology}
          defaultExpanded={nowJdUt >= md.startJd && nowJdUt < md.endJd}
        />
      ))}
    </div>
  );
});
