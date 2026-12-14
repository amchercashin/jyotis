// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { periodLocalTimeToJd } from '@jyotish/core';
import { resolveTimezone, type TzDatabase } from '@jyotish/geo';
import { EventControls } from '../src/components/EventControls.tsx';
import { NOW_AT_BIRTHPLACE, useEventTime, type EventSelection } from '../src/hooks/useEventTime.ts';
import * as geo from '../src/services/geoService.ts';
import { adjacentEventTime, periodDisplay, shiftEventTime } from '../src/utils/periodDates.ts';

const db = JSON.parse(
  gunzipSync(
    readFileSync(
      resolve(
        dirname(fileURLToPath(import.meta.url)),
        '../../../packages/geo/data/tz-transitions.json.gz',
      ),
    ),
  ).toString(),
) as TzDatabase;
const birth = {
  latitude: 55.75,
  longitude: 37.61,
  elevationMeters: 12,
  regionCode: undefined,
  ianaTimezone: 'Europe/Moscow',
  utcOffsetMinutes: 240,
  isManualOffset: false,
};
const nyc = {
  nameRu: 'Нью-Йорк',
  nameEn: 'New York',
  country: 'US',
  regionCode: 'US-NY',
  id: 1,
  population: 1,
  aliases: [],
  latitude: 40.71,
  longitude: -74,
  ianaTimezone: 'America/New_York',
};
const jd = periodLocalTimeToJd('2025-07-15T12:25', 0)! + 53 / 86400;
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('time of an event stays independent of the birth editor', () => {
  it('steps by a local day, including leap days, the calendar change and range limits', () => {
    expect(adjacentEventTime('2024-03-01T02:30', -1)).toBe('2024-02-29T02:30');
    expect(adjacentEventTime('2024-03-09T02:30', 1)).toBe('2024-03-10T02:30');
    expect(adjacentEventTime('1582-10-04T23:45', 1)).toBe('1582-10-15T23:45');
    expect(adjacentEventTime('9999-12-31T00:01', 1)).toBeNull();
    expect(adjacentEventTime('0001-01-01T00:01', -1)).toBeNull();
    expect(adjacentEventTime('', 1)).toBeNull();
    expect(shiftEventTime('2025-01-31T10:15', 'month', 1)).toBe('2025-02-28T10:15');
    expect(shiftEventTime('2024-01-31T10:15', 'month', 1)).toBe('2024-02-29T10:15');
    expect(shiftEventTime('2024-02-29T10:15', 'year', 1)).toBe('2025-02-28T10:15');
    expect(shiftEventTime('2026-06-15T12:00', 'day', -7)).toBe('2026-06-08T12:00');
  });
  it('tracks one current instant across cities and shows full local minutes', () => {
    const { result, rerender } = renderHook((s: EventSelection) => useEventTime(s, birth, jd), {
      initialProps: NOW_AT_BIRTHPLACE,
    });
    expect(result.current.date).toBe('2025-07-15T15:25');
    expect(result.current.targetJd).toBe(jd);
    rerender({ ...NOW_AT_BIRTHPLACE, city: nyc });
    expect(result.current.date).toBe('2025-07-15T08:25');
    expect(result.current.targetJd).toBe(jd);
    expect(result.current.observer).toEqual({ latitude: 40.71, longitude: -74 });
    expect(birth.utcOffsetMinutes).toBe(240);
  });
  it('rejects a gap, requires the DST fold to be chosen and never reuses a previous event', async () => {
    vi.spyOn(geo, 'resolveHistoricalTimezone').mockImplementation(async (...args) =>
      resolveTimezone(db, ...args),
    );
    const selection = { ...NOW_AT_BIRTHPLACE, city: nyc, time: '2024-03-10T02:30' };
    const { result, rerender } = renderHook((s: EventSelection) => useEventTime(s, birth, jd), {
      initialProps: selection as EventSelection,
    });
    await waitFor(() => expect(result.current.problem).toBe('gap'));
    expect(result.current.targetJd).toBeNull();
    const fold = { ...selection, time: '2024-11-03T01:30' };
    rerender(fold);
    await waitFor(() => expect(result.current.problem).toBe('fold'));
    expect(result.current.targetJd).toBeNull();
    rerender({ ...fold, fold: -240 });
    const earlier = result.current.targetJd!;
    expect(earlier).toBe(periodLocalTimeToJd('2024-11-03T05:30', 0));
    rerender({ ...fold, fold: -300 });
    expect((result.current.targetJd! - earlier) * 24).toBeCloseTo(1, 7);
    rerender({ ...selection, city: null, time: '2001-07-10T03:10' });
    expect(result.current.targetJd).toBeNull();
    await waitFor(() => expect(result.current.offset).toBe(240));
    rerender({ ...selection, city: null, time: '2001-02-10T03:10' });
    await waitFor(() => expect(result.current.offset).toBe(180));
    rerender({ ...selection, city: null, time: '2001-02-30T03:10' });
    expect(result.current.targetJd).toBeNull();
    expect(result.current.problem).toBe('invalid');
  });
  it('honours explicit offsets and renders intervals in the user’s calendar display format', () => {
    const { result } = renderHook(() =>
      useEventTime({ ...NOW_AT_BIRTHPLACE, time: '2000-01-01T17:30', fixed: 330 }, birth, jd),
    );
    expect(result.current.targetJd).toBe(2451545);
    expect(periodDisplay('ru', 'dmy-dot', '24h', 330)(2451545)).toBe('01.01.2000 17:30');
    expect(periodDisplay('en', 'mdy-slash', '12h', -180)(2451545)).toBe('01/01/2000 09:00 AM');
    expect(periodDisplay('en', 'ymd-dash', '24h', 780)(2451545, false)).toBe('2000-01-02');
  });

  it('uses masked DateInput/TimeInput in EventControls and accepts pre-1582 Julian leap dates', () => {
    const onChange = vi.fn();
    const { result } = renderHook(() =>
      useEventTime({ ...NOW_AT_BIRTHPLACE, time: '1500-02-28T14:30', fixed: 0 }, birth, jd),
    );
    render(
      <EventControls
        locale="ru"
        selection={{ ...NOW_AT_BIRTHPLACE, time: '1500-02-28T14:30', fixed: 0 }}
        clock={result.current}
        anonymize={false}
        onChange={onChange}
        hint={false}
        dismiss={vi.fn()}
        dateFormatId="dmy-dot"
        clockFormat="24h"
      />,
    );
    const dateInput = screen.getByLabelText('Дата события') as HTMLInputElement;
    expect(dateInput.type).toBe('text');
    expect(dateInput.value).toBe('28.02.1500');
    fireEvent.change(dateInput, { target: { value: '29.02.1500' } });
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ time: '1500-02-29T14:30', fold: null }),
    );
  });
});
