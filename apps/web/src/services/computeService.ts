import type {
  BasicChartResult,
  CalculationConfig,
  FullChartResult,
  GeoCoordinates,
  UtDateTime,
} from '@jyotish/core';
import type { WorkerRequest, WorkerResponse } from '../worker/ephemeris.worker.ts';

export interface ComputeResponse<T> {
  version: string;
  computeMs: number;
  result: T;
}

/**
 * Server-Ready граница вычислений (ComputeService).
 * Поддерживает Fast (calcBasicChart) и Full (calcFullChart) пайплайны и устойчив к падениям воркера.
 */
export interface ComputeService {
  calcBasicChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
    utcOffsetMinutes: number,
  ): Promise<ComputeResponse<BasicChartResult>>;
  calcFullChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
    utcOffsetMinutes: number,
  ): Promise<ComputeResponse<FullChartResult>>;
  dispose(): void;
}

export class LocalWorkerComputeService implements ComputeService {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<
    number,
    {
      resolve: (val: ComputeResponse<unknown>) => void;
      reject: (err: Error) => void;
    }
  >();

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(
        new URL('../worker/ephemeris.worker.ts', import.meta.url),
        { type: 'module' },
      );
      this.worker.onmessage = (e: MessageEvent<WorkerResponse>) => {
        const msg = e.data;
        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        if (msg.ok) {
          entry.resolve({
            version: msg.version,
            computeMs: msg.computeMs,
            result: msg.result,
          });
        } else {
          entry.reject(new Error(msg.error));
        }
      };
      this.worker.onerror = (e) => {
        // Terminate & clear dead worker so subsequent calls recreate a healthy worker!
        this.worker?.terminate();
        this.worker = null;
        const err = new Error(e.message || 'Ephemeris worker crashed');
        for (const entry of this.pending.values()) {
          entry.reject(err);
        }
        this.pending.clear();
      };
    }
    return this.worker;
  }

  private dispatch<T>(
    type: 'calc_basic' | 'calc_full',
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
    utcOffsetMinutes: number,
  ): Promise<ComputeResponse<T>> {
    const worker = this.ensureWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (val: ComputeResponse<unknown>) => void,
        reject,
      });
      const req: WorkerRequest = {
        id,
        type,
        ut,
        observer,
        config,
        utcOffsetMinutes,
      };
      worker.postMessage(req);
    });
  }

  calcBasicChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
    utcOffsetMinutes: number,
  ): Promise<ComputeResponse<BasicChartResult>> {
    return this.dispatch('calc_basic', ut, observer, config, utcOffsetMinutes);
  }

  calcFullChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
    utcOffsetMinutes: number,
  ): Promise<ComputeResponse<FullChartResult>> {
    return this.dispatch('calc_full', ut, observer, config, utcOffsetMinutes);
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    const err = new Error('ComputeService disposed');
    for (const entry of this.pending.values()) {
      entry.reject(err);
    }
    this.pending.clear();
  }
}

/** Shared singleton avoids double WASM worker creation in React 19 StrictMode. */
export const sharedComputeService = new LocalWorkerComputeService();
