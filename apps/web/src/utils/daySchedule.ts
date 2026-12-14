import { horaWindows, type DayResult, type SevenGraha } from '@jyotish/core';

const MINUTE = 60000;

/** Intervals shown on a selected date are half-open. Hide elapsed suggestions
 * only for today, so someone reviewing an earlier date still has its whole day. */
export function daySuggestions(
  day: Pick<DayResult, 'start' | 'end' | 'civilHoras' | 'rahu'>,
  lord: SevenGraha,
  now: number,
) {
  const today = now >= day.start && now < day.end;
  const windows = horaWindows(day, lord);
  return {
    today,
    windows: today ? windows.filter((h) => h.end > now) : windows,
    current: day.civilHoras.find((h) => h.start <= now && now < h.end),
    inRahu: Boolean(day.rahu && day.rahu.start <= now && now < day.rahu.end),
  };
}

export function dayClock(zone: string, start: number, end: number) {
  const hm = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const hms = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const zoneFmt = new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: 'shortOffset' });
  const offset = (ms: number) =>
    zoneFmt
      .formatToParts(ms)
      .find((p) => p.type === 'timeZoneName')
      ?.value.replace('GMT', 'UTC') ?? '';
  const before = offset(start);
  const after = offset(end - 1);
  const change = before !== after ? { before, after } : null;
  const delta = end - start - 1440 * MINUTE;
  const time = (ms: number, seconds = false) => {
    if (ms === end) return '24:00';
    const value = (seconds ? hms : hm).format(ms);
    if (ms > end) return `${value} (+1)`;
    // A wall time in a fall-back fold is not a unique identifier.
    if (change && delta > 0) {
      const wall = hm.format(ms);
      if (hm.format(ms + delta) === wall || hm.format(ms - delta) === wall) {
        return `${value} ${offset(ms)}`;
      }
    }
    return value;
  };
  const range = (from: number, to: number) => {
    const a = time(from);
    const b = time(to);
    if (a === b) return `${time(from, true)}–${time(to, true)}`;
    return `${a}–${b}`;
  };
  return { time, range, change };
}
