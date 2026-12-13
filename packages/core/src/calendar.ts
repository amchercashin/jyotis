import type { CalendarSystem } from '@jyotish/ephemeris-interface';

function usesJulianLeapRule(year: number, month: number, calendar: CalendarSystem): boolean {
  if (calendar === 'julian') return true;
  if (calendar === 'gregorian') return false;
  // 'auto': Julian before Oct 15, 1582 (matches SwissEphemerisWasmProvider.resolveCalendarFlag)
  return year < 1582 || (year === 1582 && month < 10);
}

export function isLeapYear(
  year: number,
  calendar: CalendarSystem = 'gregorian',
  month = 2,
): boolean {
  if (usesJulianLeapRule(year, month, calendar)) {
    return year % 4 === 0;
  }
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(
  year: number,
  month: number,
  calendar: CalendarSystem = 'auto',
): number {
  if (month === 2) {
    return isLeapYear(year, calendar, 2) ? 29 : 28;
  }
  if (month === 4 || month === 6 || month === 9 || month === 11) {
    return 30;
  }
  return 31;
}

export function isCalendarSystem(value: unknown): value is CalendarSystem {
  return value === 'auto' || value === 'gregorian' || value === 'julian';
}

export function isValidIsoLocalDateTime(value: string, calendar: CalendarSystem = 'auto'): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!m || !isCalendarSystem(calendar)) return false;
  const year = Number(m[1]),
    month = Number(m[2]),
    day = Number(m[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > getDaysInMonth(year, month, calendar))
    return false;
  if (calendar === 'auto' && year === 1582 && month === 10 && day >= 5 && day <= 14) return false;
  return Number(m[4]) <= 23 && Number(m[5]) <= 59 && Number(m[6] ?? 0) <= 59;
}
