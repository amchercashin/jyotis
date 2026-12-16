// @vitest-environment happy-dom

import { decodeChartFromHash, encodeChartToHash, PRESET_JHORA_SJC } from '@jyotish/core';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { STARTER_CHARTS_BY_ID } from '../src/data/starterCharts.ts';
import { useChartEditor } from '../src/hooks/useChartEditor.ts';
import { DEMO_CHARTS } from '../src/services/chartDb.ts';
import { clearChartDraft, readChartDraft } from '../src/services/chartDraft.ts';
import * as geo from '../src/services/geoService.ts';

afterEach(() => {
  cleanup();
  clearChartDraft();
  vi.useRealTimers();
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
    // A shared-link snapshot has no saved record yet; it stays dirty so the
    // autosaved draft and beforeunload guard protect a reload before Save.
    expect(result.current.hasUnsavedEdits).toBe(true);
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

  it('replaces a manual historical LMT offset with a clean modern offset on New Chart and stays clean on auto-sync', () => {
    const { result } = setup();
    // Starter demo is Einstein (Europe/Berlin, manual LMT +00:39:57 -> 39.9504 min)
    expect(result.current.isManualOffset).toBe(true);
    expect(result.current.utcOffsetMinutes).toBeCloseTo(39.9504, 3);

    act(() => result.current.handleNewChart());
    expect(result.current.isManualOffset).toBe(false);
    expect([60, 120]).toContain(result.current.utcOffsetMinutes);
    expect(result.current.hasUnsavedEdits).toBe(false);

    // Async tzdb resolution on a pristine new chart must not mark it dirty.
    act(() => result.current.syncAutoUtcOffset(120));
    expect(result.current.utcOffsetMinutes).toBe(120);
    expect(result.current.hasUnsavedEdits).toBe(false);

    // Once the user edits the chart, auto-sync preserves dirty state.
    act(() => result.current.setChartName('Новая запись'));
    expect(result.current.hasUnsavedEdits).toBe(true);
    act(() => result.current.syncAutoUtcOffset(60));
    expect(result.current.hasUnsavedEdits).toBe(true);
  });

  it('autosaves an edited chart, flushes on pagehide/beforeunload and restores it as dirty', async () => {
    vi.useFakeTimers();
    clearChartDraft();
    const { result, unmount } = setup();
    act(() => result.current.markDraftHydrated());
    act(() => result.current.setNotes('Черновик после правки'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    const firstDraft = readChartDraft();
    expect(firstDraft?.record.notes).toBe('Черновик после правки');
    expect(firstDraft?.baseSignature).toBe(
      demo.updatedAt ? result.current.savedDraftSignature : '',
    );
    expect(firstDraft?.baseUpdatedAt).toBe(demo.updatedAt);

    // A tab can be hidden/closed before the 350 ms debounce fires.
    act(() => result.current.setNotes('Перед закрытием вкладки'));
    act(() => {
      window.dispatchEvent(new Event('pagehide'));
    });
    expect(readChartDraft()?.record.notes).toBe('Перед закрытием вкладки');
    act(() => result.current.setNotes('Перед beforeunload'));
    act(() => {
      window.dispatchEvent(new Event('beforeunload'));
    });
    expect(readChartDraft()?.record.notes).toBe('Перед beforeunload');

    unmount();
    const { result: restored } = setup();
    const savedDraft = readChartDraft();
    expect(savedDraft).not.toBeNull();
    act(() => restored.current.loadDraftIntoEditor(savedDraft!));
    expect(restored.current.notes).toBe('Перед beforeunload');
    expect(restored.current.hasUnsavedEdits).toBe(true);
    expect(restored.current.savedUpdatedAt).toBe(demo.updatedAt);
  });

  it('keeps a never-saved new chart dirty when restoring its draft', async () => {
    vi.useFakeTimers();
    clearChartDraft();
    const { result, unmount } = setup();
    act(() => result.current.markDraftHydrated());
    act(() => result.current.handleNewChart());
    act(() => result.current.setNotes('Новая карта, ещё не в базе'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    const draft = readChartDraft();
    expect(draft?.record.notes).toBe('Новая карта, ещё не в базе');
    expect(draft?.baseUpdatedAt).toBeNull();
    unmount();

    const { result: restored } = setup();
    act(() => restored.current.loadDraftIntoEditor(draft!));
    expect(restored.current.notes).toBe('Новая карта, ещё не в базе');
    expect(restored.current.hasUnsavedEdits).toBe(true);
    expect(restored.current.savedUpdatedAt).toBeNull();
  });

  it('clears the stored draft when the chart becomes saved or is discarded', async () => {
    vi.useFakeTimers();
    clearChartDraft();
    const { result } = setup();
    act(() => result.current.markDraftHydrated());
    act(() => result.current.setNotes('Будет сохранено'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(readChartDraft()).not.toBeNull();

    act(() => {
      result.current.setSavedDraftSignature(result.current.currentDraftSignature);
      result.current.setSavedUpdatedAt('2026-12-14T15:00:00.000Z');
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(result.current.hasUnsavedEdits).toBe(false);
    expect(readChartDraft()).toBeNull();

    // Switching to another chart after confirming "continue without saving"
    // makes the editor clean and must not leave the old draft behind.
    act(() => result.current.setNotes('Брошенный черновик'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(readChartDraft()?.record.notes).toBe('Брошенный черновик');
    act(() => result.current.loadChartIntoEditor({ ...demo, id: 'other-chart', notes: 'Другая' }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(readChartDraft()).toBeNull();
  });
});
