import type {
  CalculationConfig,
  CelestialBody,
  DashaYearLength,
  EphemerisProvider,
  GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import { getNakshatraPosition, normalizeLongitude } from './zodiac.ts';

export const VIMSHOTTARI_ORDER: readonly CelestialBody[] = [
  'Ketu',
  'Venus',
  'Sun',
  'Moon',
  'Mars',
  'Rahu',
  'Jupiter',
  'Saturn',
  'Mercury',
] as const;

export const VIMSHOTTARI_YEARS: Record<CelestialBody, number> = {
  Ketu: 7,
  Venus: 20,
  Sun: 6,
  Moon: 10,
  Mars: 7,
  Rahu: 18,
  Jupiter: 16,
  Saturn: 19,
  Mercury: 17,
};

export const VIMSHOTTARI_TOTAL_YEARS = 120;

export function getDashaDaysPerYear(yearLength: DashaYearLength): number {
  switch (yearLength) {
    case 'tropical_365_2425':
      return 365.2425;
    case 'sidereal_365_25636':
      return 365.25636;
    case 'savana_360_days':
      return 360.0;
    case 'solar_360_deg':
      return 365.25636;
  }
}

/**
 * Конвертирует JD (UT) в локальную дату и время (YYYY-MM-DD и YYYY-MM-DD HH:MM) с учётом utcOffsetMinutes.
 */
export function jdUtToLocalDateTime(
  jdUt: number,
  utcOffsetMinutes = 0,
): { date: string; dateTime: string } {
  const localJd = jdUt + utcOffsetMinutes / 1440;
  // Round to nearest minute so 23:59:59.8 doesn't display as 23:60
  const roundedJd = Math.round((localJd + 0.5) * 1440) / 1440 - 0.5;
  const z = Math.floor(roundedJd + 0.5);
  const f = roundedJd + 0.5 - z;
  let a = z;
  if (z >= 2299161) {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);

  const dayFloat = b - d - Math.floor(30.6001 * e) + f;
  const day = Math.floor(dayFloat);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;

  const totalMin = Math.round(f * 1440) % 1440;
  const hh = Math.floor(totalMin / 60);
  const mm = totalMin % 60;

  const date = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const dateTime = `${date} ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  return { date, dateTime };
}

/**
 * Inverse of jdUtToLocalDateTime at minute precision. Period dates always use a
 * fixed offset and the 1582 calendar switch, independent of the host time zone.
 */
export function periodLocalTimeToJd(value: string, utcOffsetMinutes: number): number | null {
  const fields = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!fields || !Number.isFinite(utcOffsetMinutes)) return null;
  const year = Number(fields[1]),
    month = Number(fields[2]),
    day = Number(fields[3]);
  const hours = Number(fields[4]),
    minutes = Number(fields[5]);
  const y = month <= 2 ? year - 1 : year;
  const m = month <= 2 ? month + 12 : month;
  const century = Math.floor(y / 100);
  const correction = value >= '1582-10-15' ? 2 - century + Math.floor(century / 4) : 0;
  const jd =
    Math.floor(365.25 * (y + 4716)) +
    Math.floor(30.6001 * (m + 1)) +
    day +
    correction -
    1524.5 +
    (hours * 60 + minutes - utcOffsetMinutes) / 1440;
  // Reject non-existent dates (including 5–14 October 1582) instead of normalizing.
  return jdUtToLocalDateTime(jd, utcOffsetMinutes).dateTime === value.replace('T', ' ') ? jd : null;
}

export function jdUtToIsoDate(jdUt: number, utcOffsetMinutes = 0): string {
  return jdUtToLocalDateTime(jdUt, utcOffsetMinutes).date;
}

/**
 * Точный расчёт даты через N солнечных (360° сидерического Солнца, Саурамана) лет от birthJdUt.
 * Решает SunLon(t) == SunLon(birth) + 360 * deltaYears методом Ньютона (сходимость < 1 сек за 4 итерации).
 */
function solveSolar360Jd(
  provider: EphemerisProvider,
  config: CalculationConfig,
  birthJdUt: number,
  birthSunLon: number,
  deltaSolarYears: number,
  observer?: GeoCoordinates,
): number {
  const meanYear = 365.256363;
  let jd = birthJdUt + deltaSolarYears * meanYear;
  const targetLon = normalizeLongitude(birthSunLon + deltaSolarYears * 360);
  const sunConfig: CalculationConfig =
    config.coordinateFrame === 'topocentric' && !observer
      ? { ...config, coordinateFrame: 'geocentric' }
      : config;

  for (let iter = 0; iter < 5; iter++) {
    const sun = provider.calcPlanet(jd, 'Sun', sunConfig, observer);
    let diff = targetLon - sun.longitude;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;
    if (Math.abs(diff) < 1e-6) break;
    const speed = sun.speedLon > 0.5 ? sun.speedLon : 0.9856;
    jd += diff / speed;
  }
  return jd;
}

export type DashaLevel = 1 | 2 | 3 | 4 | 5;

export interface DashaPeriod {
  readonly level: DashaLevel;
  readonly lord: CelestialBody;
  readonly startJd: number;
  readonly rawStartJd: number;
  readonly endJd: number;
  /** Форматированная дата (для уровней 1–3 YYYY-MM-DD, для уровней 4–5 YYYY-MM-DD HH:MM) */
  readonly startDate: string;
  readonly endDate: string;
  readonly startDateTime: string;
  readonly endDateTime: string;
  readonly durationDays: number;
}

export interface VimshottariSummary {
  readonly birthLord: CelestialBody;
  readonly balanceFraction: number;
  readonly balanceYears: number;
  readonly daysPerYear: number;
  readonly yearLength: DashaYearLength;
  readonly utcOffsetMinutes: number;
  readonly mahadashas: readonly DashaPeriod[];
}

/**
 * Extra context required by the exact `solar_360_deg` year: each dasha boundary
 * is solved from the Sun returning to its birth longitude plus the elapsed
 * multiple of 360°, rather than using a constant day count. Must be passed to
 * both `calculateVimshottariMahadashas` and `findActiveVimshottariChain` so the
 * public helper agrees with `chart.vimshottari`.
 */
export interface VimshottariSolarContext {
  readonly provider: EphemerisProvider;
  readonly config: CalculationConfig;
  readonly birthSunLon: number;
  readonly observer?: GeoCoordinates;
}

function buildPeriod(
  level: DashaLevel,
  lord: CelestialBody,
  rawStartJd: number,
  endJd: number,
  clipMinJd: number,
  utcOffsetMinutes: number,
): DashaPeriod {
  const startJd = Math.max(rawStartJd, clipMinJd);
  const s = jdUtToLocalDateTime(startJd, utcOffsetMinutes);
  const e = jdUtToLocalDateTime(endJd, utcOffsetMinutes);
  const includeTime = level >= 4;
  return {
    level,
    lord,
    startJd,
    rawStartJd,
    endJd,
    startDate: includeTime ? s.dateTime : s.date,
    endDate: includeTime ? e.dateTime : e.date,
    startDateTime: s.dateTime,
    endDateTime: e.dateTime,
    durationDays: endJd - startJd,
  };
}

export function calculateVimshottariMahadashas(
  birthJdUt: number,
  referenceLon: number,
  yearLength: DashaYearLength = 'tropical_365_2425',
  utcOffsetMinutes = 0,
  solarContext?: VimshottariSolarContext,
): VimshottariSummary {
  if (yearLength === 'solar_360_deg' && !solarContext) {
    throw new Error(
      'solar_360_deg requires solarContext with the ephemeris provider, config and birth Sun longitude',
    );
  }
  const daysPerYear = getDashaDaysPerYear(yearLength);
  const nak = getNakshatraPosition(referenceLon);
  const birthLord = nak.nakshatra.lord;
  const balanceFraction = 1 - nak.progressInNakshatra;
  const totalBirthLordYears = VIMSHOTTARI_YEARS[birthLord];
  const balanceYears = totalBirthLordYears * balanceFraction;
  const elapsedYears = totalBirthLordYears * nak.progressInNakshatra;

  const startIdx = VIMSHOTTARI_ORDER.indexOf(birthLord);
  const mahadashas: DashaPeriod[] = [];

  const useExactSolar = yearLength === 'solar_360_deg' && solarContext !== undefined;
  const yearsOffsetToJd = (deltaYears: number): number =>
    useExactSolar
      ? solveSolar360Jd(
          solarContext.provider,
          solarContext.config,
          birthJdUt,
          solarContext.birthSunLon,
          deltaYears,
          solarContext.observer,
        )
      : birthJdUt + deltaYears * daysPerYear;

  let yearCursor = -elapsedYears;
  let jdCursor = yearsOffsetToJd(yearCursor);

  for (let i = 0; i < 10; i++) {
    const lord = VIMSHOTTARI_ORDER[(startIdx + i) % 9]!;
    yearCursor += VIMSHOTTARI_YEARS[lord];
    const endJd = yearsOffsetToJd(yearCursor);
    mahadashas.push(buildPeriod(1, lord, jdCursor, endJd, birthJdUt, utcOffsetMinutes));
    jdCursor = endJd;
  }

  return {
    birthLord,
    balanceFraction,
    balanceYears,
    daysPerYear,
    yearLength,
    utcOffsetMinutes,
    mahadashas,
  };
}

export function expandVimshottariSubPeriods(
  parent: DashaPeriod,
  birthJdUt: number,
  utcOffsetMinutes = 0,
): DashaPeriod[] {
  if (parent.level >= 5) return [];
  const nextLevel = (parent.level + 1) as DashaLevel;
  const startIdx = VIMSHOTTARI_ORDER.indexOf(parent.lord);
  const rawDuration = parent.endJd - parent.rawStartJd;
  const children: DashaPeriod[] = [];

  let cursor = parent.rawStartJd;
  for (let i = 0; i < 9; i++) {
    const lord = VIMSHOTTARI_ORDER[(startIdx + i) % 9]!;
    const childDuration = (rawDuration * VIMSHOTTARI_YEARS[lord]) / VIMSHOTTARI_TOTAL_YEARS;
    // Force the final boundary to match the parent exactly at every depth.
    const endJd = i === 8 ? parent.endJd : cursor + childDuration;
    if (endJd > birthJdUt + 1e-9) {
      children.push(buildPeriod(nextLevel, lord, cursor, endJd, birthJdUt, utcOffsetMinutes));
    }
    cursor = endJd;
  }
  return children;
}

export function findActiveVimshottariChainFromSummary(
  summary: VimshottariSummary,
  birthJdUt: number,
  targetJdUt: number,
  depth: DashaLevel = 5,
): DashaPeriod[] {
  if (targetJdUt < birthJdUt - 1e-9) return [];

  const lastEnd = summary.mahadashas[summary.mahadashas.length - 1]?.endJd ?? birthJdUt;
  if (targetJdUt >= lastEnd) return [];

  const chain: DashaPeriod[] = [];
  let currentList: readonly DashaPeriod[] = summary.mahadashas;
  for (let level = 1; level <= depth; level++) {
    const found = currentList.find((p) => targetJdUt >= p.startJd - 1e-9 && targetJdUt < p.endJd);
    if (!found) break;
    chain.push(found);
    if (level < depth) {
      currentList = expandVimshottariSubPeriods(found, birthJdUt, summary.utcOffsetMinutes);
    }
  }
  return chain;
}

export function findActiveVimshottariChain(
  birthJdUt: number,
  referenceLon: number,
  targetJdUt: number,
  yearLength: DashaYearLength = 'tropical_365_2425',
  depth: DashaLevel = 5,
  utcOffsetMinutes = 0,
  solarContext?: VimshottariSolarContext,
): DashaPeriod[] {
  if (targetJdUt < birthJdUt - 1e-9) return [];

  const summary = calculateVimshottariMahadashas(
    birthJdUt,
    referenceLon,
    yearLength,
    utcOffsetMinutes,
    solarContext,
  );
  return findActiveVimshottariChainFromSummary(summary, birthJdUt, targetJdUt, depth);
}
