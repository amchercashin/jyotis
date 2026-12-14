import { describe, it, expect } from 'vitest';
import { cityDayBounds, type Hora } from '@jyotish/core';
import { dayClock, daySuggestions } from '../src/utils/daySchedule.ts';

describe('daily activities and local time labels', () => {
  const day = {
    start: 0,
    end: 100,
    civilHoras: [
      { start: 0, end: 15, night: true, lord: 'Moon' },
      { start: 15, end: 45, night: false, lord: 'Mercury' },
      { start: 45, end: 90, night: false, lord: 'Sun' },
      { start: 90, end: 100, night: true, lord: 'Mercury' },
    ] satisfies Hora[],
    rahu: { start: 22, end: 34 },
  };
  it('excludes elapsed times and Rahu Kalam, including the instant a window ends', () => {
    const split = daySuggestions(day, 'Mercury', 21);
    expect(split.windows.map((h) => [h.start, h.end])).toEqual([
      [15, 22],
      [34, 45],
      [90, 100],
    ]);
    const cutoff = daySuggestions(day, 'Mercury', 22);
    expect(cutoff.current?.lord).toBe('Mercury');
    expect(cutoff.inRahu).toBe(true);
    expect(cutoff.windows[0]?.start).toBe(34);
    expect(daySuggestions(day, 'Mercury', 34).inRahu).toBe(false);
    expect(daySuggestions(day, 'Moon', 15).windows).toHaveLength(0);
    expect(daySuggestions(day, 'Mercury', 100).windows).toHaveLength(3);
    expect(daySuggestions(day, 'Mercury', -1).windows).toHaveLength(3);
  });
  it('disambiguates repeated times without adding an offset to every hour', () => {
    const zone = 'America/New_York';
    const { start, end } = cityDayBounds('2027-11-07', zone);
    const { time, range, change } = dayClock(zone, start, end);
    expect(change).toEqual({ before: 'UTC-4', after: 'UTC-5' });
    expect(range(Date.parse('2027-11-07T05:30Z'), Date.parse('2027-11-07T06:30Z'))).toBe(
      '01:30 UTC-4–01:30 UTC-5',
    );
    expect(time(Date.parse('2027-11-07T20:30Z'))).toBe('15:30');
    expect(time(end)).toBe('24:00');
    expect(range(start + 3000, start + 7000)).toBe('00:00:03–00:00:07');
  });
  it('supports the half-hour clock change on Lord Howe Island', () => {
    const zone = 'Australia/Lord_Howe';
    const { start, end } = cityDayBounds('2025-04-06', zone);
    const { range } = dayClock(zone, start, end);
    expect(range(Date.parse('2025-04-05T14:40Z'), Date.parse('2025-04-05T15:10Z'))).toBe(
      '01:40 UTC+11–01:40 UTC+10:30',
    );
  });
  it('marks post-midnight white-night sunset times with (+1)', () => {
    const zone = 'Atlantic/Reykjavik';
    const { start, end } = cityDayBounds('2025-06-21', zone);
    const { time } = dayClock(zone, start, end);
    expect(time(end)).toBe('24:00');
    expect(time(Date.parse('2025-06-22T00:03:00Z'))).toBe('00:03 (+1)');
  });
});
