import { SwissEphemerisWasmProvider } from '@jyotish/ephemeris-swisseph-wasm';
import {
  calculateBasicChart,
  type BasicChartResult,
  type CalculationConfig,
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
    };

export type WorkerResponse =
  | {
      id: number;
      ok: true;
      version: string;
      computeMs: number;
      result: BasicChartResult;
    }
  | {
      id: number;
      ok: false;
      error: string;
    };

let providerPromise: Promise<SwissEphemerisWasmProvider> | null = null;

function getProvider(): Promise<SwissEphemerisWasmProvider> {
  if (!providerPromise) {
    const base = new URL('/', self.location.href).href.replace(/\/$/, '');
    const provider = new SwissEphemerisWasmProvider({
      wasmUrl: `${base}/wasm/swisseph.wasm`,
      epheBaseUrl: `${base}/ephe`,
    });
    providerPromise = provider.init().then(() => provider);
  }
  return providerPromise;
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;
  try {
    const provider = await getProvider();
    const t0 = performance.now();
    const result = calculateBasicChart(
      provider,
      req.ut,
      req.observer,
      req.config,
    );
    const computeMs = performance.now() - t0;
    const response: WorkerResponse = {
      id: req.id,
      ok: true,
      version: provider.version,
      computeMs,
      result,
    };
    self.postMessage(response);
  } catch (err) {
    const response: WorkerResponse = {
      id: req.id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
    self.postMessage(response);
  }
};
