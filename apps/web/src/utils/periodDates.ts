import { getDaysInMonth, jdUtToLocalDateTime, periodLocalTimeToJd } from '@jyotish/core';
import type { Locale } from '../i18n/terms.ts';
import {
  formatIsoDateForDisplay,
  formatIsoTimeForDisplay,
  getDateFormatSpec,
  type ClockFormat,
  type DateFormatId,
} from './dateTimeInput.ts';

/** Shift the date on the wall clock. A civil day can be shorter or longer than 24h. */
export function adjacentEventTime(value: string, step: -1 | 1) {
  const wall = periodLocalTimeToJd(value, 0);
  if (wall === null) return null;
  const next = jdUtToLocalDateTime(wall + step).dateTime.replace(' ', 'T');
  return next.length === 16 && next >= '0001-01-01T00:00' ? next : null;
}

/** Step an event wall time by days, months, or years for the chart transit scrubber. */
export function shiftEventTime(
  value: string,
  unit: 'day' | 'month' | 'year',
  delta: number,
): string | null {
  if (unit === 'day') {
    const wall = periodLocalTimeToJd(value, 0);
    if (wall === null) return null;
    const next = jdUtToLocalDateTime(wall + delta).dateTime.replace(' ', 'T');
    return next.length === 16 && next >= '0001-01-01T00:00' ? next : null;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}:\d{2})$/.exec(value);
  if (!m) return null;
  const baseYear = Number(m[1]);
  const baseMonth = Number(m[2]);
  const baseDay = Number(m[3]);
  const time = m[4]!;
  const totalMonths = baseYear * 12 + (baseMonth - 1) + (unit === 'year' ? delta * 12 : delta);
  const year = Math.floor(totalMonths / 12);
  const month = (((totalMonths % 12) + 12) % 12) + 1;
  if (year < 1 || year > 9999) return null;
  let day = Math.min(baseDay, getDaysInMonth(year, month, 'auto'));
  if (year === 1582 && month === 10 && day >= 5 && day <= 14) {
    day = delta >= 0 ? 15 : 4;
  }
  const candidate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${time}`;
  return periodLocalTimeToJd(candidate, 0) !== null ? candidate : null;
}

export function periodDisplay(
  locale: Locale,
  dateFormat: DateFormatId,
  clock: ClockFormat,
  offset: number,
) {
  const spec = getDateFormatSpec(dateFormat, locale);
  const date = (value: string) => formatIsoDateForDisplay(value.slice(0, 10), spec);
  const dateTime = (value: string) => {
    const time = formatIsoTimeForDisplay(value.slice(11, 16), clock);
    return date(value) + ' ' + time.text + (clock === '12h' ? ' ' + time.meridiem : '');
  };
  return (jd: number, full = true) => {
    const raw = jdUtToLocalDateTime(jd, offset);
    return full ? dateTime(raw.dateTime) : date(raw.date);
  };
}
