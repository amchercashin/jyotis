import { afterEach, describe, expect, it, vi } from 'vitest';
import { channelKey } from '../src/services/channel.ts';
import { AppUpdaterController, isAppShellCacheName } from '../src/services/appUpdater.ts';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Published URLs', () => {
  const origin = 'https://amchercashin.github.io';
  const root = origin + '/jyotis/';
  const nested = root + 'newver/';

  it('keeps root storage compatible and isolates the nested URL', () => {
    expect(channelKey('db', '/')).toBe('db');
    expect(channelKey('db', '/jyotis/')).toBe('db');
    expect(channelKey('db', '/jyotis/newver/')).toBe('newver-db');
    expect(isAppShellCacheName('workbox-precache-v2-' + nested, root)).toBe(false);
    expect(isAppShellCacheName('workbox-precache-v2-' + root, nested)).toBe(false);
  });

  it('does not unregister a parent worker while recovering the nested page', async () => {
    vi.stubEnv('BASE_URL', '/jyotis/newver/');
    const unregister = vi.fn();
    const getRegistration = vi.fn(async () => ({ scope: root, unregister }));
    const reload = vi.fn();
    vi.stubGlobal('window', { location: { origin, href: nested, reload }, setTimeout, clearTimeout });
    vi.stubGlobal('navigator', { onLine: true, serviceWorker: { getRegistration } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('')));
    const ctrl = new AppUpdaterController();
    await ctrl.forceRefreshAppShell();
    expect(getRegistration).toHaveBeenCalledWith(nested);
    expect(unregister).not.toHaveBeenCalled();
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
