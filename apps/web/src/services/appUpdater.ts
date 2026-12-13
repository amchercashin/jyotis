import { channelKey } from './channel.ts';
import { APP_BUILD_INFO } from './buildInfo.ts';

export type NavigationKind = 'reload' | 'navigate' | 'back_forward' | 'prerender' | 'unknown';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'ready'
  | 'applying'
  | 'up_to_date'
  | 'offline'
  | 'error';

export interface RemoteVersionInfo {
  readonly buildId: string;
  readonly gitSha: string;
  readonly builtAt: string;
  readonly citiesHash?: string;
  readonly tzHash?: string;
}

export interface AppUpdateSnapshot {
  readonly status: UpdateStatus;
  /** True when a newer build is ready via a waiting SW or confirmed via version.json. */
  readonly updateAvailable: boolean;
  /** True when another tab already activated a newer SW while this tab remained open. */
  readonly updatedInOtherTab: boolean;
  /** True when a waiting Service Worker is already precached and ready for instant activation. */
  readonly hasWaitingWorker: boolean;
  /** Remote version metadata from /version.json when available. */
  readonly remoteVersion: RemoteVersionInfo | null;
  /** Timestamp of the latest completed check. */
  readonly lastCheckedAt: Date | null;
  /** Non-fatal diagnostic error message (only surfaced on manual check failure). */
  readonly error?: string;
}

export interface AutoActivateDecisionInput {
  readonly navigationType: NavigationKind;
  readonly source: 'already_waiting_on_boot' | 'installed_after_boot';
  readonly elapsedSinceBootMs: number;
  readonly userInteracted: boolean;
  readonly hasUnsavedEdits: boolean;
  readonly lastAutoReloadAtMs: number | null;
  readonly nowMs: number;
}

export const AUTO_RELOAD_COOLDOWN_MS = 30_000;
export const ALREADY_WAITING_BOOT_WINDOW_MS = 15_000;
export const RELOAD_INSTALL_WINDOW_MS = 10_000;
export const SW_UPDATE_TIMEOUT_MS = 4_500;
export const DOWNLOADING_WATCHDOG_MS = 10_000;
const SW_CLEANUP_TIMEOUT_MS = 4_000;
const VISIBILITY_CHECK_THROTTLE_MS = 45 * 1000;
const ONLINE_CHECK_THROTTLE_MS = 10 * 1000;
const PERIODIC_CHECK_INTERVAL_MS = 10 * 60 * 1000;
const AUTO_RELOAD_STORAGE_KEY = channelKey('jyotish_sw_auto_reload_at');
const CROSS_TAB_UPDATE_KEY = channelKey('jyotish_app_update_signal');
const VERSION_FETCH_TIMEOUT_MS = 8_000;

/**
 * Pure decision rule for when a waiting Service Worker may activate automatically
 * without disrupting active user work:
 * - Never if the user has unsaved edits or already started interacting with the page.
 * - Never more than once within AUTO_RELOAD_COOLDOWN_MS (prevents any reload loop).
 * - If a waiting SW was ALREADY downloaded before this page load ('already_waiting_on_boot'),
 *   activate immediately on both 'reload' (Cmd+R) and fresh 'navigate' (e.g. reopening PWA).
 * - If a new SW finished installing AFTER boot ('installed_after_boot'), auto-activate ONLY
 *   when the user explicitly reloaded the page ('reload', i.e. Cmd+R) within the boot window.
 */
export function shouldAutoActivateUpdate(input: AutoActivateDecisionInput): boolean {
  if (input.hasUnsavedEdits || input.userInteracted) return false;
  if (
    input.lastAutoReloadAtMs !== null &&
    input.nowMs - input.lastAutoReloadAtMs < AUTO_RELOAD_COOLDOWN_MS
  ) {
    return false;
  }

  if (input.source === 'already_waiting_on_boot') {
    if (input.elapsedSinceBootMs > ALREADY_WAITING_BOOT_WINDOW_MS) return false;
    return input.navigationType === 'reload' || input.navigationType === 'navigate';
  }

  // source === 'installed_after_boot'
  return input.navigationType === 'reload' && input.elapsedSinceBootMs <= RELOAD_INSTALL_WINDOW_MS;
}

