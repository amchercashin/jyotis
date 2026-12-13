import { describe, expect, it } from 'vitest';
import { toGregorianLocalDateTime } from '../src/calendar.ts';

describe('calendar labels for civil time zones', () => {
  it.each([
    ['1582-10-04', 'auto', '1582-10-14'],
    ['1582-10-15', 'auto', '1582-10-15'],
    ['1900-02-28', 'julian', '1900-03-12'],
    ['1900-02-29', 'julian', '1900-03-13'],
    ['1900-03-01', 'julian', '1900-03-14'],
    ['1917-10-25', 'julian', '1917-11-07'],
    ['1917-10-25', 'auto', '1917-10-25'],
    ['1917-10-25', 'gregorian', '1917-10-25'],
    ['1999-12-31', 'julian', '2000-01-13'],
    ['2100-03-01', 'julian', '2100-03-15'],
    ['0099-03-01', 'julian', '0099-02-27'],
  ] as const)('converts %s (%s) without shifting time of day', (date, calendar, expected) => {
    expect(toGregorianLocalDateTime(date + 'T23:01:45', calendar)).toBe(expected + 'T23:01:45');
  });
});
