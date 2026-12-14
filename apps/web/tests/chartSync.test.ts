// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  CHART_SYNC_KEY,
  notifyChartChange,
  subscribeChartChanges,
} from '../src/services/chartDb.ts';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
  };
}

function dispatchStorage(key: string, newValue: string | null) {
  const event = new Event('storage');
  Object.defineProperty(event, 'key', { value: key });
  Object.defineProperty(event, 'newValue', { value: newValue });
  window.dispatchEvent(event);
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('cross-tab chart change notifications', () => {
  it('writes a tab-tagged signal and ignores its own echo', async () => {
    const local = memoryStorage();
    vi.stubGlobal('localStorage', local);
    const listener = vi.fn();
    const unsubscribe = subscribeChartChanges(listener);
    notifyChartChange();
    const ownPayload = local.getItem(CHART_SYNC_KEY);
    expect(ownPayload).toBeTruthy();
    expect(JSON.parse(ownPayload!)).toMatchObject({ tabId: expect.any(String) });

    dispatchStorage(CHART_SYNC_KEY, ownPayload);
    expect(listener).not.toHaveBeenCalled();

    // A signal from another tab (different tabId) must trigger a refresh.
    dispatchStorage(CHART_SYNC_KEY, JSON.stringify({ at: Date.now(), tabId: 'another-tab' }));
    expect(listener).toHaveBeenCalledTimes(1);

    // Unrelated localStorage keys are ignored.
    dispatchStorage('unrelated-key', 'value');
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    dispatchStorage(CHART_SYNC_KEY, JSON.stringify({ at: Date.now(), tabId: 'third-tab' }));
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('ignores malformed storage values', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeChartChanges(listener);
    dispatchStorage(CHART_SYNC_KEY, '{not-json');
    expect(listener).not.toHaveBeenCalled();
    unsubscribe();
  });
});
