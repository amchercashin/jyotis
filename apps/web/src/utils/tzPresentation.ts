import type { FullChartResult, RashiIndex, TzUncertaintyContext } from '@jyotish/core';
import type { TimezoneResolution } from '@jyotish/geo';
import { formatOffsetSeconds } from '@jyotish/geo/format';
import type { ChartYogaReport, YogaLens } from '@jyotish/rules';
import type { Locale } from '../i18n/terms.ts';
import { formatOffsetStr } from './chartHelpers.ts';

export function buildTzCompactSummary(
  isManualOffset: boolean,
  utcOffsetMinutes: number,
  tzResolution: TimezoneResolution | null,
  locale: Locale,
): string | undefined {
  const ru = locale === 'ru';
  if (isManualOffset) {
    return ru
      ? `Задано вручную (${formatOffsetStr(utcOffsetMinutes)})`
      : `Manual (${formatOffsetStr(utcOffsetMinutes)})`;
  }
  if (!tzResolution) return undefined;
  if (tzResolution.isAmbiguousDst) {
    return ru ? 'Неоднозначный час перевода стрелок' : 'Ambiguous fall-back DST hour';
  }
  if (tzResolution.isNonExistentGap) {
    return ru ? 'Пропущенный час перевода стрелок' : 'Spring-forward DST gap';
  }
  if (tzResolution.sourceType === 'regional_override') {
    return ru
      ? `Уточнено: ${tzResolution.sourceLabelRu}`
      : `Regional: ${tzResolution.sourceLabelEn}`;
  }
  if (tzResolution.sourceType === 'city_lmt') {
    return ru ? 'LMT по долготе города' : 'City longitude LMT';
  }
  const abbrPart = tzResolution.abbr ? `${tzResolution.abbr} · ` : '';
  if (tzResolution.dstSaveSeconds !== 0) {
    const stdStr = formatOffsetSeconds(tzResolution.stdOffsetSeconds, false);
    const dstStr = formatOffsetSeconds(tzResolution.dstSaveSeconds, false);
    return ru ? `${abbrPart}${stdStr} + летнее ${dstStr}` : `${abbrPart}${stdStr} + DST ${dstStr}`;
  }
  return ru ? `${abbrPart}стандартный пояс` : `${abbrPart}standard offset`;
}

export function buildTzUncertainty(
  tzResolution: TimezoneResolution | null,
  utcOffsetMinutes: number,
): TzUncertaintyContext | undefined {
  if (!tzResolution) return undefined;
  const otherTzAlt = tzResolution.alternatives?.find(
    (a) => Math.abs(a.utcOffsetMinutes - utcOffsetMinutes) >= 1,
  );
  return {
    isAmbiguousDst: tzResolution.isAmbiguousDst,
    hasAlternatives: Boolean(tzResolution.alternatives?.length),
    isRegionalOverride: tzResolution.sourceType === 'regional_override',
    currentOffsetMinutes: utcOffsetMinutes,
    ...(otherTzAlt
      ? {
          alternativeOffsetMinutes: otherTzAlt.utcOffsetMinutes,
          alternativeLabelRu: otherTzAlt.labelRu,
          alternativeLabelEn: otherTzAlt.labelEn,
        }
      : {}),
  };
}

export function buildYogaCountByLensSign(
  yogaReport: ChartYogaReport | null,
): Record<YogaLens, Map<RashiIndex, number>> {
  const result: Record<YogaLens, Map<RashiIndex, number>> = {
    D1: new Map(),
    CHANDRA: new Map(),
    D9: new Map(),
  };
  if (!yogaReport) return result;
  for (const lens of ['D1', 'CHANDRA', 'D9'] as const) {
    const m = result[lens];
    for (const y of yogaReport.byLens[lens]) {
      if (y.category === 'sambandha') continue;
      for (const s of y.signs) {
        m.set(s, (m.get(s) ?? 0) + 1);
      }
    }
  }
  return result;
}

export function buildActiveChartKnowledgeIds(
  yogaReport: ChartYogaReport | null,
  chart: FullChartResult | undefined,
): ReadonlySet<string> {
  const ids = new Set<string>();
  if (yogaReport) {
    for (const y of yogaReport.all) {
      ids.add(y.knowledgeId);
    }
  }
  if (chart && chart.planetaryWars.length > 0) {
    ids.add('status.graha_yuddha');
  }
  return ids;
}
