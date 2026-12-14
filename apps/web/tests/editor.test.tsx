// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { PRESET_JHORA_SJC, decodeChartFromHash, encodeChartToHash } from '@jyotish/core';
import { useChartEditor } from '../src/hooks/useChartEditor.ts';
import { DEMO_CHARTS } from '../src/services/chartDb.ts';
import { STARTER_CHARTS_BY_ID } from '../src/data/starterCharts.ts';
import * as geo from '../src/services/geoService.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function setup() {
  const showToast = vi.fn();
  const onChartSwitched = vi.fn();
  const hook = renderHook(() => useChartEditor({ locale: 'ru', showToast, onChartSwitched }));
  return { ...hook, showToast, onChartSwitched };
}

describe('Chart editor', () => {
  const demo = DEMO_CHARTS[0]!;
  const calcConfig = { ...PRESET_JHORA_SJC, presetId: 'custom', ketuAspects: false };
  const configRecord = {
    ...demo,
    presetId: 'custom',
    calcConfig,
    calendar: 'julian' as const,
    coordinates: { ...demo.coordinates, elevationMeters: 125 },
  };

  it('reopens a custom record and detects edits even when its preset ID is unchanged', () => {
    const { result, showToast } = setup();
    act(() => result.current.loadChartIntoEditor(configRecord));
    expect(result.current.hasUnsavedEdits).toBe(false);
    expect(result.current.calcConfig).toEqual(calcConfig);
    act(() => result.current.setCalcConfig({ ...calcConfig, ketuAspects: true }));
    expect(result.current.hasUnsavedEdits).toBe(true);
    const saved = result.current.buildCurrentRecord(null);
    expect(saved.calcConfig?.ketuAspects).toBe(true);
    act(() => result.current.loadChartIntoEditor(saved));
    expect(result.current.hasUnsavedEdits).toBe(false);
    expect(showToast).not.toHaveBeenCalled();
    act(() => result.current.loadChartIntoEditor({ ...demo, presetId: 'custom' }));
    expect(showToast).toHaveBeenCalledTimes(1);
    expect(result.current.calcConfig.presetId).toBe('classic_ru');
    expect(result.current.hasUnsavedEdits).toBe(false);
  });

  it('separates the shared calculation from edits, tags and notes', () => {
    const { result, onChartSwitched } = setup();
    const payload = decodeChartFromHash(encodeChartToHash(configRecord))!;
    act(() => result.current.loadSharedChart(payload));
    const restored = result.current.buildCurrentRecord(null);
    expect(onChartSwitched).toHaveBeenCalledOnce();
    expect(restored.calcConfig).toEqual(calcConfig);
    expect(restored.calendar).toBe('julian');
    expect(restored.isManualOffset).toBe(true);
    expect(restored.coordinates).toEqual(configRecord.coordinates);
    expect(restored.tags).toEqual([]);
    expect(restored.notes).toBe('');
    expect(restored.id).not.toBe(demo.id);
    expect(result.current.hasUnsavedEdits).toBe(false);
  });

  it('keeps user notes when changing language after saving a library chart', () => {
    const { result } = setup();
    const entry = STARTER_CHARTS_BY_ID.get(demo.id);
    expect(entry).toBeDefined();
    act(() => result.current.loadChartIntoEditor({ ...demo, notes: 'Мои наблюдения' }));
    act(() => result.current.reLocalizeFamousIfUntouched(entry, 'en'));
    expect(result.current.notes).toBe('Мои наблюдения');
    act(() => result.current.loadChartIntoEditor(demo));
    act(() => result.current.reLocalizeFamousIfUntouched(entry, 'en'));
    expect(result.current.notes).toBe(entry!.notesEn);
  });

  it('ignores an old coordinate lookup after loading another chart', async () => {
    const { result } = setup();
    let finish!: (tz: string) => void;
    vi.spyOn(geo, 'lookupTimezoneByCoords').mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      }),
    );
    act(() => result.current.setIsManualOffset(false));
    act(() => result.current.handleManualCoordsChange(20, 30));
    act(() => result.current.loadChartIntoEditor(demo));
    await act(async () => {
      finish('Asia/Kolkata');
    });
    expect(result.current.ianaTimezone).toBe(demo.ianaTimezone);
    expect(result.current.hasUnsavedEdits).toBe(false);
  });

  it('keeps the previous location name visible and warns when creating a new chart', () => {
    const { result, showToast } = setup();
    expect(result.current.locationName).toBe(demo.locationName);
    act(() => result.current.handleNewChart());
    // The city is carried over explicitly, not hidden behind empty fields.
    expect(result.current.locationName).toBe(demo.locationName);
    expect(result.current.locationCarriedOver).toBe(true);
    expect(result.current.hasUnsavedEdits).toBe(false);
    expect(showToast).toHaveBeenCalledWith(
      expect.stringContaining(demo.locationName),
      expect.objectContaining({ ms: 6500 }),
    );

    // Choosing another city acknowledges the carried-over location.
    act(() =>
      result.current.handleSelectCity({
        id: 1,
        nameRu: 'Новый город',
        nameEn: 'New City',
        aliases: [],
        country: 'RU',
        latitude: 55.1,
        longitude: 37.2,
        ianaTimezone: 'Europe/Moscow',
        population: 1000,
      }),
    );
    expect(result.current.locationName).toBe('Новый город, RU');
    expect(result.current.locationCarriedOver).toBe(false);
  });

  it('does not carry a stale non-zero UTC offset when the IANA zone is UTC', () => {
    const { result } = setup();
    act(() =>
      result.current.loadChartIntoEditor({
        ...demo,
        ianaTimezone: 'UTC',
        utcOffsetMinutes: 240,
        isManualOffset: true,
      }),
    );
    act(() => result.current.handleNewChart());
    expect(result.current.ianaTimezone).toBe('UTC');
    expect(result.current.utcOffsetMinutes).toBe(0);
  });
});
