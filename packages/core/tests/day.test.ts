import { beforeAll, afterAll, it, expect } from 'vitest';
import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import { calculateDay, cityDayBounds, cityDate, LIMBS, PRESET_CLASSIC_RU } from '../src/index.ts';
const provider = new SwissEphemerisWasmProvider();
beforeAll(async () => {
  await provider.init();
});
afterAll(() => provider.dispose());
it('uses IANA day boundaries at DST, half-hour offsets, skipped dates and year changes', () => {
  for (const [date, hours] of [
    ['2025-03-09', 23],
    ['2025-11-02', 25],
  ] as const) {
    const { start, end } = cityDayBounds(date, 'America/New_York');
    expect(end - start).toBe(hours * 3600000);
    expect(cityDate(start, 'America/New_York')).toBe(date);
    expect(cityDate(end - 1, 'America/New_York')).toBe(date);
  }
  expect(new Date(cityDayBounds('2026-01-01', 'Asia/Kolkata').start).toISOString()).toBe(
    '2025-12-31T18:30:00.000Z',
  );
  expect(() => cityDayBounds('2011-12-30', 'Pacific/Apia')).toThrow();
  expect(() => cityDayBounds('2025-02-29', 'UTC')).toThrow();
});
it('matches the Delhi 14 Jan 2025 Drik Panchang transitions to two minutes', () => {
  // https://www.drikpanchang.com/iskcon/panchang/iskcon-detailed-day-panchang.html?date=14%2F01%2F2025&time-format=24hour
  const day = calculateDay(provider, {
    date: '2025-01-14',
    timeZone: 'Asia/Kolkata',
    observer: { latitude: 28.6139, longitude: 77.209 },
    config: PRESET_CLASSIC_RU,
  });
  const minutes = (ms: number) => (ms - day.start) / 60000;
  expect(day.spans.nakshatra[0]!.en).toBe('Punarvasu');
  expect(Math.abs(minutes(day.spans.nakshatra[0]!.end) - 617)).toBeLessThan(2);
  expect(
    day.spans.karana.some((s) => s.en === 'Balava' && Math.abs(minutes(s.end) - 934) < 2),
  ).toBe(true);
  expect(Math.abs(minutes(day.rise!) - 435)).toBeLessThan(2);
  expect(Math.abs(minutes(day.set!) - 1066)).toBeLessThan(2);
  expect(day.horas).toHaveLength(12);
  expect(day.horas.slice(0, 3).map((h) => h.lord)).toEqual(['Mars', 'Sun', 'Venus']);
  expect(day.horas.at(-1)?.end).toBe(day.set);
  expect(day.spans.vara.map((v) => v.en)).toEqual(['Monday', 'Tuesday']);
  expect(day.spans.vara[1]!.start).toBe(day.rise);
  expect(day.rahu!.start).toBeCloseTo(day.rise! + ((day.set! - day.rise!) * 6) / 8);
  for (const limb of LIMBS) {
    const rows = day.spans[limb];
    expect(rows[0]!.start).toBe(day.start);
    expect(rows.at(-1)!.end).toBe(day.end);
    rows.forEach((row, i) => {
      expect(row.start).toBeLessThan(row.end);
      if (i) expect(rows[i - 1]!.end).toBe(row.start);
    });
  }
});
it('does not invent sunrise windows in the polar night', () => {
  const day = calculateDay(provider, {
    date: '2025-12-21',
    timeZone: 'Europe/Oslo',
    observer: { latitude: 69.65, longitude: 18.96 },
    config: PRESET_CLASSIC_RU,
  });
  expect(day.rahu).toBeNull();
  expect(day.horas).toEqual([]);
  expect(day.spans.vara).toEqual([]);
  expect(day.spans.tithi.length).toBeGreaterThan(0);
});
