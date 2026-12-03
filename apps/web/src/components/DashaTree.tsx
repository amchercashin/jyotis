import { useState } from 'react';
import {
  expandVimshottariSubPeriods,
  type DashaPeriod,
  type VimshottariSummary,
} from '@jyotish/core';
import { ChevronDown, ChevronRight } from 'lucide-react';
import {
  formatGrahaName,
  type Locale,
  type TerminologyStyle,
} from '../i18n/terms.ts';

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

function DashaNode({
  period,
  birthJdUt,
  nowJdUt,
  locale,
  terminology,
  defaultExpanded,
}: {
  period: DashaPeriod;
  birthJdUt: number;
  nowJdUt: number;
  locale: Locale;
  terminology: TerminologyStyle;
  defaultExpanded: boolean;
}) {
  const isNow = nowJdUt >= period.startJd && nowJdUt < period.endJd;
  const [expanded, setExpanded] = useState(defaultExpanded);
  const canExpand = period.level < 5;
  const children =
    expanded && canExpand ? expandVimshottariSubPeriods(period, birthJdUt) : [];

  return (
    <div>
      <div
        className={`dasha-row tabular ${isNow ? 'active-now' : ''}`}
        onClick={() => canExpand && setExpanded((e) => !e)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {canExpand ? (
            expanded ? (
              <ChevronDown size={14} />
            ) : (
              <ChevronRight size={14} />
            )
          ) : (
            <span style={{ width: 14, display: 'inline-block' }} />
          )}
          <span>{formatGrahaName(period.lord, locale, terminology)}</span>
          <span style={{ fontSize: 11, color: 'var(--muted)' }}>
            {LEVEL_NAMES[locale][period.level]}
          </span>
        </div>
        <span style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
          {period.startDate} — {period.endDate}
        </span>
      </div>
      {expanded && children.length > 0 && (
        <div className="dasha-children">
          {children.map((ch) => (
            <DashaNode
              key={`${ch.level}-${ch.lord}-${ch.rawStartJd}`}
              period={ch}
              birthJdUt={birthJdUt}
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
}

export function DashaTree({
  vimshottari,
  birthJdUt,
  nowJdUt,
  locale,
  terminology,
}: DashaTreeProps) {
  const balYears = Math.floor(vimshottari.balanceYears);
  const balMonths = Math.floor((vimshottari.balanceYears - balYears) * 12);

  return (
    <div>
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
          {locale === 'ru' ? 'Баланс при рождении: ' : 'Balance at birth: '}
          <strong>
            {formatGrahaName(vimshottari.birthLord, locale, terminology)}{' '}
            {balYears}
            {locale === 'ru' ? 'г ' : 'y '}
            {balMonths}
            {locale === 'ru' ? 'м' : 'm'}
          </strong>
        </span>
        <span>
          {locale === 'ru'
            ? `Год = ${vimshottari.daysPerYear} дн. · Нажмите на строку для раскрытия до 5 уровня`
            : `Year = ${vimshottari.daysPerYear}d · Click any period to expand up to level 5`}
        </span>
      </div>

      {vimshottari.mahadashas.map((md) => (
        <DashaNode
          key={`${md.lord}-${md.rawStartJd}`}
          period={md}
          birthJdUt={birthJdUt}
          nowJdUt={nowJdUt}
          locale={locale}
          terminology={terminology}
          defaultExpanded={nowJdUt >= md.startJd && nowJdUt < md.endJd}
        />
      ))}
    </div>
  );
}
