import type {
  CalculationConfig,
  EphemerisProvider,
  GeoCoordinates,
} from '@jyotish/ephemeris-interface';
import { calculatePanchanga, type PanchangaResult } from './panchanga.ts';
import type { SevenGraha } from './zodiac.ts';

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

const cycle = ['Sun', 'Venus', 'Mercury', 'Moon', 'Saturn', 'Jupiter', 'Mars'] as const;

export interface Hora {
  readonly start: number;
  readonly end: number;
  readonly lord: SevenGraha;
  readonly night: boolean;
}

// Divide elapsed time, not the span between wall-clock readings. In particular,
// a night in which DST ends is longer even though a clock repeats the same hour.
function divideHoras(start: number, end: number, first: SevenGraha, night: boolean): Hora[] {
  const offset = cycle.indexOf(first) + (night ? 12 : 0);
  return Array.from({ length: 12 }, (_, i) => ({
    start: start + ((end - start) * i) / 12,
    end: start + ((end - start) * (i + 1)) / 12,
    lord: cycle[(offset + i) % 7]!,
    night,
  }));
}

/** Find whole or partial matching horas, excluding any overlap with Rahu Kalam. */
export function horaWindows(day: Pick<DayResult, 'civilHoras' | 'rahu'>, lord: SevenGraha): Hora[] {
  const skip = day.rahu;
  return day.civilHoras
    .filter((h) => h.lord === lord)
    .flatMap((h) => {
      if (!skip || h.start >= skip.end || h.end <= skip.start) return [h];
      return [
        { ...h, end: skip.start },
        { ...h, start: skip.end },
      ].filter((x) => x.end > x.start);
    });
}

export function calculateDay(
  provider: EphemerisProvider,
  { date, timeZone, observer, config }: DayRequest,
) {
  const { start, end, weekday } = cityDayBounds(date, timeZone);
  // Never turn polar fallback times into recommendations.
  const actualSun = (ms: number) =>
    provider.calcSunRiseSet(toJd(ms), observer, { ...config, polarFallback: 'none' });
  const sun = actualSun(start);
  const previousWeekday = new Date(cityDate(start - 1, timeZone) + 'T00:00:00Z').getUTCDay();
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
  let approximate = false;
  function at(ms: number) {
    const jd = toJd(ms);
    const before = rise !== null && ms < rise;
    const sunPos = provider.calcPlanet(jd, 'Sun', config, observer);
    const moonPos = provider.calcPlanet(jd, 'Moon', config, observer);
    if (sunPos.ephemerisSource === 'moshier' || moonPos.ephemerisSource === 'moshier')
      approximate = true;
    // Only the five limbs are needed, skip upagraha house calculations.
    return calculatePanchanga(
      provider,
      sunPos.longitude,
      moonPos.longitude,
      observer,
      config,
      { isDayBirth: false, intervalStartJd: null, intervalEndJd: null },
      before ? previousWeekday : weekday,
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
  const horas: Hora[] = [];
  const civilHoras: Hora[] = [];
  if (rise !== null && set !== null && set > rise) {
    const lord = at(rise).vara.lord;
    horas.push(...divideHoras(rise, set, lord, false));

    // Only actual neighbouring events are usable. The calendar follows
    // midnight-to-midnight, but the planetary sequence restarts at sunrise.
    const addNight = (sunset: number, dawn: number, dayLord: SevenGraha) => {
      if (dawn <= sunset || dawn - sunset > DAY) return;
      for (const h of divideHoras(sunset, dawn, dayLord, true)) {
        const a = Math.max(start, h.start),
          b = Math.min(end, h.end);
        if (b > a) civilHoras.push({ ...h, start: a, end: b });
      }
    };
    const previous = actualSun(rise - 1.25 * DAY);
    if (
      !previous.usedFallback &&
      previous.sunsetJdUt !== null &&
      previous.sunriseJdUt !== null &&
      fromJd(previous.sunriseJdUt) < start
    ) {
      addNight(fromJd(previous.sunsetJdUt), rise, initial.vara.lord);
    }
    civilHoras.push(...horas);
    const next = actualSun(set + 1000);
    if (!next.usedFallback && next.sunriseJdUt !== null) {
      addNight(set, fromJd(next.sunriseJdUt), lord);
    }
  }
  return { date, start, end, rise, set, rahu, spans, weekday, horas, civilHoras, approximate };
}
export type DayResult = ReturnType<typeof calculateDay>;
