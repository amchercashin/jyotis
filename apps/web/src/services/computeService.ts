import type {
  CalculationConfig,
  FullChartResult,
  GeoCoordinates,
  UtDateTime,
} from '@jyotish/core';
import type { WorkerRequest, WorkerResponse } from '../worker/ephemeris.worker.ts';

export interface ComputeFullResponse {
  version: string;
  computeMs: number;
  result: FullChartResult;
}

/**
 * Server-Ready граница вычислений (ComputeService).
 * Открытые расчёты исполняются локально в Web Worker; будущие PRO-модули
 * (серверная авто-ректификация, PDF, ИИ) могут маршрутизироваться в серверный RPC.
 */
export interface ComputeService {
  calcFullChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
  ): Promise<ComputeFullResponse>;
  dispose(): void;
}

export class LocalWorkerComputeService implements ComputeService {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<
    number,
    {
      resolve: (val: ComputeFullResponse) => void;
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
        for (const entry of this.pending.values()) {
          entry.reject(new Error(e.message || 'Worker error'));
        }
        this.pending.clear();
      };
    }
    return this.worker;
  }

  calcFullChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
  ): Promise<ComputeFullResponse> {
    const worker = this.ensureWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const req: WorkerRequest = {
        id,
        type: 'calc_full',
        ut,
        observer,
        config,
      };
      worker.postMessage(req);
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.pending.clear();
  }
}
