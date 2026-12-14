import type { CelestialBody } from '@jyotish/ephemeris-interface';
import type { FullChartResult } from './chart.ts';
import { getDashaDaysPerYear, jdUtToLocalDateTime } from './dasha.ts';
import { getJaiminiSignLord } from './jaimini.ts';
import { getNakshatraPosition, type RashiIndex } from './zodiac.ts';

// =============================================================================
// 1. YOGINI DASHA (BPHS ch. 46 — 36-year cycle, 8 Yoginis)
// =============================================================================

export type YoginiId =
  | 'Mangala'
  | 'Pingala'
  | 'Dhanya'
  | 'Bhramari'
  | 'Bhadrika'
  | 'Ulka'
  | 'Siddha'
  | 'Sankata';

export interface YoginiInfo {
  readonly id: YoginiId;
  readonly ru: string;
  readonly en: string;
  readonly lord: CelestialBody;
  readonly years: number;
}

export const YOGINI_ORDER: readonly YoginiInfo[] = [
  { id: 'Mangala', ru: 'Мангала', en: 'Mangala', lord: 'Moon', years: 1 },
  { id: 'Pingala', ru: 'Пингала', en: 'Pingala', lord: 'Sun', years: 2 },
  { id: 'Dhanya', ru: 'Дханья', en: 'Dhanya', lord: 'Jupiter', years: 3 },
  { id: 'Bhramari', ru: 'Бхрамари', en: 'Bhramari', lord: 'Mars', years: 4 },
  { id: 'Bhadrika', ru: 'Бхадрика', en: 'Bhadrika', lord: 'Mercury', years: 5 },
  { id: 'Ulka', ru: 'Улка', en: 'Ulka', lord: 'Saturn', years: 6 },
  { id: 'Siddha', ru: 'Сиддха', en: 'Siddha', lord: 'Venus', years: 7 },
  { id: 'Sankata', ru: 'Санката', en: 'Sankata', lord: 'Rahu', years: 8 },
] as const;

export const YOGINI_TOTAL_YEARS = 36;

export interface YoginiPeriod {
  readonly level: 1 | 2 | 3;
  readonly yogini: YoginiInfo;
  readonly startJd: number;
  readonly endJd: number;
  /**
   * Untruncated boundaries of the period before clipping at birth. The first
   * Mahadasha (and, in it, the Antardasha containing birth) can start before
   * birth; its theoretical range lets us place the next level exactly as the
   * classical balance scheme does.
   */
  readonly theoreticalStartJd: number;
  readonly theoreticalEndJd: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly durationYears: number;
}

export interface YoginiDashaSummary {
  readonly birthYogini: YoginiInfo;
  readonly balanceYearsAtBirth: number;
  readonly daysPerYear: number;
  readonly mahadashas: readonly YoginiPeriod[];
}

export function calculateYoginiMahadashas(chart: FullChartResult, cycles = 3): YoginiDashaSummary {
  const { nakshatra, progressInNakshatra } = getNakshatraPosition(chart.grahas.Moon.longitude);
  // BPHS 46.4: (nakshatraNumber + 3) % 8 -> 1-based Yogini (Ardra #6 -> Mangala #1)
  const startIdx = (nakshatra.index + 3) % 8;
  const birthYogini = YOGINI_ORDER[startIdx]!;
  const daysPerYear = getDashaDaysPerYear(chart.config.dashaYearLength);
  const utc = chart.utcOffsetMinutes;

  const balanceYearsAtBirth = (1 - progressInNakshatra) * birthYogini.years;
  const mahadashas: YoginiPeriod[] = [];
  let cursorJd = chart.jdUt;
  const totalSteps = Math.max(8, cycles * 8);

  for (let i = 0; i < totalSteps; i++) {
    const yogini = YOGINI_ORDER[(startIdx + i) % 8]!;
    const durationYears = i === 0 ? balanceYearsAtBirth : yogini.years;
    const endJd = cursorJd + durationYears * daysPerYear;
    const fullDays = yogini.years * daysPerYear;
    mahadashas.push({
      level: 1,
      yogini,
      startJd: cursorJd,
      endJd,
      theoreticalStartJd: endJd - fullDays,
      theoreticalEndJd: endJd,
      startDate: jdUtToLocalDateTime(cursorJd, utc).date,
      endDate: jdUtToLocalDateTime(endJd, utc).date,
      durationYears,
    });
    cursorJd = endJd;
  }

  return {
    birthYogini,
    balanceYearsAtBirth,
    daysPerYear,
    mahadashas,
  };
}

