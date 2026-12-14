import type {
  BasicChartResult,
  DayRequest,
  DayResult,
  TransitRequest,
  TransitResult,
  CalculationConfig,
  FullChartResult,
  GeoCoordinates,
  UtDateTime,
} from '@jyotish/core';
import type { WasmLoadProgress } from '@jyotish/ephemeris-swisseph-wasm';
import type {
  EpheUpgradeStatus,
  WorkerMessage,
  WorkerRequest,
} from '../worker/ephemeris.worker.ts';

export type { EpheUpgradeStatus, WasmLoadProgress };

export interface ComputeResponse<T> {
  version: string;
  computeMs: number;
  result: T;
}

export interface EpheStatusSnapshot {
  status: EpheUpgradeStatus;
  fraction?: number;
}

/**
 * Server-Ready граница вычислений (ComputeService).
 * Поддерживает Fast (calcBasicChart) и Full (calcFullChart) пайплайны,
 * ранний прогрев WASM, потоковый прогресс загрузки и фоновый апгрейд DE441 .se1.
 */
export interface ComputeService {
  calcDay(request: DayRequest): Promise<ComputeResponse<DayResult>>;
  calcTransits(request: TransitRequest): Promise<ComputeResponse<TransitResult>>;
  warmup(): void;
  retryEphemerisUpgrade(): void;
  getEpheStatus(): EpheStatusSnapshot;
  onBootProgress(listener: (progress: WasmLoadProgress) => void): () => void;
  onEpheStatus(listener: (snapshot: EpheStatusSnapshot) => void): () => void;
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
  private warmedUp = false;
  private lastBootProgress: WasmLoadProgress | null = null;
  private epheStatus: EpheStatusSnapshot = { status: 'idle' };
  private bootListeners = new Set<(progress: WasmLoadProgress) => void>();
  private epheListeners = new Set<(snapshot: EpheStatusSnapshot) => void>();

  private pending = new Map<
    number,
    {
      resolve: (val: unknown) => void;
      reject: (err: Error) => void;
    }
  >();

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('../worker/ephemeris.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (e: MessageEvent<WorkerMessage>) => {
        const msg = e.data;
        if ('event' in msg) {
          if (msg.event === 'progress') {
            this.lastBootProgress = msg.progress;
            for (const cb of this.bootListeners) {
              cb(msg.progress);
            }
          } else if (msg.event === 'ephe_status') {
            const snap: EpheStatusSnapshot =
              msg.fraction !== undefined
                ? { status: msg.status, fraction: msg.fraction }
                : { status: msg.status };
            this.epheStatus = snap;
            for (const cb of this.epheListeners) {
              cb(snap);
            }
          }
          return;
        }

        const entry = this.pending.get(msg.id);
        if (!entry) return;
        this.pending.delete(msg.id);
        if (msg.ok) {
          if (msg.type === 'warmup') {
            entry.resolve({
              version: msg.version,
              hasSwissEphemeris: msg.hasSwissEphemeris,
            });
          } else {
            entry.resolve({
              version: msg.version,
              computeMs: msg.computeMs,
              result: msg.result,
            });
          }
        } else {
          entry.reject(new Error(msg.error));
        }
      };
      this.worker.onerror = (e) => {
        // Terminate & clear dead worker so subsequent calls recreate a healthy worker!
        this.worker?.terminate();
        this.worker = null;
        this.warmedUp = false;
        this.epheStatus = { status: 'error' };
        for (const cb of this.epheListeners) {
          cb(this.epheStatus);
        }
        const err = new Error(e.message || 'Ephemeris worker crashed');
        for (const entry of this.pending.values()) {
          entry.reject(err);
        }
        this.pending.clear();
      };
    }
    return this.worker;
  }

  warmup(): void {
    if (this.warmedUp || typeof Worker === 'undefined') return;
    this.warmedUp = true;
    const worker = this.ensureWorker();
    const id = this.nextId++;
    const req: WorkerRequest = { id, type: 'warmup' };
    this.pending.set(id, {
      resolve: () => {},
      reject: () => {
        this.warmedUp = false;
      },
    });
    worker.postMessage(req);
  }

  retryEphemerisUpgrade(): void {
    if (typeof Worker === 'undefined') return;
    if (this.epheStatus.status === 'ready' || this.epheStatus.status === 'loading') return;
    const worker = this.ensureWorker();
    const id = this.nextId++;
    const req: WorkerRequest = { id, type: 'retry_ephe' };
    this.pending.set(id, {
      resolve: () => {},
      reject: () => {},
    });
    worker.postMessage(req);
  }

  getEpheStatus(): EpheStatusSnapshot {
    return this.epheStatus;
  }

  onBootProgress(listener: (progress: WasmLoadProgress) => void): () => void {
    this.bootListeners.add(listener);
    if (this.lastBootProgress) {
      listener(this.lastBootProgress);
    }
    return () => {
      this.bootListeners.delete(listener);
    };
  }

  onEpheStatus(listener: (snapshot: EpheStatusSnapshot) => void): () => void {
    this.epheListeners.add(listener);
    if (this.epheStatus.status !== 'idle') {
      listener(this.epheStatus);
    }
    return () => {
      this.epheListeners.delete(listener);
    };
  }

  private dispatch<T>(build: (id: number) => WorkerRequest): Promise<ComputeResponse<T>> {
    const worker = this.ensureWorker();
    this.warmedUp = true;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (val: unknown) => void,
        reject,
      });
      try {
        worker.postMessage(build(id));
      } catch (error) {
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  calcDay(request: DayRequest): Promise<ComputeResponse<DayResult>> {
    return this.dispatch((id) => ({ id, type: 'day', request }));
  }

  calcTransits(request: TransitRequest): Promise<ComputeResponse<TransitResult>> {
    return this.dispatch((id) => ({ id, type: 'transits', request }));
  }

  calcBasicChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
    utcOffsetMinutes: number,
  ): Promise<ComputeResponse<BasicChartResult>> {
    return this.dispatch((id) => ({
      id,
      type: 'calc_basic',
      ut,
      observer,
      config,
      utcOffsetMinutes,
    }));
  }

  calcFullChart(
    ut: UtDateTime,
    observer: GeoCoordinates,
    config: CalculationConfig,
    utcOffsetMinutes: number,
  ): Promise<ComputeResponse<FullChartResult>> {
    return this.dispatch((id) => ({
      id,
      type: 'calc_full',
      ut,
      observer,
      config,
      utcOffsetMinutes,
    }));
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.warmedUp = false;
    const err = new Error('ComputeService disposed');
    for (const entry of this.pending.values()) {
      entry.reject(err);
    }
    this.pending.clear();
  }
}

/** Shared singleton avoids double WASM worker creation in React 19 StrictMode. */
export const sharedComputeService = new LocalWorkerComputeService();
