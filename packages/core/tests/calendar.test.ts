import { describe, expect, it } from 'vitest';
import { toGregorianLocalDateTime, toAutoLocalDateTime } from '../src/calendar.ts';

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

it('preserves the physical date of explicit Gregorian records in auto-calendar formats', () => {
  expect(toAutoLocalDateTime('1582-10-14T10:12', 'gregorian')).toBe('1582-10-04T10:12');
  expect(toAutoLocalDateTime('1582-10-15T10:12', 'gregorian')).toBe('1582-10-15T10:12');
  for (const year of ['0001', '0100', '0538', '1200', '1500', '1582']) {
    for (const date of ['01-01', '03-01', '10-13', '12-31']) {
      const iso = year + '-' + date + 'T00:34:56';
      expect(toGregorianLocalDateTime(toAutoLocalDateTime(iso, 'gregorian'))).toBe(iso);
    }
  }
});
