import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppUpdaterController, isAppShellCacheName } from '../src/services/appUpdater.ts';
import { channelKey } from '../src/services/channel.ts';
import { loadUiPrefs, UI_PREFS_KEY } from '../src/services/uiPrefs.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Published URLs', () => {
  const origin = 'https://amchercashin.github.io';
  const root = `${origin}/jyotis/`;
  const nested = `${root}newver/`;

  it('keeps root storage compatible and isolates the nested URL', () => {
    expect(channelKey('db', '/')).toBe('db');
    expect(channelKey('db', '/jyotis/')).toBe('db');
    expect(channelKey('db', '/jyotis/newver/')).toBe('newver-db');
    expect(isAppShellCacheName(`workbox-precache-v2-${nested}`, root)).toBe(false);
    expect(isAppShellCacheName(`workbox-precache-v2-${root}`, nested)).toBe(false);
  });

  it('does not unregister a parent worker while recovering the nested page', async () => {
    vi.stubEnv('BASE_URL', '/jyotis/newver/');
    const unregister = vi.fn();
    const getRegistration = vi.fn(async () => ({ scope: root, unregister }));
    const reload = vi.fn();
    vi.stubGlobal('window', {
      location: { origin, href: nested, reload },
      setTimeout,
      clearTimeout,
    });
    vi.stubGlobal('navigator', { onLine: true, serviceWorker: { getRegistration } });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('')),
    );
    const ctrl = new AppUpdaterController();
    await ctrl.forceRefreshAppShell();
    expect(getRegistration).toHaveBeenCalledWith(nested);
    expect(unregister).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('migrates v1 localStorage uiPrefs seamlessly on root /jyotis/ upgrade', () => {
    const v1Stored = JSON.stringify({
      theme: 'graphite',
      locale: 'en',
      terminology: 'sanskrit',
      chartStyle: 'south',
      retroStyle: 'rx',
      layers: {
        degrees: false,
        statuses: true,
        upagrahas: true,
        chalitShift: false,
        moonHouses: true,
        yogaMarkers: true,
      },
      drawerPinned: true,
      termHints: false,
      desktopLayout: 'panorama',
      enDateFormatOverride: 'mdy-slash',
      clockFormatOverrides: { en: '12h' },
      dismissedHints: { chartHighlight: true },
      pediaDockMode: 'docked',
      pediaReadingMode: 'sanskrit',
      pediaSanskritScript: 'iast',
      pediaFontScale: 'lg',
    });
    const map = new Map<string, string>([[UI_PREFS_KEY, v1Stored]]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => map.get(k) ?? null,
      setItem: (k: string, v: string) => map.set(k, v),
      removeItem: (k: string) => map.delete(k),
    });

    const prefs = loadUiPrefs();
    expect(prefs.theme).toBe('graphite');
    expect(prefs.locale).toBe('en');
    expect(prefs.terminology).toBe('sanskrit');
    expect(prefs.chartStyle).toBe('south');
    expect(prefs.retroStyle).toBe('rx');
    expect(prefs.layers).toEqual({
      degrees: false,
      statuses: true,
      upagrahas: true,
      chalitShift: false,
      moonHouses: true,
      yogaMarkers: true,
      charaKarakas: false,
      ashtakavargaSav: false,
      transits: false,
      arudhas: false,
      rashiDrishti: false,
    });
    expect(prefs.desktopLayout).toBe('panorama');
    expect(prefs.dismissedHints.chartHighlight).toBe(true);
    // New v2 fields default safely without clobbering v1 settings
    expect(prefs.hideIdentity).toBe(false);
    expect(prefs.startWithDay).toBe(false);
    expect(prefs.dayCity).toBeNull();
    expect(prefs.pinnedCharts).toEqual([]);
    expect(prefs.tableView).toBe('positions');
  });

  it('retired preview service worker deletes only preview caches and preserves root/sibling caches', async () => {
    const swCode = readFileSync(
      resolve(import.meta.dirname, '../../../tools/pages/retired/sw.js'),
      'utf8',
    );
    const listeners = new Map<string, (e: { waitUntil: (p: Promise<unknown>) => void }) => void>();
    const deleted: string[] = [];
    const unregister = vi.fn(async () => true);
    const cacheList = [
      'newver-jyotish-cities-dataset',
      'newver-jyotish-texts-v2',
      'newver-jyotish-ephe-dataset',
      `workbox-precache-v2-${nested}`,
      'jyotish-cities-dataset',
      'jyotish-texts-v2',
      'jyotish-ephe-dataset',
      `workbox-precache-v2-${root}`,
      `workbox-precache-v2-${origin}/rantie/`,
    ];
    const mockSelf = {
      addEventListener: (
        type: string,
        fn: (e: { waitUntil: (p: Promise<unknown>) => void }) => void,
      ) => listeners.set(type, fn),
      skipWaiting: vi.fn(async () => {}),
      registration: { scope: nested, unregister },
    };
    const mockCaches = {
      keys: async () => cacheList,
      delete: async (name: string) => {
        deleted.push(name);
        return true;
      },
    };

    new Function('self', 'caches', swCode)(mockSelf, mockCaches);
    let pending: Promise<unknown> = Promise.resolve();
    listeners.get('activate')?.({
      waitUntil: (p) => {
        pending = p;
      },
    });
    await pending;

    expect(deleted.sort()).toEqual([
      'newver-jyotish-cities-dataset',
      'newver-jyotish-ephe-dataset',
      'newver-jyotish-texts-v2',
      `workbox-precache-v2-${nested}`,
    ]);
    expect(unregister).toHaveBeenCalledTimes(1);
  });
});
