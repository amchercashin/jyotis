import type { CelestialBody, DashaYearLength } from '@jyotish/ephemeris-interface';
import { getNakshatraPosition } from './zodiac.ts';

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
      // Mean tropical/sidereal solar year approximation (360° Sun transit)
      return 365.25636;
  }
}

/**
 * Чистая математическая конвертация JD (UT) -> ISO-дата/время YYYY-MM-DD (без DOM/Date-сдвигов).
 */
export function jdUtToIsoDate(jdUt: number): string {
  const z = Math.floor(jdUt + 0.5);
  const f = jdUt + 0.5 - z;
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

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export type DashaLevel = 1 | 2 | 3 | 4 | 5;

export interface DashaPeriod {
  readonly level: DashaLevel;
  readonly lord: CelestialBody;
  /** Фактическое начало периода (обрезано по дате рождения, если период шёл при рождении) */
  readonly startJd: number;
  /** Необрезанное математическое начало периода (нужно для точного деления подпериодов) */
  readonly rawStartJd: number;
  readonly endJd: number;
  readonly startDate: string;
  readonly endDate: string;
  readonly durationDays: number;
}

export interface VimshottariSummary {
  readonly birthLord: CelestialBody;
  readonly balanceFraction: number;
  readonly balanceYears: number;
  readonly daysPerYear: number;
  readonly mahadashas: readonly DashaPeriod[];
}

function buildPeriod(
  level: DashaLevel,
  lord: CelestialBody,
  rawStartJd: number,
  endJd: number,
  clipMinJd: number,
): DashaPeriod {
  const startJd = Math.max(rawStartJd, clipMinJd);
  return {
    level,
    lord,
    startJd,
    rawStartJd,
    endJd,
    startDate: jdUtToIsoDate(startJd),
    endDate: jdUtToIsoDate(endJd),
    durationDays: endJd - startJd,
  };
}

/**
 * Рассчитывает список Махадаш (120-летний цикл от рождения) по положению Луны (или иной точки).
 */
export function calculateVimshottariMahadashas(
  birthJdUt: number,
  referenceLon: number,
  yearLength: DashaYearLength = 'tropical_365_2425',
): VimshottariSummary {
  const daysPerYear = getDashaDaysPerYear(yearLength);
  const nak = getNakshatraPosition(referenceLon);
  const birthLord = nak.nakshatra.lord;
  const balanceFraction = 1 - nak.progressInNakshatra;
  const totalBirthLordYears = VIMSHOTTARI_YEARS[birthLord];
  const balanceYears = totalBirthLordYears * balanceFraction;
  const elapsedYears = totalBirthLordYears * nak.progressInNakshatra;

  const startIdx = VIMSHOTTARI_ORDER.indexOf(birthLord);
  const mahadashas: DashaPeriod[] = [];

  let cursor = birthJdUt - elapsedYears * daysPerYear;
  // Generate full 9 Mahadashas (plus 10th wrapping period to cover full 120 years from birth)
  for (let i = 0; i < 10; i++) {
    const lord = VIMSHOTTARI_ORDER[(startIdx + i) % 9]!;
    const durationDays = VIMSHOTTARI_YEARS[lord] * daysPerYear;
    const endJd = cursor + durationDays;
    mahadashas.push(buildPeriod(1, lord, cursor, endJd, birthJdUt));
    cursor = endJd;
  }

  return {
    birthLord,
    balanceFraction,
    balanceYears,
    daysPerYear,
    mahadashas,
  };
}

/**
 * Разворачивает дочерние подпериоды для любого периода уровня 1..4 (до 5-го уровня Прана-даши).
 * Корректно сохраняет пропорции необрезанного родительского периода и отсекает всё до рождения.
 */
export function expandVimshottariSubPeriods(
  parent: DashaPeriod,
  birthJdUt: number,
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
    const endJd = cursor + childDuration;
    if (endJd > birthJdUt + 1e-9) {
      children.push(buildPeriod(nextLevel, lord, cursor, endJd, birthJdUt));
    }
    cursor = endJd;
  }
  return children;
}

/**
 * Находит точную цепочку активных периодов Вимшоттари (до заданной глубины 1..5) на целевую JD.
 */
export function findActiveVimshottariChain(
  birthJdUt: number,
  referenceLon: number,
  targetJdUt: number,
  yearLength: DashaYearLength = 'tropical_365_2425',
  depth: DashaLevel = 5,
): DashaPeriod[] {
  const summary = calculateVimshottariMahadashas(birthJdUt, referenceLon, yearLength);
  const chain: DashaPeriod[] = [];

  let currentList: readonly DashaPeriod[] = summary.mahadashas;
  for (let level = 1; level <= depth; level++) {
    const found =
      currentList.find((p) => targetJdUt >= p.startJd && targetJdUt < p.endJd) ??
      currentList[currentList.length - 1];
    if (!found) break;
    chain.push(found);
    if (level < depth) {
      currentList = expandVimshottariSubPeriods(found, birthJdUt);
    }
  }
  return chain;
}
