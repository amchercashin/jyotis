// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEMO_CHARTS } from '../src/services/chartDb.ts';
import {
  clearChartDraft,
  getChartDraftKey,
  parseChartDraft,
  readChartDraft,
  writeChartDraft,
  writeChartRecoveryDraft,
} from '../src/services/chartDraft.ts';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key: string) => data.get(key) ?? null,
    key: (index: number) => Array.from(data.keys())[index] ?? null,
    removeItem: (key: string) => {
      data.delete(key);
    },
    setItem: (key: string, value: string) => {
      data.set(key, String(value));
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
  clearChartDraft();
  try {
    window.localStorage?.clear();
    window.sessionStorage.clear();
  } catch {
    // ignore
  }
});

function makeDraftRecord() {
  return {
    ...DEMO_CHARTS[0]!,
    id: 'draft-test-record',
    name: 'Черновик тестовой карты',
    notes: 'Заметка из черновика',
  };
}

describe('chart draft store', () => {
  it('round-trips a draft with its base signature and base updatedAt', () => {
    const local = memoryStorage();
    vi.stubGlobal('localStorage', local);
    const record = makeDraftRecord();
    // Keep this draft within its TTL but distinguish it from a freshly generated timestamp.
    const savedAt = new Date(Date.now() - 60_000).toISOString();
    const ok = writeChartDraft({
      savedAt,
      record,
      baseSignature: 'base-sig',
      baseUpdatedAt: '2026-12-14T12:00:00.000Z',
    });
    expect(ok).toBe(true);
    expect(local.getItem(getChartDraftKey())).toContain(record.id);
    expect(window.sessionStorage.getItem(getChartDraftKey())).toBeNull();
    const draft = readChartDraft();
    expect(draft).not.toBeNull();
    expect(draft?.record.id).toBe(record.id);
    expect(draft?.record.notes).toBe('Заметка из черновика');
    expect(draft?.baseSignature).toBe('base-sig');
    expect(draft?.baseUpdatedAt).toBe('2026-12-14T12:00:00.000Z');
    expect(draft?.savedAt).toBe(savedAt);
  });

  it('clears the draft from both storages', () => {
    const local = memoryStorage();
    vi.stubGlobal('localStorage', local);
    window.sessionStorage.setItem(getChartDraftKey(), 'stale-session-copy');
    writeChartDraft({
      savedAt: new Date().toISOString(),
      record: makeDraftRecord(),
      baseSignature: null,
      baseUpdatedAt: null,
    });
    expect(readChartDraft()).not.toBeNull();
    clearChartDraft();
    expect(readChartDraft()).toBeNull();
    expect(local.getItem(getChartDraftKey())).toBeNull();
    expect(window.sessionStorage.getItem(getChartDraftKey())).toBeNull();
  });

  it('rejects corrupt JSON, wrong versions and invalid records; read drops the corrupt value', () => {
    expect(parseChartDraft(null)).toBeNull();
    expect(parseChartDraft('{broken')).toBeNull();
    expect(parseChartDraft(JSON.stringify({ v: 99, record: makeDraftRecord() }))).toBeNull();
    expect(parseChartDraft(JSON.stringify({ v: 1, record: { id: 'x' } }))).toBeNull();
    expect(
      parseChartDraft(
        JSON.stringify({
          v: 1,
          record: { ...makeDraftRecord(), localDateTime: 'not-a-date' },
        }),
      ),
    ).toBeNull();

    const local = memoryStorage();
    local.setItem(getChartDraftKey(), '{broken');
    vi.stubGlobal('localStorage', local);
    expect(readChartDraft()).toBeNull();
    expect(local.getItem(getChartDraftKey())).toBeNull();
  });

  it('falls back to sessionStorage when localStorage refuses writes', () => {
    const brokenLocal = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    };
    vi.stubGlobal('localStorage', brokenLocal);
    const record = makeDraftRecord();
    expect(
      writeChartDraft({
        savedAt: new Date().toISOString(),
        record,
        baseSignature: null,
        baseUpdatedAt: null,
      }),
    ).toBe(true);
    expect(window.sessionStorage.getItem(getChartDraftKey())).toContain(record.id);
    expect(readChartDraft()?.record.notes).toBe('Заметка из черновика');
    clearChartDraft();
    expect(window.sessionStorage.getItem(getChartDraftKey())).toBeNull();
  });

  it('keeps drafts of two tabs isolated via the sessionStorage tab id', () => {
    const local = memoryStorage();
    vi.stubGlobal('localStorage', local);
    const firstKey = getChartDraftKey();
    const firstTabId = window.sessionStorage.getItem('jyotish_draft_tab_id');
    expect(firstTabId).toBeTruthy();
    writeChartDraft({
      savedAt: new Date().toISOString(),
      record: makeDraftRecord(),
      baseSignature: null,
      baseUpdatedAt: null,
    });
    expect(local.getItem(firstKey)).not.toBeNull();

    // Simulate another tab: new sessionStorage tab id, same localStorage.
    window.sessionStorage.setItem('jyotish_draft_tab_id', 'another-tab-id');
    const secondKey = getChartDraftKey();
    expect(secondKey).not.toBe(firstKey);
    expect(readChartDraft()).toBeNull();
    writeChartDraft({
      savedAt: new Date().toISOString(),
      record: { ...makeDraftRecord(), id: 'second-tab-record', notes: 'Вторая вкладка' },
      baseSignature: null,
      baseUpdatedAt: null,
    });
    expect(local.getItem(firstKey)).not.toBeNull();
    expect(local.getItem(secondKey)).not.toBeNull();
    expect(readChartDraft()?.record.notes).toBe('Вторая вкладка');

    // Switching back to the first tab's session restores its own draft.
    window.sessionStorage.setItem('jyotish_draft_tab_id', firstTabId!);
    expect(readChartDraft()?.record.notes).toBe('Заметка из черновика');
    clearChartDraft();
    expect(local.getItem(firstKey)).toBeNull();
    expect(local.getItem(secondKey)).not.toBeNull();
    window.sessionStorage.setItem('jyotish_draft_tab_id', 'another-tab-id');
    clearChartDraft();
  });

  it('recovers the last draft in a new tab after its tab closed, once, within the TTL', () => {
    const local = memoryStorage();
    vi.stubGlobal('localStorage', local);
    getChartDraftKey();
    const firstTabId = window.sessionStorage.getItem('jyotish_draft_tab_id');
    expect(firstTabId).toBeTruthy();
    const draft = {
      savedAt: new Date().toISOString(),
      record: makeDraftRecord(),
      baseSignature: null,
      baseUpdatedAt: null,
    };
    expect(writeChartDraft(draft)).toBe(true);
    // pagehide/beforeunload in the closing tab also leaves a recovery copy.
    expect(writeChartRecoveryDraft(draft)).toBe(true);

    window.sessionStorage.setItem('jyotish_draft_tab_id', 'fresh-tab-after-close');
    const recovered = readChartDraft();
    expect(recovered?.record.id).toBe(draft.record.id);
    expect(recovered?.record.notes).toBe('Заметка из черновика');
    // The recovery copy was claimed into the new tab's own key and removed.
    const keys = Array.from({ length: local.length ?? 0 }, (_, i) => local.key?.(i));
    expect(keys.some((k) => k?.includes('recovery'))).toBe(false);
    expect(local.getItem(getChartDraftKey())).not.toBeNull();
    expect(readChartDraft()?.record.notes).toBe('Заметка из черновика');
  });

  it('ignores and removes an expired recovery copy instead of resurrecting old PII', () => {
    const local = memoryStorage();
    vi.stubGlobal('localStorage', local);
    const old = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();
    writeChartRecoveryDraft({
      savedAt: old,
      record: makeDraftRecord(),
      baseSignature: null,
      baseUpdatedAt: null,
    });
    window.sessionStorage.setItem('jyotish_draft_tab_id', 'fresh-tab-after-expiry');
    expect(readChartDraft()).toBeNull();
    const keys = Array.from({ length: local.length ?? 0 }, (_, i) => local.key?.(i));
    expect(keys.some((k) => k?.includes('recovery'))).toBe(false);
  });
});
