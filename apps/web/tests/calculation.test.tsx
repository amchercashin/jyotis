// @vitest-environment happy-dom

import { type FullChartResult, PRESET_CLASSIC_RU } from '@jyotish/core';
import type { TimezoneResolution } from '@jyotish/geo';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useChartCalculation } from '../src/hooks/useChartCalculation.ts';
import { type ComputeResponse, sharedComputeService } from '../src/services/computeService.ts';
import * as geo from '../src/services/geoService.ts';

vi.mock('../src/services/bootProgress.ts', () => ({
  reportBootProgress: vi.fn(),
  finishBootScreen: vi.fn(),
}));
vi.mock('@jyotish/rules', () => ({ evaluateChartYogas: () => ({ yogas: [] }) }));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function options() {
  return {
    subjectKey: 'A/1',
    localDateTimeIso: '1917-10-25T01:23:45',
    calendar: 'julian' as const,
    ianaTimezone: 'Europe/Moscow',
    regionCode: undefined,
    utcOffsetMinutes: 180,
    isManualOffset: false,
    onSyncUtcOffset: vi.fn(),
    latitude: 55.75,
    longitude: 37.61,
    elevationMeters: undefined,
    calcConfig: PRESET_CLASSIC_RU,
    terminology: 'localized' as const,
  };
}
function zone(utcOffsetMinutes: number) {
  return { utcOffsetMinutes } as TimezoneResolution;
}
function computed(jdUt: number) {
  return { result: { jdUt } as FullChartResult, version: '1', computeMs: 12 };
}
function advance(ms = 140) {
  return act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

describe('Birth chart request identity', () => {
  it('looks up Julian labels as civil dates, leaving the calendar supplied to Swiss intact', async () => {
    const params = options();
    const lookup = vi.spyOn(geo, 'resolveHistoricalTimezone').mockResolvedValue(zone(150));
    const calculate = vi
      .spyOn(sharedComputeService, 'calcFullChart')
      .mockResolvedValue(computed(1));
    const { result, rerender } = renderHook(useChartCalculation, { initialProps: params });
    await advance(0); // resolve the civil zone and schedule the worker
    await advance();
    expect(lookup).toHaveBeenCalledWith('Europe/Moscow', '1917-11-07T01:23:45', 37.61, undefined);
    expect(calculate.mock.calls[0]?.[0]).toMatchObject({
      year: 1917,
      month: 10,
      day: 25,
      calendar: 'julian',
    });
    expect(calculate.mock.calls[0]?.[3]).toBe(150);
    expect(params.onSyncUtcOffset).toHaveBeenCalledWith(150);
    expect(result.current.calcState.loading).toBe(true);
    rerender({ ...params, utcOffsetMinutes: 150 });
    expect(result.current.calcState.result?.jdUt).toBe(1);
    expect(result.current.calcState.loading).toBe(false);
    expect(calculate).toHaveBeenCalledOnce();
  });

  it('immediately removes the previous chart on switch and ignores out-of-order worker results', async () => {
    const params = { ...options(), ianaTimezone: 'UTC', isManualOffset: true };
    let release!: (response: ComputeResponse<FullChartResult>) => void;
    const calculate = vi
      .spyOn(sharedComputeService, 'calcFullChart')
      .mockResolvedValueOnce(computed(1))
      .mockReturnValueOnce(
        new Promise((resolve) => {
          release = resolve;
        }),
      )
      .mockResolvedValue(computed(3));
    const { result, rerender } = renderHook(useChartCalculation, { initialProps: params });
    await advance();
    expect(result.current.calcState.result?.jdUt).toBe(1);
    rerender({ ...params, latitude: 39.9 });
    expect(result.current.calcState.loading).toBe(true);
    await advance();
    expect(calculate).toHaveBeenCalledTimes(2);
    rerender({ ...params, subjectKey: 'B/2' });
    expect(result.current.calcState.result).toBeUndefined();
    expect(result.current.yogaReport).toBeNull();
    await advance();
    await act(async () => {
      release(computed(2));
    });
    expect(result.current.calcState.result?.jdUt).toBe(3);
    rerender({ ...params, localDateTimeIso: '1900-02-30T00:00:00' });
    expect(result.current.calcState.result).toBeUndefined();
    expect(result.current.validDate).toBe(false);
    await advance();
    expect(calculate).toHaveBeenCalledTimes(3);
  });

  it('never reuses an earlier time zone after a failed or cancelled lookup', async () => {
    const params = options();
    let release!: (resolution: TimezoneResolution) => void;
    vi.spyOn(geo, 'resolveHistoricalTimezone')
      .mockResolvedValueOnce(zone(180))
      .mockReturnValueOnce(
        new Promise((resolve) => {
          release = resolve;
        }),
      )
      .mockRejectedValueOnce(new Error('offline'));
    const calculate = vi
      .spyOn(sharedComputeService, 'calcFullChart')
      .mockResolvedValue(computed(4));
    const { result, rerender } = renderHook(useChartCalculation, { initialProps: params });
    await advance();
    await advance();
    expect(result.current.tzResolution?.utcOffsetMinutes).toBe(180);
    expect(calculate).toHaveBeenCalledTimes(1);
    rerender({ ...params, ianaTimezone: 'Europe/Paris' });
    expect(result.current.tzResolution).toBeNull();
    expect(result.current.calcState.loading).toBe(true);
    rerender({ ...params, ianaTimezone: 'America/New_York' });
    await advance();
    await act(async () => {
      release(zone(60));
    });
    expect(params.onSyncUtcOffset).not.toHaveBeenCalled();
    expect(result.current.tzResolution).toBeNull();
    expect(result.current.zoneFailed).toBe(true);
    // A failed lookup must leave the chart not-ready: no request with the old
    // UTC+3 offset, and the previously computed result must not be shown.
    await advance();
    expect(calculate).toHaveBeenCalledTimes(1);
    expect(result.current.calcState.loading).toBe(true);
    expect(result.current.calcState.result).toBeUndefined();
  });
});
