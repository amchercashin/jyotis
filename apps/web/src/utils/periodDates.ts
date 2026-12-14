import { jdUtToLocalDateTime, periodLocalTimeToJd } from '@jyotish/core';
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
