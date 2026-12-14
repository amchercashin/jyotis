import type { CalculationConfig, GeoCoordinates } from '@jyotish/core';

export interface SimpleTodayQueryInput {
  experienceMode: 'simple' | 'astrologer';
  chartReady: boolean;
  /** The real current instant (not the event date chosen in the dasha lookup). */
  nowJd: number;
  observer: GeoCoordinates;
  config: CalculationConfig;
  ephe: string;
}

export interface SimpleTodayQuery {
  request: {
    jdUt: number;
    observer: GeoCoordinates;
    config: CalculationConfig;
  };
  ephe: string;
}

/**
 * Simple mode's "Фон сегодняшнего дня" always describes the present moment.
 * It deliberately has no event-date input, so a date chosen in «Даши и транзиты»
 * can never leak into today's Sade Sati / Tarabala / Chandrabala card.
 */
export function buildSimpleTodayQuery(input: SimpleTodayQueryInput): SimpleTodayQuery | null {
  if (input.experienceMode !== 'simple' || !input.chartReady) return null;
  return {
    request: {
      jdUt: input.nowJd,
      observer: input.observer,
      config: input.config,
    },
    ephe: input.ephe,
  };
}
