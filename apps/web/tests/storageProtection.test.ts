import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  autoRequestProtectionOnce,
  describeStorageStatus,
  getProtectionState,
  requestProtection,
} from '../src/services/storageProtection.ts';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => {
      store.set(key, String(value));
    },
    removeItem: (key: string) => {
      store.delete(key);
    },
    clear: () => {
      store.clear();
    },
  };
}

function mockNavigatorStorage(opts: { persisted: boolean; grant?: boolean } | null) {
  const persist = vi.fn(async () => opts?.grant ?? false);
  const persisted = vi.fn(async () => opts?.persisted ?? false);
  vi.stubGlobal('navigator', {
    userAgent: 'Mozilla/5.0',
    platform: 'MacIntel',
    maxTouchPoints: 0,
    ...(opts === null ? {} : { storage: { persist, persisted } }),
  });
  return { persist, persisted };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', createMemoryStorage());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('getProtectionState / requestProtection', () => {
  it('reports unsupported when the browser has no StorageManager', async () => {
    mockNavigatorStorage(null);
    expect(await getProtectionState()).toBe('unsupported');
    expect(await requestProtection()).toBe('unsupported');
  });

  it('reads the persisted flag accurately', async () => {
    mockNavigatorStorage({ persisted: true });
    expect(await getProtectionState()).toBe('protected');
    mockNavigatorStorage({ persisted: false });
    expect(await getProtectionState()).toBe('not-protected');
  });

  it('does not call persist() when already protected', async () => {
    const { persist } = mockNavigatorStorage({ persisted: true });
    expect(await requestProtection()).toBe('protected');
    expect(persist).not.toHaveBeenCalled();
  });

  it('returns the browser decision from persist()', async () => {
    mockNavigatorStorage({ persisted: false, grant: true });
    expect(await requestProtection()).toBe('protected');
    mockNavigatorStorage({ persisted: false, grant: false });
    expect(await requestProtection()).toBe('not-protected');
  });
});

describe('autoRequestProtectionOnce', () => {
  it('asks only once per browser mode, but retries once when launched as standalone PWA', async () => {
    const { persist } = mockNavigatorStorage({ persisted: false, grant: false });
    await autoRequestProtectionOnce(false);
    await autoRequestProtectionOnce(false);
    expect(persist).toHaveBeenCalledTimes(1);

    // After installing PWA (standalone = true), tries once more because heuristics improve
    await autoRequestProtectionOnce(true);
    await autoRequestProtectionOnce(true);
    expect(persist).toHaveBeenCalledTimes(2);
  });

  it('skips persist() when storage is already protected', async () => {
    const { persist } = mockNavigatorStorage({ persisted: true });
    expect(await autoRequestProtectionOnce(false)).toBe('protected');
    expect(persist).not.toHaveBeenCalled();
  });
});

describe('describeStorageStatus', () => {
  it('reports danger tone when IndexedDB storage fails', () => {
    const s = describeStorageStatus({
      state: 'unsupported',
      platform: 'desktop',
      standalone: false,
      storageError: 'QuotaExceededError',
      locale: 'ru',
    });
    expect(s.tone).toBe('danger');
    expect(s.canRequest).toBe(false);
    expect(s.title).toMatch(/недоступна/i);
  });

  it('warns iOS Safari users (non-standalone) about the 7-day purge and storage split', () => {
    const s = describeStorageStatus({
      state: 'protected',
      platform: 'ios',
      standalone: false,
      locale: 'ru',
    });
    expect(s.tone).toBe('warn');
    expect(s.recommendPwaInstall).toBe(true);
    expect(s.detail).toMatch(/экран «Домой»/);
    expect(s.iosSplitHint).toMatch(/раздельно/);
  });

  it('is calm when iOS app is opened from Home Screen and protected', () => {
    const s = describeStorageStatus({
      state: 'protected',
      platform: 'ios',
      standalone: true,
      locale: 'ru',
    });
    expect(s.tone).toBe('ok');
    expect(s.canRequest).toBe(false);
    expect(s.recommendPwaInstall).toBe(false);
    expect(s.iosSplitHint).toBeUndefined();
  });

  it('offers protection request and PWA install when not protected in browser', () => {
    const s = describeStorageStatus({
      state: 'not-protected',
      platform: 'desktop',
      standalone: false,
      locale: 'en',
    });
    expect(s.tone).toBe('warn');
    expect(s.canRequest).toBe(true);
    expect(s.recommendPwaInstall).toBe(true);
    expect(s.detail).toMatch(/JSON backup/);
  });

  it('falls back to backup advice when StorageManager is unsupported', () => {
    const s = describeStorageStatus({
      state: 'unsupported',
      platform: 'desktop',
      standalone: false,
      locale: 'ru',
    });
    expect(s.tone).toBe('warn');
    expect(s.canRequest).toBe(false);
    expect(s.detail).toMatch(/JSON-бэкап/);
  });
});