export function isRemoteBuildNewer(
  localBuildId: string,
  remote: RemoteVersionInfo | null,
): boolean {
  if (!remote || !remote.buildId) return false;
  if (!localBuildId || localBuildId === 'dev' || remote.buildId === 'dev') return false;
  return remote.buildId !== localBuildId;
}

/**
 * Matches ONLY Workbox precache buckets scoped to THIS app URL (e.g. /jyotis/),
 * so clearing app-shell cache on shared GitHub Pages origins (amchercashin.github.io)
 * never touches sibling PWAs (like /rantie/) or heavy content-hashed ephemeris/cities caches.
 */
export function isAppShellCacheName(cacheName: string, scopeUrl: string): boolean {
  const normalizedScope = scopeUrl.endsWith('/') ? scopeUrl : `${scopeUrl}/`;
  return cacheName.startsWith('workbox-precache') && cacheName.endsWith(normalizedScope);
}

export function parseRemoteVersionPayload(raw: unknown): RemoteVersionInfo | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.buildId !== 'string' || obj.buildId.trim().length === 0) return null;
  return {
    buildId: obj.buildId.trim(),
    gitSha: typeof obj.gitSha === 'string' ? obj.gitSha.trim() : '',
    builtAt: typeof obj.builtAt === 'string' ? obj.builtAt.trim() : '',
    ...(typeof obj.citiesHash === 'string' ? { citiesHash: obj.citiesHash } : {}),
    ...(typeof obj.tzHash === 'string' ? { tzHash: obj.tzHash } : {}),
  };
}

function detectNavigationKind(): NavigationKind {
  try {
    if (typeof performance !== 'undefined' && typeof performance.getEntriesByType === 'function') {
      const nav = performance.getEntriesByType('navigation')[0] as
        | PerformanceNavigationTiming
        | undefined;
      if (nav?.type) {
        if (
          nav.type === 'reload' ||
          nav.type === 'navigate' ||
          nav.type === 'back_forward' ||
          nav.type === 'prerender'
        ) {
          return nav.type;
        }
      }
    }
    // Legacy fallback for older WebViews / Safari / Firefox environments
    const legacyNav = (performance as Performance & { navigation?: { type?: number } })
      ?.navigation;
    if (legacyNav?.type === 1) return 'reload';
    if (legacyNav?.type === 0) return 'navigate';
    if (legacyNav?.type === 2) return 'back_forward';
  } catch {
    // ignore
  }
  return 'unknown';
}

function signalCrossTabUpdate(): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(CROSS_TAB_UPDATE_KEY, `${APP_BUILD_INFO.buildId}:${Date.now()}`);
  } catch {
    // ignore in private mode
  }
}

async function getScopedRegistration(scopeUrl: string): Promise<ServiceWorkerRegistration | undefined> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return undefined;
  const direct = await navigator.serviceWorker.getRegistration(scopeUrl).catch(() => undefined);
  if (direct && direct.scope === scopeUrl) return direct;
  const fallback = await navigator.serviceWorker.getRegistration().catch(() => undefined);
  if (fallback && fallback.scope === scopeUrl) return fallback;
  return undefined;
}

function readLastAutoReloadAt(): number | null {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(AUTO_RELOAD_STORAGE_KEY);
    if (!raw) return null;
    const ts = Number(raw);
    return Number.isFinite(ts) ? ts : null;
  } catch {
    return null;
  }
}

function writeLastAutoReloadAt(nowMs: number): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    sessionStorage.setItem(AUTO_RELOAD_STORAGE_KEY, String(nowMs));
  } catch {
    // private mode / storage blocked
  }
}

function getBaseUrl(): string {
  try {
    return import.meta.env.BASE_URL || '/';
  } catch {
    return '/';
  }
}