export function expandYoginiSubPeriods(
  parent: YoginiPeriod,
  daysPerYear: number,
  utcOffsetMinutes: number,
): readonly YoginiPeriod[] {
  if (parent.level >= 3) return [];
  const nextLevel = (parent.level + 1) as 2 | 3;
  const startIdx = YOGINI_ORDER.findIndex((y) => y.id === parent.yogini.id);
  // Always expand from the *untruncated* range of the parent. For a birth-clipped
  // first Mahadasha this restores the part before birth; for a birth-clipped
  // Antardasha it likewise restores its pre-birth part so the Pratyantar periods
  // start where the classical scheme puts them, not at the birth instant.
  const theoreticalStart = parent.theoreticalStartJd;
  const fullParentDays = parent.theoreticalEndJd - theoreticalStart;

  const out: YoginiPeriod[] = [];
  let cursor = theoreticalStart;
  for (let i = 0; i < 8; i++) {
    const yogini = YOGINI_ORDER[(startIdx + i) % 8]!;
    const subDays = (fullParentDays * yogini.years) / YOGINI_TOTAL_YEARS;
    const end = cursor + subDays;
    if (end > parent.startJd + 1e-6) {
      const clippedStart = Math.max(cursor, parent.startJd);
      const clippedEnd = Math.min(end, parent.endJd);
      out.push({
        level: nextLevel,
        yogini,
        startJd: clippedStart,
        endJd: clippedEnd,
        theoreticalStartJd: cursor,
        theoreticalEndJd: end,
        startDate: jdUtToLocalDateTime(clippedStart, utcOffsetMinutes).date,
        endDate: jdUtToLocalDateTime(clippedEnd, utcOffsetMinutes).date,
        durationYears: (clippedEnd - clippedStart) / daysPerYear,
      });
    }
    cursor = end;
  }
  return out;
}

export function findActiveYoginiChain(
  summary: YoginiDashaSummary,
  targetJd: number,
  utcOffsetMinutes: number,
): readonly YoginiPeriod[] {
  const md = summary.mahadashas.find((p) => targetJd >= p.startJd && targetJd < p.endJd);
  if (!md) return [];
  const ads = expandYoginiSubPeriods(md, summary.daysPerYear, utcOffsetMinutes);
  const ad = ads.find((p) => targetJd >= p.startJd && targetJd < p.endJd);
  if (!ad) return [md];
  const pds = expandYoginiSubPeriods(ad, summary.daysPerYear, utcOffsetMinutes);
  const pd = pds.find((p) => targetJd >= p.startJd && targetJd < p.endJd);
  return pd ? [md, ad, pd] : [md, ad];
}

// =============================================================================
// 2. CHARA DASHA (K.N. RAO METHOD — Jaimini Sign Dasha)
// =============================================================================

const DIRECT_CHARA_SIGNS = new Set<RashiIndex>([0, 1, 2, 6, 7, 8]); // Aries, Taurus, Gemini, Libra, Scorpio, Sagittarius

export function isCharaSignDirect(sign: RashiIndex): boolean {
  return DIRECT_CHARA_SIGNS.has(sign);
}

export interface CharaPeriod {
  readonly level: 1 | 2;
  readonly signIndex: RashiIndex;
  readonly lord: CelestialBody;
  readonly startJd: number;
  readonly endJd: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly durationYears: number;
}

export interface CharaDashaSummary {
  readonly direction: 'direct' | 'reverse';
  readonly ninthSignFromLagna: RashiIndex;
  readonly daysPerYear: number;
  readonly mahadashas: readonly CharaPeriod[];
}

/**
 * K.N. Rao Chara Dasha duration for a sign (1..12 years):
 * - Direct signs (Ar, Ta, Ge, Li, Sc, Sg): count forward from sign to its lord - 1.
 * - Reverse signs (Cn, Le, Vi, Cp, Aq, Pi): count backward from sign to its lord - 1.
 * - Lord in own sign -> 12 years.
 */
