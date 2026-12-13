import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AUTO_RELOAD_COOLDOWN_MS,
  AppUpdaterController,
  DOWNLOADING_WATCHDOG_MS,
  RELOAD_INSTALL_WINDOW_MS,
  SW_UPDATE_TIMEOUT_MS,
  isAppShellCacheName,
  isRemoteBuildNewer,
  parseRemoteVersionPayload,
  shouldAutoActivateUpdate,
} from '../src/services/appUpdater.ts';
import {
  CITIES_DATASET_VERSION,
  CITIES_V4_BASELINE_HASH,
  buildCitiesDatasetVersionTag,
} from '../src/services/buildInfo.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('shouldAutoActivateUpdate', () => {
  const now = 1_700_000_000_000;

  it('auto-activates an already-waiting SW on reload (Cmd+R) and fresh navigate', () => {
    expect(
      shouldAutoActivateUpdate({
        navigationType: 'reload',
        source: 'already_waiting_on_boot',
        elapsedSinceBootMs: 120,
        userInteracted: false,
        hasUnsavedEdits: false,
        lastAutoReloadAtMs: null,
        nowMs: now,
      }),
    ).toBe(true);

    expect(
      shouldAutoActivateUpdate({
        navigationType: 'navigate',
        source: 'already_waiting_on_boot',
        elapsedSinceBootMs: 400,
        userInteracted: false,
        hasUnsavedEdits: false,
        lastAutoReloadAtMs: null,
        nowMs: now,
      }),
    ).toBe(true);
  });

  it('auto-activates a newly downloaded SW on explicit reload (Cmd+R) within boot window, but NOT on regular navigate', () => {
    expect(
      shouldAutoActivateUpdate({
        navigationType: 'reload',
        source: 'installed_after_boot',
        elapsedSinceBootMs: 1_800,
        userInteracted: false,
        hasUnsavedEdits: false,
        lastAutoReloadAtMs: null,
        nowMs: now,
      }),
    ).toBe(true);

    // Mid-session download on regular navigate should show polite banner instead of reloading
    expect(
      shouldAutoActivateUpdate({
        navigationType: 'navigate',
        source: 'installed_after_boot',
        elapsedSinceBootMs: 1_800,
        userInteracted: false,
        hasUnsavedEdits: false,
        lastAutoReloadAtMs: null,
        nowMs: now,
      }),
    ).toBe(false);

    // Past reload window -> show banner instead of surprising reload
    expect(
      shouldAutoActivateUpdate({
        navigationType: 'reload',
        source: 'installed_after_boot',
        elapsedSinceBootMs: RELOAD_INSTALL_WINDOW_MS + 1000,
        userInteracted: false,
        hasUnsavedEdits: false,
        lastAutoReloadAtMs: null,
        nowMs: now,
      }),
    ).toBe(false);
  });

  it('NEVER auto-activates when user has unsaved edits, has interacted, or is inside cooldown window', () => {
    const base = {
      navigationType: 'reload' as const,
      source: 'already_waiting_on_boot' as const,
      elapsedSinceBootMs: 50,
      userInteracted: false,
      hasUnsavedEdits: false,
      lastAutoReloadAtMs: null as number | null,
      nowMs: now,
    };

    expect(shouldAutoActivateUpdate({ ...base, hasUnsavedEdits: true })).toBe(false);
    expect(shouldAutoActivateUpdate({ ...base, userInteracted: true })).toBe(false);
    expect(
      shouldAutoActivateUpdate({
        ...base,
        lastAutoReloadAtMs: now - (AUTO_RELOAD_COOLDOWN_MS - 1_000),
      }),
    ).toBe(false);
    expect(
      shouldAutoActivateUpdate({
        ...base,
        lastAutoReloadAtMs: now - AUTO_RELOAD_COOLDOWN_MS,
      }),
    ).toBe(true);
  });
});