function isProdBuild(): boolean {
  try {
    return Boolean(import.meta.env.PROD);
  } catch {
    return false;
  }
}

function resolveScopeUrl(): string {
  if (typeof window === 'undefined') return getBaseUrl();
  const raw = new URL(getBaseUrl(), window.location.origin).href;
  return raw.endsWith('/') ? raw : `${raw}/`;
}

// On the first visit to /newver/ the broader root worker may still control the
// page. Neither its installation nor its update belongs to the nested app.
function hasOwnController(): boolean {
  if (!('serviceWorker' in navigator)) return false;
  const worker = navigator.serviceWorker.controller;
  return !!worker && worker.scriptURL === new URL('sw.js', resolveScopeUrl()).href;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

/**
 * Races an operation against a timer so sluggish Safari ServiceWorker API calls
 * (`reg.update()`, `reg.unregister()`, `caches.delete()`, `fetch`) can never wedge the UI.
 */
async function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  let timerId: number | null = null;
  const timeoutPromise = new Promise<T>((resolve) => {
    timerId = window.setTimeout(() => {
      timerId = null;
      resolve(fallback);
    }, ms);
  });
  try {
    return await Promise.race([promise.catch(() => fallback), timeoutPromise]);
  } finally {
    if (timerId !== null) window.clearTimeout(timerId);
  }
}

type SnapshotListener = (snapshot: AppUpdateSnapshot) => void;

/**
 * Central PWA & app-shell update controller.
 *
 * Solves Safari / iOS PWA & GitHub Pages caching traps:
 * - Registers SW with `updateViaCache: 'none'` so `sw.js` and imported Workbox scripts never stick
 *   behind GitHub Pages `Cache-Control: max-age=600` or Safari's disk cache.
 * - Immediately checks already-registered SWs on reload (Cmd+R) and auto-activates the waiting SW
 *   when the user has no unsaved edits — so Cmd+R actually updates the app instead of trapping
 *   Safari in the old SW forever.
 * - Keeps cold first visit fast by deferring initial SW registration until after first chart paint.
 * - Cross-checks an uncached `version.json` so even a wedged SW registration can still detect
 *   new releases and recover cleanly without ever touching IndexedDB or localStorage.
 */
export class AppUpdaterController {
  private snapshot: AppUpdateSnapshot = {
    status: 'idle',
    updateAvailable: false,
    updatedInOtherTab: false,
    hasWaitingWorker: false,
    remoteVersion: null,
    lastCheckedAt: null,
  };

  private listeners = new Set<SnapshotListener>();
  private initialized = false;
  private swRegisterStarted = false;
  private registration: ServiceWorkerRegistration | null = null;
  private attachedWorkers = new WeakSet<ServiceWorker>();
  private attachedRegistrations = new WeakSet<ServiceWorkerRegistration>();
  private bootAtMs = Date.now();
  private navigationType: NavigationKind = 'unknown';
  private hadControllerAtBoot = false;
  private userInteracted = false;
  private hasUnsavedEdits = false;
  private applyingBySelf = false;
  private reloading = false;
  private lastCheckAtMs = 0;
  private checkInFlight: Promise<AppUpdateSnapshot> | null = null;
  private downloadingWatchdogId: number | null = null;

  private clearDownloadingWatchdog(): void {
    if (this.downloadingWatchdogId !== null) {
      window.clearTimeout(this.downloadingWatchdogId);
      this.downloadingWatchdogId = null;
    }
  }

