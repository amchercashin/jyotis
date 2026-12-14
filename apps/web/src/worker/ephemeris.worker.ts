import { channelKey } from '../services/channel.ts';
import {
  SwissEphemerisWasmProvider,
  type WasmLoadProgress,
} from '@jyotish/ephemeris-swisseph-wasm';
import wasmAssetUrl from '@jyotish/ephemeris-swisseph-wasm/wasm/swisseph.wasm?url';
import seplAssetUrl from '@jyotish/ephemeris-swisseph-wasm/ephe/sepl_18.se1?url';
import semoAssetUrl from '@jyotish/ephemeris-swisseph-wasm/ephe/semo_18.se1?url';
import leapAssetUrl from '@jyotish/ephemeris-swisseph-wasm/ephe/seleapsec.txt?url';
import {
  SATURN_TRANSITION_LOOKAHEAD_DAYS,
  SATURN_TRANSITION_LOOKBACK_DAYS,
  calculateBasicChart,
  calculateDay,
  calculateFullChart,
  calculateSaturnSignTransitions,
  calculateTransits,
  type BasicChartResult,
  type CalculationConfig,
  type DayRequest,
  type DayResult,
  type FullChartResult,
  type GeoCoordinates,
  type SaturnSignTransition,
  type TransitRequest,
  type TransitResult,
  type UtDateTime,
} from '@jyotish/core';

export type EpheUpgradeStatus = 'idle' | 'loading' | 'ready' | 'error';

export type WorkerRequest =
  | { id: number; type: 'transits'; request: TransitRequest }
  | { id: number; type: 'day'; request: DayRequest }
  | {
      id: number;
      type: 'warmup';
    }
  | {
      id: number;
      type: 'retry_ephe';
    }
  | {
      id: number;
      type: 'calc_basic';
      ut: UtDateTime;
      observer: GeoCoordinates;
      config: CalculationConfig;
      utcOffsetMinutes: number;
    }
  | {
      id: number;
      type: 'calc_full';
      ut: UtDateTime;
      observer: GeoCoordinates;
      config: CalculationConfig;
      utcOffsetMinutes: number;
    };

export type WorkerEvent =
  | {
      event: 'progress';
      progress: WasmLoadProgress;
    }
  | {
      event: 'ephe_status';
      status: EpheUpgradeStatus;
      fraction?: number;
    };

export type WorkerResponse =
  | {
      id: number;
      type: 'transits';
      ok: true;
      result: TransitResult;
      version: string;
      computeMs: number;
    }
  | { id: number; type: 'day'; ok: true; result: DayResult; version: string; computeMs: number }
  | {
      id: number;
      type: 'warmup';
      ok: true;
      version: string;
      hasSwissEphemeris: boolean;
    }
  | {
      id: number;
      type: 'calc_basic';
      ok: true;
      version: string;
      computeMs: number;
      result: BasicChartResult;
    }
  | {
      id: number;
      type: 'calc_full';
      ok: true;
      version: string;
      computeMs: number;
      result: FullChartResult;
    }
  | {
      id: number;
      ok: false;
      error: string;
    };

export type WorkerMessage = WorkerResponse | WorkerEvent;

const EPHE_CACHE_NAME = channelKey('jyotish-ephe-dataset');
const WASM_RAW_BYTES_HINT = 412_400;

interface EpheAssetEntry {
  filename: string;
  url: string;
  rawBytesHint: number;
}

function resolveAssetUrl(assetUrl: string): string {
  if (assetUrl.startsWith('data:') || assetUrl.startsWith('blob:')) {
    return assetUrl;
  }
  return new URL(assetUrl, self.location.origin).href;
}

function getEpheAssets(): EpheAssetEntry[] {
  return [
    { filename: 'sepl_18.se1', url: resolveAssetUrl(seplAssetUrl), rawBytesHint: 864_600 },
    { filename: 'semo_18.se1', url: resolveAssetUrl(semoAssetUrl), rawBytesHint: 1_305_000 },
    { filename: 'seleapsec.txt', url: resolveAssetUrl(leapAssetUrl), rawBytesHint: 282 },
  ];
}

function isHttpUrl(url: string): boolean {
  return url.startsWith('http://') || url.startsWith('https://');
}

async function openEpheCache(): Promise<Cache | null> {
  try {
    if (typeof self.caches === 'undefined') return null;
    return await self.caches.open(EPHE_CACHE_NAME);
  } catch {
    return null;
  }
}

/**
 * Checks if full JPL DE441 .se1 ephemeris files are already stored locally in Cache Storage.
 * On warm/repeat PWA launches this hits in ~3-8 ms so the very first chart uses exact DE441!
 */
