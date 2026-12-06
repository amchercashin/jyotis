import type { WasmLoadProgress } from '@jyotish/ephemeris-swisseph-wasm';
import { sharedAppUpdater } from './appUpdater.ts';

export type BootStageKey = 'shell' | 'wasm' | 'compile' | 'calc' | 'ready';

interface JyotishBootController {
  setProgress: (fraction: number, stageKey?: BootStageKey) => void;
  done: () => void;
}

declare global {
  interface Window {
    __jyotishBoot?: JyotishBootController;
  }
}

export function reportBootProgress(fraction: number, stageKey?: BootStageKey): void {
  window.__jyotishBoot?.setProgress(fraction, stageKey);
}

export function reportWasmProgress(progress: WasmLoadProgress): void {
  if (progress.stage === 'wasm_fetch') {
    // Map WASM download 0..1 into overall boot range 0.28..0.78
    reportBootProgress(0.28 + progress.fraction * 0.5, 'wasm');
  } else if (progress.stage === 'wasm_compile') {
    // Map WASM compile 0..1 into 0.78..0.90
    reportBootProgress(0.78 + progress.fraction * 0.12, 'compile');
  } else if (progress.stage === 'ready') {
    reportBootProgress(0.92, 'calc');
  }
}

export function finishBootScreen(): void {
  window.__jyotishBoot?.done();
}

/**
 * Registers the PWA Service Worker AFTER the first chart has painted (and optionally
 * after DE441 ephemeris files finish downloading) so SW precaching never steals
 * bandwidth or CPU from the cold initial load.
 * On repeat visits / reloads where a SW already exists, sharedAppUpdater.init()
 * already attached and started checking for updates immediately on boot.
 */
export function registerServiceWorkerDeferred(): void {
  sharedAppUpdater.registerDeferred();
}
