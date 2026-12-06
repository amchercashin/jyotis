import { useState } from 'react';
import type { DetectedYoga } from '@jyotish/rules';
import { InfoPopover } from './InfoPopover.tsx';
import type { Locale } from '../i18n/terms.ts';

interface ChartYogasPopoverProps {
  chartLabel: string;
  yogas: readonly DetectedYoga[];
  majorCount: number;
  pinnedYogaId: string | null;
  hasActiveYoga: boolean;
  locale: Locale;
  onHoverYoga: (yoga: DetectedYoga | null) => void;
  onPinYoga: (yoga: DetectedYoga | null) => void;
  onOpenAll: () => void;
}

export function ChartYogasPopover({
  chartLabel,
  yogas,
  majorCount,
  pinnedYogaId,
  hasActiveYoga,
  locale,
  onHoverYoga,
  onPinYoga,
  onOpenAll,
}: ChartYogasPopoverProps) {
  const [open, setOpen] = useState(false);
  const ru = locale === 'ru';

  if (yogas.length === 0) return null;

  return (
    <InfoPopover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) onHoverYoga(null);
      }}
      title={
        ru
          ? `Йоги и особенности (${chartLabel})`
          : `Yogas & Features (${chartLabel})`
      }
      ariaLabel={
        ru
          ? `Показать йоги карты ${chartLabel}`
          : `Show yogas for ${chartLabel}`
      }
      align="left"
      width={316}
      triggerClassName={`chart-yoga-pill ${hasActiveYoga ? 'active' : ''}`}
      trigger={
        <>
          <span>✦</span>
          <span className="tabular">{majorCount > 0 ? majorCount : yogas.length}</span>
        </>
      }
    >
      <div className="chart-yoga-pop-list">
        {yogas.slice(0, 8).map((y) => {
          const active = pinnedYogaId === y.id;
          return (
            <button
              key={y.id}
              type="button"
              className={`chart-yoga-pop-item tone-${y.tone} ${active ? 'active' : ''}`}
              onMouseEnter={() => onHoverYoga(y)}
              onMouseLeave={() => onHoverYoga(null)}
              onClick={() => {
                onHoverYoga(null);
                onPinYoga(active ? null : y);
                setOpen(false);
              }}
            >
              <strong>{ru ? y.nameRu : y.nameEn}</strong>
              <span>{ru ? y.explanationRu : y.explanationEn}</span>
            </button>
          );
        })}
        <button
          type="button"
          className="chart-yoga-pop-all"
          onClick={() => {
            onHoverYoga(null);
            setOpen(false);
            onOpenAll();
          }}
        >
          {ru
            ? `Открыть все (${yogas.length}) во вкладке «Йоги» →`
            : `Open all (${yogas.length}) in Yogas tab →`}
        </button>
      </div>
    </InfoPopover>
  );
}
