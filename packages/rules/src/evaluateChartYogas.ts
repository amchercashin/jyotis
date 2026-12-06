import type { FullChartResult } from '@jyotish/core';
import type { RulesTerminology } from './aspects.ts';
import { detectD1Yogas } from './detectors/d1Yogas.ts';
import { detectChandraYogas } from './detectors/chandraYogas.ts';
import { detectD9Features } from './detectors/d9Features.ts';
import type { ChartYogaReport, DetectedYoga, YogaCategory, YogaLens } from './types.ts';

const CATEGORY_ORDER: Record<YogaCategory, number> = {
  mahapurusha: 1,
  raja: 2,
  dhana: 3,
  parivartana: 4,
  bhanga: 5,
  chandra: 6,
  varga_feature: 7,
  sambandha: 8,
  dosha: 9,
};

function sortYogas(list: readonly DetectedYoga[]): DetectedYoga[] {
  return [...list].sort(
    (a, b) =>
      CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category] ||
      a.nameRu.localeCompare(b.nameRu),
  );
}

/**
 * Вычисляет все верифицированные йоги и связи карты, строго разделяя их по линзам:
 * D-1 (Раши), Чандра-лагна (Лунная карта) и особенности D-9 (Навамши).
 */
export function evaluateChartYogas(
  chart: FullChartResult,
  terminology: RulesTerminology = 'localized',
): ChartYogaReport {
  const d1 = sortYogas(detectD1Yogas(chart, terminology));
  const chandra = sortYogas(detectChandraYogas(chart, terminology));
  const d9 = sortYogas(detectD9Features(chart, terminology));

  const byLens: Record<YogaLens, readonly DetectedYoga[]> = {
    D1: d1,
    CHANDRA: chandra,
    D9: d9,
  };

  return {
    all: [...d1, ...chandra, ...d9],
    byLens,
  };
}