describe('isRemoteBuildNewer & parseRemoteVersionPayload', () => {
  it('detects newer production builds and ignores dev/malformed payloads', () => {
    const remote = parseRemoteVersionPayload({
      buildId: 'cfdd53b-20261206170000',
      gitSha: 'cfdd53b',
      builtAt: '2026-12-06T17:00:00.000Z',
      citiesHash: 'c30b0740ce',
    });
    expect(remote).not.toBeNull();
    expect(isRemoteBuildNewer('49d1c63-20261206120000', remote)).toBe(true);
    expect(isRemoteBuildNewer('cfdd53b-20261206170000', remote)).toBe(false);
    expect(isRemoteBuildNewer('dev', remote)).toBe(false);
    expect(isRemoteBuildNewer('cfdd53b-20261206170000', null)).toBe(false);

    expect(parseRemoteVersionPayload(null)).toBeNull();
    expect(parseRemoteVersionPayload({})).toBeNull();
    expect(parseRemoteVersionPayload({ buildId: '   ' })).toBeNull();
  });
});

describe('isAppShellCacheName (shared GitHub Pages origin safety)', () => {
  const jyotisScope = 'https://amchercashin.github.io/jyotis/';

  it('matches ONLY Jyotish Workbox precache and never touches sibling PWAs or data caches', () => {
    expect(
      isAppShellCacheName(
        'workbox-precache-v2-https://amchercashin.github.io/jyotis/',
        jyotisScope,
      ),
    ).toBe(true);

    // Sibling PWA on same origin (amchercashin.github.io/rantie/) MUST NOT be touched!
    expect(
      isAppShellCacheName(
        'workbox-precache-v2-https://amchercashin.github.io/rantie/',
        jyotisScope,
      ),
    ).toBe(false);

    // Prefix collision MUST NOT match
    expect(
      isAppShellCacheName(
        'workbox-precache-v2-https://amchercashin.github.io/jyotis-staging/',
        jyotisScope,
      ),
    ).toBe(false);

    // Heavy content-hashed runtime caches stay intact
    expect(isAppShellCacheName('jyotish-ephe-dataset', jyotisScope)).toBe(false);
    expect(isAppShellCacheName('jyotish-cities-dataset', jyotisScope)).toBe(false);
  });
});

describe('cities dataset cache version tagging', () => {
  it('binds IndexedDB dataset version marker to content hash so cities.json.gz updates invalidate stale caches', () => {
    const v4 = buildCitiesDatasetVersionTag(CITIES_V4_BASELINE_HASH);
    const v4Updated = buildCitiesDatasetVersionTag('deadbeef01');
    expect(v4).toBe(`${CITIES_DATASET_VERSION}:${CITIES_V4_BASELINE_HASH}`);
    expect(v4Updated).not.toBe(v4);
  });
});

