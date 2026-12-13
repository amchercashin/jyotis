import { describe, expect, it } from 'vitest';
import {
  DEMO_CHARTS,
  isUntouchedDemoChart,
  parseChartsBackupJson,
  planBackupMerge,
} from '../src/services/chartDb.ts';

const { seedFingerprint: _stamp, ...template } = DEMO_CHARTS[0]!;
const local = { ...template, notes: 'Мои заметки', updatedAt: '2026-12-12T00:00:00Z' };
const incoming = { ...template, notes: 'Старая версия', tags: ['из другой вкладки'] };
function parsed(...charts: unknown[]) {
  return parseChartsBackupJson(JSON.stringify({ charts }));
}

describe('Restoring charts into an independent installation', () => {
  it('never replaces a consultation with an unchanged sample', () => {
    const plan = planBackupMerge([local], parsed(DEMO_CHARTS[0]));
    expect(plan).toMatchObject({ imported: 0, updated: 0, skipped: 1, records: [] });
    expect(isUntouchedDemoChart({ ...template, tags: ['edited'] })).toBe(false);
    expect(isUntouchedDemoChart({ ...template, utcOffsetMinutes: 0 })).toBe(false);
    expect(isUntouchedDemoChart({ ...template, calendar: 'julian' })).toBe(false);
  });

  it('replaces only an untouched sample when restoring an edited chart', () => {
    const plan = planBackupMerge(DEMO_CHARTS, parsed(local));
    expect(plan).toMatchObject({ imported: 1, updated: 1, copies: 0 });
    expect(plan.records[0]).toEqual(local);
  });

  it('keeps both versions and does not make a third copy on the next restore', () => {
    const backup = parsed(incoming, incoming, null);
    const plan = planBackupMerge([local], backup);
    expect(plan).toMatchObject({ added: 1, updated: 0, copies: 1, skipped: 2 });
    const copy = plan.records[0]!;
    expect(copy.id).not.toBe(local.id);
    expect(copy.notes).toBe(incoming.notes);
    expect(copy.tags).toEqual(incoming.tags);
    expect(copy.seedFingerprint).toBeUndefined();
    const again = planBackupMerge([local, copy], backup);
    expect(again).toMatchObject({ imported: 0, skipped: 3 });
    const collision = planBackupMerge([local, { ...copy, notes: 'changed again' }], backup);
    expect(collision.copies).toBe(1);
    expect(collision.records[0]!.id).not.toBe(copy.id);
  });

  it('protects a draft over a pristine sample and two different charts with one ID in one file', () => {
    const protectedPlan = planBackupMerge(DEMO_CHARTS, parsed(local), local.id);
    expect(protectedPlan).toMatchObject({ added: 1, copies: 1, updated: 0 });
    const empty = planBackupMerge([], parsed(local, incoming, local));
    expect(empty).toMatchObject({ added: 2, copies: 1, skipped: 1 });
    expect(empty.records.map((c) => c.notes)).toEqual([local.notes, incoming.notes]);
    const restored = planBackupMerge([{ ...local, deletedAt: '2026-12-13' }], parsed(local));
    expect(restored.records[0]?.id).toBe(local.id);
    expect(restored.records[0]?.deletedAt).toBeUndefined();
  });
});
