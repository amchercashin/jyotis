import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import wasmAssetUrl from '@jyotish/ephemeris-swisseph-wasm/wasm/swisseph.wasm?url';
import {
  calculateBasicChart,
  calculateFullChart,
  type BasicChartResult,
  type CalculationConfig,
  type FullChartResult,
  type GeoCoordinates,
  type UtDateTime,
} from '@jyotish/core';

export type WorkerRequest =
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

export type WorkerResponse =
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

let providerPromise: Promise<SwissEphemerisWasmProvider> | null = null;

function getProvider(): Promise<SwissEphemerisWasmProvider> {
  if (!providerPromise) {
    const base = new URL(import.meta.env.BASE_URL, self.location.origin).href.replace(
      /\/$/,
      '',
    );
    const resolvedWasmUrl = new URL(wasmAssetUrl, self.location.origin).href;
    const provider = new SwissEphemerisWasmProvider({
      wasmUrl: resolvedWasmUrl,
      epheBaseUrl: `${base}/ephe`,
    });
    providerPromise = provider
      .init()
      .then(() => provider)
      .catch((err) => {
        providerPromise = null; // Prevent permanent promise poisoning
        throw err;
      });
  }
  return providerPromise;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    const provider = await getProvider();
    const t0 = performance.now();
    if (req.type === 'calc_basic') {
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
