import type {
  CalculationConfig,
  EphemerisProvider,
  GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import { calculatePanchanga, type PanchangaResult } from './panchanga.ts';

const JD_EPOCH = 2440587.5;
const DAY = 86400000;
export const toJd = (ms: number) => JD_EPOCH + ms / DAY;
export const fromJd = (jd: number) => Math.round((jd - JD_EPOCH) * DAY);

export function cityDate(ms: number, timeZone: string): string {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ms);
}

/** Find the first real instant of the city's civil day, including days with no 00:00. */
export function cityDayBounds(date: string, timeZone: string) {
  const approximate = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(approximate) || new Date(approximate).toISOString().slice(0, 10) !== date)
    throw new RangeError('Invalid date');
  const format = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const boundary = (target: string) => {
    let low = approximate - 2 * DAY,
      high = approximate + 3 * DAY;
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2);
      if (format.format(mid) < target) low = mid;
      else high = mid;
    }
    return high;
  };
  const start = boundary(date);
  if (format.format(start) !== date) throw new RangeError('Civil day skipped in this zone');
  const end = boundary(new Date(approximate + DAY).toISOString().slice(0, 10));
  return { start, end, weekday: new Date(approximate).getUTCDay() };
}

export interface DayRequest {
  date: string;
  timeZone: string;
  observer: GeoCoordinates;
  config: CalculationConfig;
}

export type Limb = 'vara' | 'tithi' | 'nakshatra' | 'yoga' | 'karana';
export const LIMBS: readonly Limb[] = ['vara', 'tithi', 'nakshatra', 'yoga', 'karana'];
export interface DaySpan {
  start: number;
  end: number;
  ru: string;
  en: string;
  number: number;
}

export function calculateDay(
  provider: EphemerisProvider,
  { date, timeZone, observer, config }: DayRequest,
) {
  const { start, end, weekday } = cityDayBounds(date, timeZone);
  // Never turn polar fallback times into recommendations.
  const sun = provider.calcSunRiseSet(toJd(start), observer, { ...config, polarFallback: 'none' });
  const inDay = (jd: number | null) =>
    jd !== null && fromJd(jd) >= start && fromJd(jd) < end && !sun.usedFallback ? fromJd(jd) : null;
  const rise = inDay(sun.sunriseJdUt),
    set = inDay(sun.sunsetJdUt);
  const part = [8, 2, 7, 5, 6, 4, 3][weekday]!;
  const eighth = rise !== null && set !== null && set > rise ? (set - rise) / 8 : 0;
  const rahu =
    rise !== null && eighth > 0
      ? { start: rise + (part - 1) * eighth, end: rise + part * eighth }
      : null;
  function at(ms: number) {
    const jd = toJd(ms);
    const before = rise !== null && ms < rise;
    const sunLon = provider.calcPlanet(jd, 'Sun', config, observer).longitude;
    const moonLon = provider.calcPlanet(jd, 'Moon', config, observer).longitude;
    // Only the five limbs are needed, skip upagraha house calculations.
    return calculatePanchanga(
      provider,
      sunLon,
      moonLon,
      observer,
      config,
      { isDayBirth: false, intervalStartJd: null, intervalEndJd: null },
      before ? (weekday + 6) % 7 : weekday,
      before,
    );
  }
  const spans: Record<Limb, DaySpan[]> = {
    vara: [],
    tithi: [],
    nakshatra: [],
    yoga: [],
    karana: [],
  };
  function value(p: PanchangaResult, limb: Limb) {
    if (limb === 'vara') return { ...p.vara, number: p.vara.weekday };
    if (limb === 'nakshatra') return p.nakshatra.info;
    return p[limb];
  }
  function append(limb: Limb, ms: number, p: PanchangaResult) {
    const { ru, en, number } = value(p, limb);
    const last = spans[limb].at(-1);
    if (last) last.end = ms;
    spans[limb].push({ start: ms, end, ru, en, number });
  }
  const initial = at(start);
  for (const limb of LIMBS) if (limb !== 'vara' || rise !== null) append(limb, start, initial);
  // One hour is shorter than a karana, the shortest of the five limbs.
  // Bracket each change separately, then bisect to within one second.
  for (let left = start; left < end - 1; ) {
    const right = Math.min(left + 3600000, end - 1);
    const next = at(right);
    for (const limb of LIMBS) {
      const previous = spans[limb].at(-1);
      if (!previous || previous.number === value(next, limb).number) continue;
      let lo = left,
        hi = right;
      while (hi - lo > 1000) {
        const mid = Math.floor((lo + hi) / 2);
        if (value(at(mid), limb).number === previous.number) lo = mid;
        else hi = mid;
      }
      append(limb, limb === 'vara' && rise !== null ? rise : hi, next);
    }
    left = right;
  }
  // Twelve proportional daytime horas, beginning with the weekday lord.
  const cycle = ['Sun', 'Venus', 'Mercury', 'Moon', 'Saturn', 'Jupiter', 'Mars'] as const;
  const first = cycle.indexOf(spans.vara.length ? at(rise!).vara.lord : 'Sun');
  const horas =
    rise !== null && set !== null && set > rise
      ? Array.from({ length: 12 }, (_, i) => ({
          start: rise + ((set - rise) * i) / 12,
          end: rise + ((set - rise) * (i + 1)) / 12,
          lord: cycle[(first + i) % 7]!,
        }))
      : [];
  return { date, start, end, rise, set, rahu, spans, weekday, horas };
}
export type DayResult = ReturnType<typeof calculateDay>;
