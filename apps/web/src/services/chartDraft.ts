import type { SavedChartRecord } from '@jyotish/core';
import { channelKey } from './channel.ts';
import { parseChartsBackupJson } from './chartDb.ts';

/**
 * One-channel unsaved-chart draft. It is deliberately separate from the chart
 * repository: a draft never appears in the saved list and must survive reloads
 * without turning into a phantom saved record.
 */
export interface ChartDraft {
  readonly v: 1;
  readonly savedAt: string;
  readonly record: SavedChartRecord;
  /**
   * The signature the draft was based on (for a never-saved chart — its
   * starting signature). `null` is tolerated for forward-compatible drafts.
   */
  readonly baseSignature: string | null;
  /** The saved record `updatedAt` used for optimistic concurrency; `null` for a new/shared chart. */
  readonly baseUpdatedAt: string | null;
}

const DRAFT_KEY_PREFIX = channelKey('jyotish_chart_draft_v1');
const TAB_ID_SESSION_KEY = channelKey('jyotish_draft_tab_id');
const DRAFT_VERSION = 1;

function newTabId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `draft-tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Drafts are stored per browser tab (the tab id lives in sessionStorage and
 * survives reloads). Two tabs editing two different charts must not overwrite
 * each other's only draft slot. If sessionStorage is unavailable, we fall back
 * to one shared channel key rather than losing draft persistence entirely.
 */
export function getChartDraftKey(): string {
  try {
    const ss = getStorage('sessionStorage');
    if (ss) {
      let id = ss.getItem(TAB_ID_SESSION_KEY);
      if (!id) {
        id = newTabId();
        ss.setItem(TAB_ID_SESSION_KEY, id);
      }
      return `${DRAFT_KEY_PREFIX}:${id}`;
    }
  } catch {
    // fall through to the shared key
  }
  // Without sessionStorage there is no stable per-tab id across reloads, so a
  // single shared key is better than losing the draft on reload altogether.
  return DRAFT_KEY_PREFIX;
}

interface DraftStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getStorage(kind: 'localStorage' | 'sessionStorage'): DraftStorage | null {
  try {
    if (typeof globalThis === 'undefined' || !(kind in globalThis)) return null;
    const storage = (globalThis as unknown as Record<string, unknown>)[kind] as
      | DraftStorage
      | undefined;
    if (
      !storage ||
      typeof storage.getItem !== 'function' ||
      typeof storage.setItem !== 'function' ||
      typeof storage.removeItem !== 'function'
    ) {
      return null;
    }
    return storage;
  } catch {
    return null;
  }
}

/**
 * localStorage is the primary store (survives tab closing). sessionStorage is
 * a bounded fallback for contexts where permanent storage is unavailable: the
 * draft still survives reloads, just not closing the tab. If both fail, the app
 * continues normally without persistence instead of crashing.
 */
function getStorages(): DraftStorage[] {
  const storages: DraftStorage[] = [];
  for (const kind of ['localStorage', 'sessionStorage'] as const) {
    const storage = getStorage(kind);
    if (storage) storages.push(storage);
  }
  return storages;
}

export function parseChartDraft(raw: string | null | undefined): ChartDraft | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const obj = parsed as Record<string, unknown>;
  if (obj.v !== DRAFT_VERSION) return null;
  if (!obj.record || typeof obj.record !== 'object' || Array.isArray(obj.record)) return null;

  let record: SavedChartRecord;
  try {
    // Reuse the hardened backup validator/normalizer instead of widening the
    // trusted localStorage surface with a second hand-written schema.
    const backup = parseChartsBackupJson(JSON.stringify({ charts: [obj.record] }));
    const first = backup.valid[0];
    if (!first) return null;
    record = first;
  } catch {
    return null;
  }

  const baseSignature = typeof obj.baseSignature === 'string' ? obj.baseSignature : null;
  const baseUpdatedAt = typeof obj.baseUpdatedAt === 'string' ? obj.baseUpdatedAt : null;
  const savedAt =
    typeof obj.savedAt === 'string' && !Number.isNaN(Date.parse(obj.savedAt))
      ? obj.savedAt
      : new Date().toISOString();

  return { v: DRAFT_VERSION, savedAt, record, baseSignature, baseUpdatedAt };
}

export function readChartDraft(): ChartDraft | null {
  const key = getChartDraftKey();
  for (const storage of getStorages()) {
    try {
      const raw = storage.getItem(key);
      if (!raw) continue;
      const draft = parseChartDraft(raw);
      if (draft) return draft;
      // Corrupt/incompatible drafts are discarded rather than blocking boot.
      try {
        storage.removeItem(key);
      } catch {
        // ignore
      }
    } catch {
      // ignore unavailable/broken storage and try the next one
    }
  }
  return null;
}

export function writeChartDraft(draft: Omit<ChartDraft, 'v'>): boolean {
  let raw: string;
  try {
    raw = JSON.stringify({ ...draft, v: DRAFT_VERSION });
  } catch {
    return false;
  }
  const key = getChartDraftKey();
  for (const storage of getStorages()) {
    try {
      storage.setItem(key, raw);
      return true;
    } catch {
      // quota exceeded / private mode: try the next storage
    }
  }
  return false;
}

export function clearChartDraft(): void {
  const key = getChartDraftKey();
  for (const storage of getStorages()) {
    try {
      storage.removeItem(key);
    } catch {
      // ignore
    }
  }
  // Drop a legacy pre-tab draft key if one was left by an older build.
  for (const storage of getStorages()) {
    try {
      storage.removeItem(DRAFT_KEY_PREFIX);
    } catch {
      // ignore
    }
  }
}
