import 'fake-indexeddb/auto';
import type { SavedChartRecord } from '@jyotish/core';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { FAMOUS_CHARTS_BY_ID, famousChartToSavedRecord } from '../src/data/famousCharts.ts';
import {
  ChartSaveConflictError,
  chartRepository,
  DEMO_CHARTS,
  stampStarterChartRecord,
} from '../src/services/chartDb.ts';
import { db } from '../src/services/dbSchema.ts';

const { seedFingerprint: _seed, ...demoBase } = DEMO_CHARTS[0]!;
const BASE_RECORD: SavedChartRecord = {
  ...demoBase,
  id: 'repo-test-chart',
  name: 'Тестовая карта',
  notes: 'Исходная заметка',
  folder: 'Клиенты',
  updatedAt: '2026-12-14T12:00:00.000Z',
};

beforeEach(async () => {
  await db.open();
  await db.transaction('rw', [db.charts, db.meta], async () => {
    await db.charts.clear();
    await db.meta.clear();
    // Suppress starter seeding; each test starts from an explicit saved chart.
    await db.meta.put({ key: 'seeded_v1', value: 'true' });
    await db.meta.put({ key: 'seeded_v2', value: 'true' });
    await db.meta.put({ key: 'seeded_v3', value: 'true' });
  });
});

afterAll(async () => {
  db.close();
  await db.delete();
});

describe('starter upgrade in IndexedDB', () => {
  const timestamp = '2026-12-06T12:00:01.000Z';
  const original = stampStarterChartRecord(
    famousChartToSavedRecord(FAMOUS_CHARTS_BY_ID.get('famous-musk-1971')!, 'ru', {
      createdAt: timestamp,
      updatedAt: timestamp,
    }),
  );

  it('updates v3 once, keeps personal charts first and lets users add Musk back', async () => {
    await db.charts.bulkPut([DEMO_CHARTS[0]!, DEMO_CHARTS[2]!, original, BASE_RECORD]);
    const expected = [BASE_RECORD, ...DEMO_CHARTS];
    const lists = await Promise.all([chartRepository.list(), chartRepository.list()]);
    expect(lists).toEqual([expected, expected]);
    expect(await db.meta.get('seeded_v4')).toEqual({ key: 'seeded_v4', value: 'true' });
    const restored = await chartRepository.save(original, { expectedUpdatedAt: null });
    expect(await chartRepository.list()).toContainEqual(restored);
  });

  it('keeps the original base of a draft or bookmark even after another refresh', async () => {
    await db.charts.put(original);
    expect(await chartRepository.list([original.id])).toEqual([original]);
    expect(await chartRepository.list()).toEqual([original]);
    const saved = await chartRepository.save(
      { ...original, notes: 'Правки из черновика' },
      { expectedUpdatedAt: original.updatedAt },
    );
    expect(await chartRepository.list()).toEqual([saved]);
  });
});

describe('chart repository optimistic concurrency', () => {
  it('saves a new chart, guards updates by updatedAt and reports the existing record on conflict', async () => {
    const saved = await chartRepository.save(BASE_RECORD, { expectedUpdatedAt: null });
    expect(saved.updatedAt).not.toBe(BASE_RECORD.updatedAt);

    const second = await chartRepository.save(
      { ...saved, notes: 'Правка из первой вкладки' },
      { expectedUpdatedAt: saved.updatedAt },
    );
    expect(second.updatedAt).not.toBe(saved.updatedAt);
    expect(second.notes).toBe('Правка из первой вкладки');

    let error: unknown;
    try {
      await chartRepository.save(
        { ...saved, notes: 'Устаревшая правка из второй вкладки' },
        { expectedUpdatedAt: saved.updatedAt },
      );
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(ChartSaveConflictError);
    expect((error as ChartSaveConflictError).existing?.notes).toBe('Правка из первой вкладки');
    const stored = await db.charts.get(BASE_RECORD.id);
    expect(stored?.notes).toBe('Правка из первой вкладки');

    // A create-only write must not silently overwrite or resurrect an existing row.
    await expect(
      chartRepository.save(
        { ...BASE_RECORD, notes: 'Новая запись с тем же id' },
        { expectedUpdatedAt: null },
      ),
    ).rejects.toBeInstanceOf(ChartSaveConflictError);
  });

  it('detects a chart deleted in another tab and refuses to resurrect it via a stale save', async () => {
    const saved = await chartRepository.save(BASE_RECORD, { expectedUpdatedAt: null });
    await chartRepository.softDelete(saved.id, { expectedUpdatedAt: saved.updatedAt });
    expect(await chartRepository.list()).toHaveLength(0);

    let error: unknown;
    try {
      await chartRepository.save(
        { ...saved, notes: 'После удаления' },
        { expectedUpdatedAt: saved.updatedAt },
      );
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(ChartSaveConflictError);
    expect((error as ChartSaveConflictError).existing?.deletedAt).toBeTruthy();
    expect(await chartRepository.list()).toHaveLength(0);
  });

  it('does not delete a chart updated in another tab unless the expected updatedAt matches', async () => {
    const saved = await chartRepository.save(BASE_RECORD, { expectedUpdatedAt: null });
    await new Promise((resolve) => setTimeout(resolve, 2));
    const updated = await chartRepository.save(
      { ...saved, notes: 'Свежее изменение' },
      { expectedUpdatedAt: saved.updatedAt },
    );
    await expect(
      chartRepository.softDelete(saved.id, { expectedUpdatedAt: saved.updatedAt }),
    ).rejects.toBeInstanceOf(ChartSaveConflictError);
    expect((await db.charts.get(saved.id))?.deletedAt).toBeUndefined();

    await chartRepository.softDelete(saved.id, { expectedUpdatedAt: updated.updatedAt });
    expect(await chartRepository.list()).toHaveLength(0);
  });
});

describe('folder is part of chart identity in backup merge', () => {
  it('restores a backup that differs only by folder instead of treating it as a duplicate', async () => {
    const local = await chartRepository.save(BASE_RECORD, { expectedUpdatedAt: null });
    const incoming = { ...local, folder: 'Семья' };
    const result = await chartRepository.importJson(
      JSON.stringify({ app: 'jyotish-workbench', schemaVersion: 1, charts: [incoming] }),
    );
    expect(result.skipped).toBe(0);
    expect(result.copies).toBe(1);
    expect(result.imported).toBe(1);

    const list = await chartRepository.list();
    expect(list).toHaveLength(2);
    expect(list.find((c) => c.id === local.id)?.folder).toBe('Клиенты');
    expect(list.find((c) => c.id.startsWith('backup-'))?.folder).toBe('Семья');
  });

  it('still skips a truly identical backup record', async () => {
    const local = await chartRepository.save(BASE_RECORD, { expectedUpdatedAt: null });
    const result = await chartRepository.importJson(
      JSON.stringify({ app: 'jyotish-workbench', schemaVersion: 1, charts: [local] }),
    );
    expect(result.imported).toBe(0);
    expect(result.skipped).toBe(1);
    expect(await chartRepository.list()).toHaveLength(1);
  });
});