export function calculateCharaSignYears(
  chart: FullChartResult,
  sign: RashiIndex,
): { years: number; lord: CelestialBody } {
  const lord = getJaiminiSignLord(chart, sign);
  const lordSign = chart.grahas[lord].signIndex;
  if (lordSign === sign) return { years: 12, lord };
  const years = isCharaSignDirect(sign) ? (lordSign - sign + 12) % 12 : (sign - lordSign + 12) % 12;
  return { years, lord };
}

export function calculateCharaMahadashas(chart: FullChartResult, cycles = 2): CharaDashaSummary {
  const lagnaSign = chart.lagna.signIndex;
  const ninthSignFromLagna = ((lagnaSign + 8) % 12) as RashiIndex;
  const isDirectSequence = isCharaSignDirect(ninthSignFromLagna);
  const step = isDirectSequence ? 1 : -1;
  const daysPerYear = getDashaDaysPerYear(chart.config.dashaYearLength);
  const utc = chart.utcOffsetMinutes;

  const mahadashas: CharaPeriod[] = [];
  let cursorJd = chart.jdUt;
  const totalSigns = Math.max(12, cycles * 12);

  for (let i = 0; i < totalSigns; i++) {
    const signIndex = ((((lagnaSign + i * step) % 12) + 12) % 12) as RashiIndex;
    const { years, lord } = calculateCharaSignYears(chart, signIndex);
    const endJd = cursorJd + years * daysPerYear;
    mahadashas.push({
      level: 1,
      signIndex,
      lord,
      startJd: cursorJd,
      endJd,
      startDate: jdUtToLocalDateTime(cursorJd, utc).date,
      endDate: jdUtToLocalDateTime(endJd, utc).date,
      durationYears: years,
    });
    cursorJd = endJd;
  }

  return {
    direction: isDirectSequence ? 'direct' : 'reverse',
    ninthSignFromLagna,
    daysPerYear,
    mahadashas,
  };
}

/**
 * Expand Chara Antardashas (12 equal sub-periods of MD/12):
 * Start from the next sign after the MD sign and end with the MD sign itself.
 * The direction is the K.N. Rao 9th-sign rule applied to the *Mahadasha sign*:
 * if the 9th sign from it is savya (Aries, Taurus, Gemini, Libra, Scorpio,
 * Sagittarius) the antardashas run forward, otherwise backward. (This is not
 * the savya status of the MD sign itself; the two agree only for 4 of 12 signs.)
 */
export function getCharaAntardashaSigns(mdSign: RashiIndex): readonly RashiIndex[] {
  const ninthFromMd = ((mdSign + 8) % 12) as RashiIndex;
  const step = isCharaSignDirect(ninthFromMd) ? 1 : -1;
  return Array.from(
    { length: 12 },
    (_, i) => ((((mdSign + (i + 1) * step) % 12) + 12) % 12) as RashiIndex,
  );
}

export function expandCharaAntardashas(
  chart: FullChartResult,
  parent: CharaPeriod,
  _daysPerYear: number,
  utcOffsetMinutes: number,
): readonly CharaPeriod[] {
  if (parent.level >= 2) return [];
  const signs = getCharaAntardashaSigns(parent.signIndex);
  const subDays = (parent.endJd - parent.startJd) / 12;
  const out: CharaPeriod[] = [];
  let cursor = parent.startJd;

  for (let i = 0; i < 12; i++) {
    const signIndex = signs[i]!;
    const end = cursor + subDays;
    out.push({
      level: 2,
      signIndex,
      lord: getJaiminiSignLord(chart, signIndex),
      startJd: cursor,
      endJd: end,
      startDate: jdUtToLocalDateTime(cursor, utcOffsetMinutes).date,
      endDate: jdUtToLocalDateTime(end, utcOffsetMinutes).date,
      durationYears: parent.durationYears / 12,
    });
    cursor = end;
  }
  return out;
}

export function findActiveCharaChain(
  chart: FullChartResult,
  summary: CharaDashaSummary,
  targetJd: number,
  utcOffsetMinutes: number,
): readonly CharaPeriod[] {
  const md = summary.mahadashas.find((p) => targetJd >= p.startJd && targetJd < p.endJd);
  if (!md) return [];
  const ads = expandCharaAntardashas(chart, md, summary.daysPerYear, utcOffsetMinutes);
  const ad = ads.find((p) => targetJd >= p.startJd && targetJd < p.endJd);
  return ad ? [md, ad] : [md];
}