describe('AppUpdaterController browser behaviors', () => {
  it('reports offline cleanly on manual check when navigator.onLine is false', async () => {
    vi.stubGlobal('navigator', { onLine: false });
    const ctrl = new AppUpdaterController();
    const snap = await ctrl.checkForUpdates({ manual: true });
    expect(snap.status).toBe('offline');
    expect(snap.updateAvailable).toBe(false);
  });

  it('forceRefreshAppShell unregisters only scoped SW, clears only scoped precache, primes HTTP cache, and reloads', async () => {
    const scope = 'https://amchercashin.github.io/jyotis/';
    const unregister = vi.fn(async () => true);
    const reload = vi.fn();
    const deletedCaches: string[] = [];
    const fetchMock = vi.fn(async () => new Response('ok', { status: 200 }));

    vi.stubGlobal('window', {
      location: {
        origin: 'https://amchercashin.github.io',
        href: scope,
        reload,
      },
      setTimeout,
      clearTimeout,
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: vi.fn(),
    });
    vi.stubGlobal('navigator', {
      onLine: true,
      serviceWorker: {
        getRegistration: vi.fn(async () => ({
          scope,
          unregister,
        })),
      },
    });
    vi.stubGlobal('caches', {
      keys: vi.fn(async () => [
        `workbox-precache-v2-${scope}`,
        'workbox-precache-v2-https://amchercashin.github.io/rantie/',
        'jyotish-ephe-dataset',
        'jyotish-cities-dataset',
      ]),
      delete: vi.fn(async (name: string) => {
        deletedCaches.push(name);
        return true;
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    // Note: in vitest BASE_URL defaults to '/', so scope resolves to origin + '/' unless BASE_URL matches.
    // Test with matching scope URL (origin + '/') so getScopedRegistration & isAppShellCacheName align.
    const rootScope = 'https://amchercashin.github.io/';
    vi.stubGlobal('window', {
      location: {
        origin: 'https://amchercashin.github.io',
        href: rootScope,
        reload,
      },
      setTimeout,
      clearTimeout,
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('navigator', {
      onLine: true,
      serviceWorker: {
        getRegistration: vi.fn(async () => ({
          scope: rootScope,
          unregister,
        })),
      },
    });
    vi.stubGlobal('caches', {
      keys: vi.fn(async () => [
        `workbox-precache-v2-${rootScope}`,
        'workbox-precache-v2-https://amchercashin.github.io/rantie/',
        'jyotish-ephe-dataset',
        'jyotish-cities-dataset',
      ]),
      delete: vi.fn(async (name: string) => {
        deletedCaches.push(name);
        return true;
      }),
    });

    const ctrl = new AppUpdaterController();
    await ctrl.forceRefreshAppShell();

    expect(unregister).toHaveBeenCalledTimes(1);
    expect(deletedCaches).toEqual([`workbox-precache-v2-${rootScope}`]);
    expect(fetchMock).toHaveBeenCalledWith(rootScope, { cache: 'reload' });
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('ignores controllerchange on cold first install (no prior controller) so first visit never reloads', () => {
    const swListeners: Record<string, (() => void)[]> = {};
    const reload = vi.fn();

    vi.stubGlobal('window', {
      location: {
        origin: 'https://amchercashin.github.io',
        href: 'https://amchercashin.github.io/jyotis/',
        reload,
      },
      addEventListener: vi.fn(),
      setTimeout,
      clearTimeout,
      setInterval: vi.fn(),
    });
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('navigator', {
      onLine: true,
      serviceWorker: {
        controller: null,
        addEventListener: (type: string, cb: () => void) => {
          const list = swListeners[type] ?? [];
          list.push(cb);
          swListeners[type] = list;
        },
        getRegistration: vi.fn(async () => undefined),
      },
    });

    const ctrl = new AppUpdaterController();
    ctrl.init();

    // Simulate clientsClaim() firing controllerchange during first-ever install
    for (const cb of swListeners['controllerchange'] ?? []) {
      cb();
    }

    expect(reload).not.toHaveBeenCalled();
    expect(ctrl.getSnapshot().updatedInOtherTab).toBe(false);
  });

  it('refuses forceRefreshAppShell and applyUpdate fallback while offline so offline PWA is never bricked', async () => {
    const unregister = vi.fn(async () => true);
    const deleteCache = vi.fn(async () => true);
    const reload = vi.fn();

    vi.stubGlobal('window', {
      location: {
        origin: 'https://amchercashin.github.io',
        href: 'https://amchercashin.github.io/jyotis/',
        reload,
      },
      addEventListener: vi.fn(),
      setTimeout,
      clearTimeout,
      setInterval: vi.fn(),
    });
    vi.stubGlobal('navigator', {
      onLine: false,
      serviceWorker: {
        getRegistration: vi.fn(async () => ({
          scope: 'https://amchercashin.github.io/',
          unregister,
        })),
      },
    });
    vi.stubGlobal('caches', {
      keys: vi.fn(async () => ['workbox-precache-v2-https://amchercashin.github.io/']),
      delete: deleteCache,
    });

    const ctrl = new AppUpdaterController();
    const ok = await ctrl.forceRefreshAppShell();

    expect(ok).toBe(false);
    expect(ctrl.getSnapshot().status).toBe('offline');
    expect(unregister).not.toHaveBeenCalled();
    expect(deleteCache).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();

    await ctrl.applyUpdate();
    expect(ctrl.getSnapshot().status).toBe('offline');
    expect(unregister).not.toHaveBeenCalled();
    expect(deleteCache).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
  });

  it('triggers background update check on macOS Safari window.focus and persisted pageshow', async () => {
    const winListeners: Record<string, ((e: unknown) => void)[]> = {};
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ buildId: 'dev', gitSha: 'dev', builtAt: '2026-12-07T00:00:00.000Z' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    );

    vi.stubGlobal('window', {
      location: {
        origin: 'https://amchercashin.github.io',
        href: 'https://amchercashin.github.io/jyotis/',
        reload: vi.fn(),
      },
      addEventListener: (type: string, cb: (e: unknown) => void) => {
        const list = winListeners[type] ?? [];
        list.push(cb);
        winListeners[type] = list;
      },
      setTimeout,
      clearTimeout,
      setInterval: vi.fn(),
    });
    vi.stubGlobal('document', {
      visibilityState: 'visible',
      addEventListener: vi.fn(),
    });
    vi.stubGlobal('navigator', { onLine: true });
    vi.stubGlobal('fetch', fetchMock);

    const ctrl = new AppUpdaterController();
    ctrl.init();

    // Clicking back into a visible macOS Safari window fires `focus` (not visibilitychange)
    for (const cb of winListeners.focus ?? []) cb({});
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Safari BFCache restore fires `pageshow` with persisted: true (always checks immediately)
    for (const cb of winListeners.pageshow ?? []) cb({ persisted: true });
    await new Promise((r) => setTimeout(r, 0));
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('never hangs in checking/downloading when Safari reg.update() stalls or installing worker drops statechange', async () => {
    vi.useFakeTimers();
    try {
      const installingWorker = {
        state: 'installing',
        addEventListener: vi.fn(),
      };
      const fakeReg = {
        scope: 'https://amchercashin.github.io/',
        installing: installingWorker as unknown as ServiceWorker,
        waiting: null as ServiceWorker | null,
        update: vi.fn(() => new Promise<void>(() => {})), // intentionally hangs forever like sluggish Safari SW
        addEventListener: vi.fn(),
      };

      vi.stubGlobal('window', {
        location: {
          origin: 'https://amchercashin.github.io',
          href: 'https://amchercashin.github.io/',
          reload: vi.fn(),
        },
        addEventListener: vi.fn(),
        setTimeout: globalThis.setTimeout,
        clearTimeout: globalThis.clearTimeout,
        setInterval: vi.fn(),
      });
      vi.stubGlobal('document', {
        visibilityState: 'visible',
        addEventListener: vi.fn(),
      });
      vi.stubGlobal('navigator', {
        onLine: true,
        serviceWorker: {
          controller: { scriptURL: 'https://amchercashin.github.io/sw.js' } as ServiceWorker,
          addEventListener: vi.fn(),
          getRegistration: vi.fn(async () => fakeReg),
        },
      });
      vi.stubGlobal(
        'fetch',
        vi.fn(
          async () =>
            new Response(
              JSON.stringify({
                buildId: 'new-build-123',
                gitSha: 'abc1234',
                builtAt: '2026-12-07T14:00:00.000Z',
              }),
              { status: 200, headers: { 'Content-Type': 'application/json' } },
            ),
        ),
      );

      const ctrl = new AppUpdaterController();
      // Attach the registration directly via private slot check through manual checkForUpdates
      (ctrl as unknown as { registration: unknown }).registration = fakeReg;

      const checkPromise = ctrl.checkForUpdates({ manual: true });
      // Advance past SW_UPDATE_TIMEOUT_MS -> checkForUpdates MUST resolve despite hung reg.update()
      await vi.advanceTimersByTimeAsync(SW_UPDATE_TIMEOUT_MS + 50);
      const snapWhileDownloading = await checkPromise;
      expect(snapWhileDownloading.status).toBe('downloading');
      expect(snapWhileDownloading.remoteVersion?.gitSha).toBe('abc1234');

      // Now simulate Safari stalling / dropping statechange for > DOWNLOADING_WATCHDOG_MS:
      // watchdog must promote cleanly to clickable Update button instead of spinning forever!
      await vi.advanceTimersByTimeAsync(DOWNLOADING_WATCHDOG_MS + 50);
      const snapAfterWatchdog = ctrl.getSnapshot();
      expect(snapAfterWatchdog.status).toBe('ready');
      expect(snapAfterWatchdog.updateAvailable).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