async function readCachedEphemerisFiles(): Promise<Record<string, Uint8Array> | null> {
  const cache = await openEpheCache();
  if (!cache) return null;

  const assets = getEpheAssets();
  const files: Record<string, Uint8Array> = {};

  for (const asset of assets) {
    if (!isHttpUrl(asset.url)) {
      // Tiny Vite-inlined data: URL (seleapsec.txt) — zero network cost
      const resp = await fetch(asset.url);
      files[asset.filename] = new Uint8Array(await resp.arrayBuffer());
      continue;
    }
    const cached = await cache.match(asset.url);
    if (!cached) return null;
    files[asset.filename] = new Uint8Array(await cached.arrayBuffer());
  }

  return files;
}

async function fetchAndCacheEpheAsset(
  asset: EpheAssetEntry,
  cache: Cache | null,
  onBytes: (delta: number) => void,
): Promise<Uint8Array> {
  if (cache && isHttpUrl(asset.url)) {
    const cached = await cache.match(asset.url);
    if (cached) {
      const buf = new Uint8Array(await cached.arrayBuffer());
      onBytes(buf.byteLength);
      return buf;
    }
  }

  const resp = await fetch(asset.url);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${asset.filename}: HTTP ${resp.status}`);
  }

  // Clone before streaming so Cache Storage receives the untouched response
  const cachePutPromise =
    cache && isHttpUrl(asset.url)
      ? cache.put(asset.url, resp.clone()).catch(() => {})
      : Promise.resolve();

  let bytes: Uint8Array;
  if (resp.body && typeof resp.body.getReader === 'function') {
    const reader = resp.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
        onBytes(value.byteLength);
      }
    }
    bytes = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
  } else {
    bytes = new Uint8Array(await resp.arrayBuffer());
    onBytes(bytes.byteLength);
  }

  await cachePutPromise;
  return bytes;
}

let providerPromise: Promise<SwissEphemerisWasmProvider> | null = null;
let epheUpgradeStarted = false;

function scheduleBackgroundEphemerisUpgrade(provider: SwissEphemerisWasmProvider): void {
  if (epheUpgradeStarted || provider.hasSwissEphemerisFiles) return;
  epheUpgradeStarted = true;

  self.postMessage({
    event: 'ephe_status',
    status: 'loading',
    fraction: 0,
  } satisfies WorkerEvent);

  // Yield one tick so the initial Moshier calculation message runs and posts back immediately
  setTimeout(() => {
    void (async () => {
      try {
        const cache = await openEpheCache();
        const assets = getEpheAssets();
        const totalExpected = assets.reduce((sum, a) => sum + a.rawBytesHint, 0);
        let loadedTotal = 0;
        let lastReport = 0;

        const entries = await Promise.all(
          assets.map(async (asset) => {
            const bytes = await fetchAndCacheEpheAsset(asset, cache, (delta) => {
              loadedTotal += delta;
              const now = performance.now();
              if (now - lastReport > 90) {
                lastReport = now;
                self.postMessage({
                  event: 'ephe_status',
                  status: 'loading',
                  fraction: Math.min(0.99, loadedTotal / totalExpected),
                } satisfies WorkerEvent);
              }
            });
            return [asset.filename, bytes] as const;
          }),
        );

        const fileMap: Record<string, Uint8Array> = {};
        for (const [name, bytes] of entries) {
          fileMap[name] = bytes;
        }

        // Prune obsolete hashed .se1 entries from Cache Storage after ephemeris upgrades
        if (cache) {
          const activeUrls = new Set(assets.filter((a) => isHttpUrl(a.url)).map((a) => a.url));
          void cache
            .keys()
            .then((keys) =>
              Promise.all(
                keys.filter((req) => !activeUrls.has(req.url)).map((req) => cache.delete(req)),
              ),
            )
            .catch(() => {});
        }

        provider.mountEphemerisData(fileMap);
        self.postMessage({
          event: 'ephe_status',
          status: 'ready',
          fraction: 1,
        } satisfies WorkerEvent);
      } catch {
        epheUpgradeStarted = false;
        self.postMessage({
          event: 'ephe_status',
          status: 'error',
        } satisfies WorkerEvent);
      }
    })();
  }, 30);
}

function getProvider(): Promise<SwissEphemerisWasmProvider> {
  if (!providerPromise) {
    providerPromise = (async () => {
      const resolvedWasmUrl = resolveAssetUrl(wasmAssetUrl);

      // Fast local Cache Storage probe: if .se1 files are already cached, mount immediately!
      const cachedEphe = await readCachedEphemerisFiles();

      const provider = new SwissEphemerisWasmProvider({
        wasmUrl: resolvedWasmUrl,
        wasmRawBytesHint: WASM_RAW_BYTES_HINT,
        ...(cachedEphe ? { ephemerisFiles: cachedEphe } : { deferEphemerisMount: true }),
        onProgress(progress) {
          self.postMessage({
            event: 'progress',
            progress,
          } satisfies WorkerEvent);
        },
      });

      await provider.init();

      if (provider.hasSwissEphemerisFiles) {
        self.postMessage({
          event: 'ephe_status',
          status: 'ready',
          fraction: 1,
        } satisfies WorkerEvent);
      } else {
        scheduleBackgroundEphemerisUpgrade(provider);
      }

      return provider;
    })().catch((err) => {
      providerPromise = null;
      throw err;
    });
  }
  return providerPromise;
}

const SATURN_CACHE_PAD_DAYS = 5 * 365.25;
let saturnTransitionCache: {
  key: string;
  startJd: number;
  endJd: number;
  transitions: readonly SaturnSignTransition[];
} | null = null;

function getCachedSaturnTransitions(
  provider: SwissEphemerisWasmProvider,
  req: TransitRequest,
): readonly SaturnSignTransition[] {
  const obsTag =
    req.config.coordinateFrame === 'topocentric'
      ? `${req.observer.latitude.toFixed(4)},${req.observer.longitude.toFixed(4)},${req.observer.elevationMeters ?? 0}`
      : 'geo';
  const key = `${req.config.ayanamsha}|${req.config.coordinateFrame}|${obsTag}|${provider.hasSwissEphemerisFiles ? 'swe' : 'mosh'}`;
  if (
    saturnTransitionCache &&
    saturnTransitionCache.key === key &&
    req.jdUt >= saturnTransitionCache.startJd + SATURN_TRANSITION_LOOKBACK_DAYS &&
    req.jdUt <= saturnTransitionCache.endJd - SATURN_TRANSITION_LOOKAHEAD_DAYS
  ) {
    return saturnTransitionCache.transitions;
  }
  const lookbackDays = SATURN_TRANSITION_LOOKBACK_DAYS + SATURN_CACHE_PAD_DAYS;
  const lookaheadDays = SATURN_TRANSITION_LOOKAHEAD_DAYS + SATURN_CACHE_PAD_DAYS;
  const transitions = calculateSaturnSignTransitions(provider, req.jdUt, req.observer, req.config, {
    lookbackDays,
    lookaheadDays,
  });
  saturnTransitionCache = {
    key,
    startJd: req.jdUt - lookbackDays,
    endJd: req.jdUt + lookaheadDays,
    transitions,
  };
  return transitions;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    const provider = await getProvider();
    if (!provider.hasSwissEphemerisFiles && !epheUpgradeStarted) {
      scheduleBackgroundEphemerisUpgrade(provider);
    }
    if (req.type === 'warmup' || req.type === 'retry_ephe') {
      self.postMessage({
        id: req.id,
        type: 'warmup',
        ok: true,
        version: provider.version,
        hasSwissEphemeris: provider.hasSwissEphemerisFiles,
      } satisfies WorkerResponse);
      return;
    }

    const t0 = performance.now();
    if (req.type === 'transits') {
      const base = calculateTransits(provider, req.request);
      const result: TransitResult = {
        ...base,
        saturnSignTransitions: getCachedSaturnTransitions(provider, req.request),
      };
      self.postMessage({
        id: req.id,
        type: 'transits',
        ok: true,
        version: provider.version,
        computeMs: performance.now() - t0,
        result,
      } satisfies WorkerResponse);
    } else if (req.type === 'day') {
      const result = calculateDay(provider, req.request);
      self.postMessage({
        id: req.id,
        type: 'day',
        ok: true,
        version: provider.version,
        computeMs: performance.now() - t0,
        result,
      } satisfies WorkerResponse);
    } else if (req.type === 'calc_basic') {
      const result = calculateBasicChart(
        provider,
        req.ut,
        req.observer,
        req.config,
        req.utcOffsetMinutes,
      );
      self.postMessage({
        id: req.id,
        type: 'calc_basic',
        ok: true,
        version: provider.version,
        computeMs: performance.now() - t0,
        result,
      } satisfies WorkerResponse);
    } else {
      const result = calculateFullChart(
        provider,
        req.ut,
        req.observer,
        req.config,
        req.utcOffsetMinutes,
      );
      self.postMessage({
        id: req.id,
        type: 'calc_full',
        ok: true,
        version: provider.version,
        computeMs: performance.now() - t0,
        result,
      } satisfies WorkerResponse);
    }
  } catch (err) {
    self.postMessage({
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    } satisfies WorkerResponse);
  }
};
