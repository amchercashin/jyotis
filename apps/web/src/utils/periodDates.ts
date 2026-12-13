import { jdUtToLocalDateTime } from '@jyotish/core';
import type { Locale } from '../i18n/terms.ts';
import {
  formatIsoDateForDisplay,
  formatIsoTimeForDisplay,
  getDateFormatSpec,
  type ClockFormat,
  type DateFormatId,
} from './dateTimeInput.ts';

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