  private armDownloadingWatchdog(): void {
    this.clearDownloadingWatchdog();
    if (typeof window === 'undefined') return;
    this.downloadingWatchdogId = window.setTimeout(() => {
      this.downloadingWatchdogId = null;
      if (this.reloading || this.snapshot.status !== 'downloading') return;
      // Re-inspect reg.waiting in case Safari dropped the installing -> installed statechange event
      const waiting = this.registration?.waiting;
      if (waiting && hasOwnController()) {
        this.handleWaitingWorker(waiting, 'installed_after_boot');
        return;
      }
      // If a newer build was already confirmed (or Safari stalled SW precaching), surface the
      // clickable Update button instead of leaving the user stuck on an infinite spinner.
      this.emit({
        status: 'ready',
        updateAvailable: true,
        hasWaitingWorker: false,
        error: undefined,
      });
    }, DOWNLOADING_WATCHDOG_MS);
  }

  getSnapshot(): AppUpdateSnapshot {
    return this.snapshot;
  }

  subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.snapshot);
    return () => {
      this.listeners.delete(listener);
    };
  }

  setHasUnsavedEdits(dirty: boolean): void {
    this.hasUnsavedEdits = dirty;
    if (dirty) {
      this.userInteracted = true;
    }
  }

  private emit(
    patch: Partial<Omit<AppUpdateSnapshot, 'error'>> & { error?: string | undefined },
  ): AppUpdateSnapshot {
    const { error: patchError, ...restPatch } = patch;
    const { error: prevError, ...restPrev } = this.snapshot;
    const nextBase: AppUpdateSnapshot = { ...restPrev, ...restPatch };
    const effectiveError = 'error' in patch ? patchError : prevError;
    this.snapshot =
      effectiveError !== undefined ? { ...nextBase, error: effectiveError } : nextBase;
    for (const cb of this.listeners) cb(this.snapshot);
    return this.snapshot;
  }

  /**
   * Starts update monitoring immediately on app mount (safe & zero-cost on cold first visit).
   * On repeat visits / Cmd+R reload, attaches to the existing SW registration right away
   * instead of waiting for deferred tasks.
   */
  init(): void {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;
    this.bootAtMs = Date.now();
    this.navigationType = detectNavigationKind();
    this.hadControllerAtBoot = hasOwnController();

    const markInteracted = () => {
      this.userInteracted = true;
    };
    window.addEventListener('pointerdown', markInteracted, { once: true, passive: true });
    window.addEventListener('keydown', markInteracted, { once: true, passive: true });

    // Recover gracefully if Vite reports a stale lazy-loaded chunk after deployment
    window.addEventListener('vite:preloadError', (event) => {
      event.preventDefault();
      this.emit({
        status: 'ready',
        updateAvailable: true,
        error: undefined,
      });
      void this.checkForUpdates({ manual: false });
    });

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hasOwnController()) return;
        if (!this.hadControllerAtBoot) {
          // Cold first-visit clients.claim(): record controller ownership without reloading,
          // so any subsequent cross-tab activation during session 1 is detected cleanly.
          this.hadControllerAtBoot = true;
          return;
        }
        if (this.reloading) return;
        if (this.applyingBySelf) {
          this.reloadPageNow(true);
          return;
        }
        // Another tab triggered SKIP_WAITING. Never wipe unsaved edits; let user know cleanly.
        if (
          !this.hasUnsavedEdits &&
          !this.userInteracted &&
          Date.now() - this.bootAtMs <= RELOAD_INSTALL_WINDOW_MS
        ) {
          this.reloadPageNow();
          return;
        }
        this.emit({
          status: 'ready',
          updateAvailable: true,
          updatedInOtherTab: true,
          error: undefined,
        });
      });

      if (isProdBuild()) {
        void this.attachExistingRegistrationOnBoot();
      }
    }

    const triggerForegroundCheck = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - this.lastCheckAtMs < VISIBILITY_CHECK_THROTTLE_MS) return;
      void this.checkForUpdates({ manual: false });
    };

    document.addEventListener('visibilitychange', triggerForegroundCheck);
    // On macOS Safari, clicking back into a visible window fires `focus` without `visibilitychange`
    window.addEventListener('focus', triggerForegroundCheck);
    // Safari BFCache restores trigger `pageshow` with `persisted === true`
    window.addEventListener('pageshow', (event) => {
      if ((event as PageTransitionEvent).persisted) {
        void this.checkForUpdates({ manual: false });
      }
    });

    window.addEventListener('online', () => {
      if (Date.now() - this.lastCheckAtMs < ONLINE_CHECK_THROTTLE_MS) return;
      void this.checkForUpdates({ manual: false });
    });

    // Cross-browser cross-tab notification (works even in browsers/modes where SW is absent)
    window.addEventListener('storage', (e) => {
      if (e.key !== CROSS_TAB_UPDATE_KEY || this.applyingBySelf || this.reloading) return;
      const raw = e.newValue ?? '';
      const sep = raw.lastIndexOf(':');
      const signalTs = sep >= 0 ? Number(raw.slice(sep + 1)) : NaN;
      if (Number.isFinite(signalTs) && signalTs < this.bootAtMs) return;
      this.emit({
        status: 'ready',
        updateAvailable: true,
        updatedInOtherTab: true,
        error: undefined,
      });
    });

    if (isProdBuild()) {
      window.setInterval(() => {
        if (document.visibilityState === 'visible') {
          void this.checkForUpdates({ manual: false });
        }
      }, PERIODIC_CHECK_INTERVAL_MS);
    }
  }

  private async attachExistingRegistrationOnBoot(): Promise<void> {
    if (!('serviceWorker' in navigator)) return;
    try {
      const scopeUrl = resolveScopeUrl();
      const existing = await getScopedRegistration(scopeUrl);
      if (!existing) {
        // Cold first visit (no SW yet): keep boot lean and let registerDeferred() register later,
        // but still schedule a quiet version.json check for SW-less/Private Safari tabs.
        window.setTimeout(() => {
          if (!this.reloading && this.lastCheckAtMs === 0) {
            void this.checkForUpdates({ manual: false });
          }
        }, 3500);
        return;
      }

      // Re-register with updateViaCache: 'none' so older registrations upgrade immediately
      // and never reuse HTTP-cached sw.js / workbox runtime scripts in Safari.
      const swUrl = `${getBaseUrl()}sw.js`;
      this.swRegisterStarted = true;
      const upgraded = await navigator.serviceWorker
        .register(swUrl, { scope: getBaseUrl(), updateViaCache: 'none' })
        .catch(() => existing);

      this.attachRegistration(upgraded, 'already_waiting_on_boot');

      if (this.reloading) return;

      // On explicit Cmd+R reload, check immediately; on normal open, yield briefly after paint.
      if (this.navigationType === 'reload') {
        void this.checkForUpdates({ manual: false });
      } else {
        window.setTimeout(() => {
          if (!this.reloading) {
            void this.checkForUpdates({ manual: false });
          }
        }, 1200);
      }
    } catch {
      // SW unavailable (e.g. restricted private mode)
    }
  }

  /**
   * Called after first chart paints (and DE441 settles) to register SW on a cold first visit.
   * Safe to call multiple times; no-op if already registered on boot.
   */
  registerDeferred(): void {
    if (this.swRegisterStarted || !isProdBuild()) return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    this.swRegisterStarted = true;

    const swUrl = `${getBaseUrl()}sw.js`;
    void navigator.serviceWorker
      .register(swUrl, { scope: getBaseUrl(), updateViaCache: 'none' })
      .then((reg) => {
        this.attachRegistration(reg, 'already_waiting_on_boot');
      })
      .catch(() => {
        this.swRegisterStarted = false;
      });
  }

  private attachRegistration(
    reg: ServiceWorkerRegistration,
    waitingSource: 'already_waiting_on_boot' | 'installed_after_boot',
  ): void {
    this.registration = reg;

    if (reg.waiting && hasOwnController()) {
      this.handleWaitingWorker(reg.waiting, waitingSource);
    }

    if (reg.installing) {
      this.attachInstallingWorker(reg.installing);
    }

    if (!this.attachedRegistrations.has(reg)) {
      this.attachedRegistrations.add(reg);
      reg.addEventListener('updatefound', () => {
        const installing = reg.installing;
        if (installing) {
          this.attachInstallingWorker(installing);
        }
      });
    }
  }

  private attachInstallingWorker(worker: ServiceWorker): void {
    if (this.attachedWorkers.has(worker)) return;
    this.attachedWorkers.add(worker);

    if (hasOwnController() && worker.state === 'installing') {
      this.emit({ status: 'downloading', error: undefined });
      this.armDownloadingWatchdog();
    }

    const inspectState = () => {
      if (worker.state === 'installed' && hasOwnController()) {
        this.clearDownloadingWatchdog();
        this.handleWaitingWorker(worker, 'installed_after_boot');
      } else if (
        (worker.state === 'activating' || worker.state === 'activated') &&
        this.snapshot.status === 'downloading'
      ) {
        this.clearDownloadingWatchdog();
        this.emit({
          status: 'ready',
          updateAvailable: true,
          hasWaitingWorker: false,
          error: undefined,
        });
      } else if (
        worker.state === 'redundant' &&
        this.snapshot.status === 'downloading'
      ) {
        this.clearDownloadingWatchdog();
        if (isRemoteBuildNewer(APP_BUILD_INFO.buildId, this.snapshot.remoteVersion)) {
          this.emit({
            status: 'ready',
            updateAvailable: true,
            hasWaitingWorker: false,
            error: undefined,
          });
        } else {
          this.emit({ status: 'idle' });
        }
      }
    };

    worker.addEventListener('statechange', inspectState);
    // Catch micro-race if worker already transitioned to 'installed' before listener attached
    inspectState();
  }

  private handleWaitingWorker(
    worker: ServiceWorker,
    source: 'already_waiting_on_boot' | 'installed_after_boot',
  ): void {
    this.clearDownloadingWatchdog();
    this.emit({
      status: 'ready',
      updateAvailable: true,
      hasWaitingWorker: true,
      error: undefined,
    });

    const nowMs = Date.now();
    const shouldAuto = shouldAutoActivateUpdate({
      navigationType: this.navigationType,
      source,
      elapsedSinceBootMs: nowMs - this.bootAtMs,
      userInteracted: this.userInteracted,
      hasUnsavedEdits: this.hasUnsavedEdits,
      lastAutoReloadAtMs: readLastAutoReloadAt(),
      nowMs,
    });

    if (shouldAuto && !this.reloading && !this.applyingBySelf) {
      writeLastAutoReloadAt(nowMs);
      void this.activateWaitingWorker(worker);
    }
  }

  private async fetchRemoteVersion(): Promise<RemoteVersionInfo | null> {
    if (typeof fetch === 'undefined') return null;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller
      ? window.setTimeout(() => controller.abort(), VERSION_FETCH_TIMEOUT_MS)
      : null;

    try {
      const url = `${getBaseUrl()}version.json?t=${Date.now()}`;
      const resp = await fetch(url, {
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        ...(controller ? { signal: controller.signal } : {}),
      });
      if (!resp.ok) return null;
      const data: unknown = await resp.json();
      return parseRemoteVersionPayload(data);
    } catch {
      return null;
    } finally {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    }
  }

  async checkForUpdates(opts: { manual?: boolean } = {}): Promise<AppUpdateSnapshot> {
    const manual = Boolean(opts.manual);
    if (this.checkInFlight) {
      if (manual) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
          return this.emit({ status: 'offline', error: undefined });
        }
        if (!this.snapshot.updateAvailable) {
          this.emit({ status: 'checking', error: undefined });
        }
        const snap = await this.checkInFlight;
        if (snap.status === 'idle' && !snap.updateAvailable && !snap.updatedInOtherTab) {
          return this.emit({ status: 'up_to_date', error: undefined });
        }
        return snap;
      }
      return this.checkInFlight;
    }

    const run = async (): Promise<AppUpdateSnapshot> => {
      this.lastCheckAtMs = Date.now();

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (manual) {
          return this.emit({ status: 'offline', error: undefined });
        }
        return this.snapshot;
      }

      if (manual && !this.snapshot.updateAvailable) {
        this.emit({ status: 'checking', error: undefined });
      }

      try {
        if (!this.registration && 'serviceWorker' in navigator && isProdBuild()) {
          const existing = await getScopedRegistration(resolveScopeUrl());
          if (existing) {
            this.attachRegistration(existing, 'installed_after_boot');
          }
        }

        const [remoteVersion] = await Promise.all([
          this.fetchRemoteVersion(),
          this.registration
            ? withTimeout(this.registration.update(), SW_UPDATE_TIMEOUT_MS, undefined)
            : Promise.resolve(undefined),
        ]);

        const reg = this.registration;
        const hasWaiting = Boolean(reg?.waiting && hasOwnController());
        const isInstalling = Boolean(reg?.installing && hasOwnController());

        if (hasWaiting && reg?.waiting) {
          this.handleWaitingWorker(reg.waiting, 'installed_after_boot');
          return this.emit({
            remoteVersion: remoteVersion ?? this.snapshot.remoteVersion,
            lastCheckedAt: new Date(),
          });
        }

        if (isInstalling && reg?.installing) {
          this.attachInstallingWorker(reg.installing);
          this.armDownloadingWatchdog();
          return this.emit({
            status: 'downloading',
            remoteVersion: remoteVersion ?? this.snapshot.remoteVersion,
            lastCheckedAt: new Date(),
          });
        }

        const remoteNewer = isRemoteBuildNewer(APP_BUILD_INFO.buildId, remoteVersion);
        if (remoteNewer) {
          // Server definitely has a newer build (version.json), even if Safari didn't pick up
          // sw.js on the first pass. Give reg.update() one quick bounded retry before surfacing fallback.
          if (reg) {
            await delay(800);
            await withTimeout(reg.update(), SW_UPDATE_TIMEOUT_MS, undefined);
            if (reg.waiting && hasOwnController()) {
              this.handleWaitingWorker(reg.waiting, 'installed_after_boot');
              return this.emit({
                remoteVersion,
                lastCheckedAt: new Date(),
              });
            }
            if (reg.installing && hasOwnController()) {
              this.attachInstallingWorker(reg.installing);
              this.armDownloadingWatchdog();
              return this.emit({
                status: 'downloading',
                remoteVersion,
                lastCheckedAt: new Date(),
              });
            }
          }

          this.clearDownloadingWatchdog();
          return this.emit({
            status: 'ready',
            updateAvailable: true,
            hasWaitingWorker: false,
            remoteVersion,
            lastCheckedAt: new Date(),
            error: undefined,
          });
        }

        if (this.snapshot.updateAvailable || this.snapshot.updatedInOtherTab) {
          return this.emit({
            remoteVersion: remoteVersion ?? this.snapshot.remoteVersion,
            lastCheckedAt: new Date(),
          });
        }

        return this.emit({
          status: manual ? 'up_to_date' : 'idle',
          remoteVersion: remoteVersion ?? this.snapshot.remoteVersion,
          lastCheckedAt: new Date(),
          error: undefined,
        });
      } catch (err) {
        if (manual) {
          return this.emit({
            status: 'error',
            lastCheckedAt: new Date(),
            error: err instanceof Error ? err.message : String(err),
          });
        }
        return this.snapshot;
      }
    };

    this.checkInFlight = run().finally(() => {
      this.checkInFlight = null;
    });
    return this.checkInFlight;
  }

  private async activateWaitingWorker(worker: ServiceWorker): Promise<void> {
    if (this.reloading) return;
    this.applyingBySelf = true;
    this.emit({ status: 'applying', error: undefined });

    const onStateChange = () => {
      if (worker.state === 'activated' || worker.state === 'redundant') {
        window.setTimeout(() => {
          if (!this.reloading) this.reloadPageNow(true);
        }, 120);
      }
    };
    worker.addEventListener('statechange', onStateChange);

    try {
      worker.postMessage({ type: 'SKIP_WAITING' });
    } catch {
      this.reloadPageNow(true);
      return;
    }

    // Safety fallback if Safari drops controllerchange or statechange
    window.setTimeout(() => {
      if (!this.reloading) {
        this.reloadPageNow(true);
      }
    }, 2500);
  }

  /**
   * Applies an available update cleanly:
   * 1. If a waiting SW is precached, promotes it via SKIP_WAITING (offline-safe & instant).
   * 2. If another tab already activated the new SW, simply reloads.
   * 3. If version.json confirmed a newer release while Safari's SW was wedged,
   *    clears ONLY this app's SW + precache (preserving IndexedDB & localStorage) and reloads.
   */
  async applyUpdate(): Promise<void> {
    if (this.reloading) return;

    if (this.snapshot.updatedInOtherTab) {
      this.applyingBySelf = true;
      this.emit({ status: 'applying', error: undefined });
      this.reloadPageNow();
      return;
    }

    const reg = this.registration;
    if (reg?.waiting) {
      await this.activateWaitingWorker(reg.waiting);
      return;
    }

    this.applyingBySelf = true;
    this.emit({ status: 'applying', error: undefined });

    if (reg) {
      await withTimeout(reg.update(), SW_UPDATE_TIMEOUT_MS, undefined);
      if (reg.waiting) {
        await this.activateWaitingWorker(reg.waiting);
        return;
      }
    }

    // Fallback for wedged SW / HTTP-cached sw.js (e.g. Safari) or non-SW environments.
    // NEVER clear SW + precache while offline — that would destroy the working offline PWA!
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.applyingBySelf = false;
      this.emit({ status: 'offline', error: undefined });
      return;
    }

    await this.forceRefreshAppShell();
  }

  /**
   * Safe escape hatch: unregisters ONLY this app's Service Worker and removes ONLY this app's
   * Workbox precache bucket, refreshes index.html in HTTP cache, and reloads.
   * NEVER touches IndexedDB (saved charts, cities), localStorage (settings), or sibling apps.
   * Aborts cleanly when offline so the cached offline PWA is never bricked.
   */
  async forceRefreshAppShell(): Promise<boolean> {
    if (this.reloading) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.applyingBySelf = false;
      this.emit({ status: 'offline', error: undefined });
      return false;
    }
    this.applyingBySelf = true;
    this.emit({ status: 'applying', error: undefined });

    const scopeUrl = resolveScopeUrl();

    try {
      if ('serviceWorker' in navigator) {
        const reg = this.registration ?? (await getScopedRegistration(scopeUrl));
        if (reg && reg.scope === scopeUrl) {
          await withTimeout(reg.unregister(), SW_CLEANUP_TIMEOUT_MS, false);
        }
      }

      if (typeof caches !== 'undefined') {
        const keys = await withTimeout(caches.keys(), SW_CLEANUP_TIMEOUT_MS, [] as string[]);
        await withTimeout(
          Promise.all(
            keys
              .filter((name) => isAppShellCacheName(name, scopeUrl))
              .map((name) => caches.delete(name).catch(() => false)),
          ),
          SW_CLEANUP_TIMEOUT_MS,
          [],
        );
      }

      // Prime browser's HTTP cache with fresh index.html before reloading (beats Safari max-age=600)
      if (typeof fetch !== 'undefined' && navigator.onLine !== false) {
        await withTimeout(
          fetch(window.location.href, { cache: 'reload' }),
          SW_CLEANUP_TIMEOUT_MS,
          undefined,
        );
      }
    } catch {
      // fall through to reload
    }

    this.reloadPageNow(true);
    return true;
  }

  private reloadPageNow(broadcast = false): void {
    if (this.reloading) return;
    this.reloading = true;
    if (broadcast) {
      signalCrossTabUpdate();
    }
    window.location.reload();
  }
}

export const sharedAppUpdater = new AppUpdaterController();
