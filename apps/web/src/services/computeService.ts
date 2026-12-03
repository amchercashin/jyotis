import type {
  BasicChartResult,
  CalculationConfig,
  GeoCoordinates,
  UtDateTime,
} from '@jyotish/core';
import type { WorkerRequest, WorkerResponse } from '../worker/ephemeris.worker.ts';

export interface ComputeBasicResponse {
  version: string;
  computeMs: number;
  result: BasicChartResult;
}

/**
 * Server-Ready граница вычислений (ComputeService).
 * Сейчас исполняет расчёты в локальном Web Worker; в будущем PRO-модули могут
 * прозрачно маршрутизироваться в серверный RPC без изменений в UI.
 */
export interface ComputeService {
  calcBasicChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
  ): Promise<ComputeBasicResponse>;
  dispose(): void;
}

export class LocalWorkerComputeService implements ComputeService {
  private worker: Worker | null = null;
  private nextId = 1;
  private pending = new Map<
    number,
    {
      resolve: (val: ComputeBasicResponse) => void;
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

  calcBasicChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
  ): Promise<ComputeBasicResponse> {
    const worker = this.ensureWorker();
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      const req: WorkerRequest = {
        id,
        type: 'calc_basic',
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
