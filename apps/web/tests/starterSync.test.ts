import { describe, expect, it } from 'vitest';
import type { SavedChartRecord } from '@jyotish/core';
import { FAMOUS_CHARTS_BY_ID, famousChartToSavedRecord } from '../src/data/famousCharts.ts';
import {
  DEMO_CHARTS,
  computeChartSeedFingerprint,
  isUntouchedDemoChart,
  parseChartsBackupJson,
  planStarterChartsSync,
  stampStarterChartRecord,
} from '../src/services/chartDb.ts';

function makeUserChart(id: string, name = 'Клиент Иван'): SavedChartRecord {
  return {
    id,
    schemaVersion: 1,
    name,
    localDateTime: '1991-08-24T09:30:00',
    calendar: 'auto',
    locationName: 'Москва, RU',
    coordinates: { latitude: 55.7522, longitude: 37.6156 },
    ianaTimezone: 'Europe/Moscow',
    utcOffsetMinutes: 180,
    isManualOffset: false,
    tags: ['клиент'],
    notes: 'Личная консультация',
    presetId: 'classic_ru',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-05T14:00:00.000Z',
  };
}

const LEGACY_V1_MOSCOW: SavedChartRecord = {
  id: 'demo-moscow-1986',
  schemaVersion: 1,
  name: 'Пример · Москва (1986)',
  localDateTime: '1986-07-14T14:25:00',
  calendar: 'auto',
  locationName: 'Москва, RU',
  countryCode: 'RU',
  regionCode: 'RU-MOW',
  coordinates: { latitude: 55.7522, longitude: 37.6156, elevationMeters: 156 },
  ianaTimezone: 'Europe/Moscow',
  utcOffsetMinutes: 240,
  isManualOffset: false,
  historicalNote: 'СССР (1981–1991): летнее время UTC+4 (проверьте по бирке).',
  tags: ['пример', 'СССР'],
  notes: "Демо-карта: пограничная Лагна Весы 00°08', стационарный ретро-Юпитер и Раху в Ганданте.",
  presetId: 'classic_ru',
  createdAt: '2026-12-03T12:00:00Z',
  updatedAt: '2026-12-03T12:00:00Z',
};

const LEGACY_V2_PUTIN: SavedChartRecord = {
  id: 'famous-putin-1952',
  schemaVersion: 1,
  name: 'Владимир Путин (09:30)',
  localDateTime: '1952-10-07T09:30:00',
  calendar: 'auto',
  locationName: 'Ленинград (СПб), RU',
  countryCode: 'RU',
  regionCode: 'RU-SPE',
  coordinates: { latitude: 59.9343, longitude: 30.3351, elevationMeters: 12 },
  ianaTimezone: 'Europe/Moscow',
  utcOffsetMinutes: 180,
  isManualOffset: false,
  tags: ['политика', 'DD-консенсус', 'ректификация'],
  notes:
    'Источник: официально не верифицировано (Rodden DD). 09:30 MSK — самый распространённый рабочий консенсус; в сидерическом Lahiri это Весы 10°01′ (не путать с западным тропическим Скорпионом!). Малавья-йога Венеры в 1-м, стеллиум Солнце+Меркурий(Варготтама)+Сатурн в 12-м (закрытые структуры), Паривартана Марс(3)↔Юпитер(7), Луна в Тельце (Криттика п.4) в 8-м. Внимание: D-9 стоит в 0.1 мин от границы Стрелец/Козерог — часть школ ректифицирует карту иначе (вплоть до Скорпиона или Девы).',
  presetId: 'classic_ru',
  createdAt: '2026-12-06T12:00:03.000Z',
  updatedAt: '2026-12-06T12:00:03.000Z',
};

const LEGACY_MUSK = famousChartToSavedRecord(FAMOUS_CHARTS_BY_ID.get('famous-musk-1971')!, 'ru', {
  createdAt: '2026-12-06T12:00:01.000Z',
  updatedAt: '2026-12-06T12:00:01.000Z',
});
const V3 = { seededV1: true, seededV2: true, seededV3: true };

describe('computeChartSeedFingerprint & isUntouchedDemoChart', () => {
  it('stamps every DEMO_CHART with a tamper-evident fingerprint', () => {
    for (const demo of DEMO_CHARTS) {
      expect(demo.seedFingerprint).toBe(computeChartSeedFingerprint(demo));
      expect(isUntouchedDemoChart(demo)).toBe(true);

      // Mutating ANY user-visible field immediately marks it as user-owned
      expect(isUntouchedDemoChart({ ...demo, name: `${demo.name} (ред.)` })).toBe(false);
      expect(isUntouchedDemoChart({ ...demo, notes: 'Мои заметки' })).toBe(false);
      expect(isUntouchedDemoChart({ ...demo, localDateTime: '1900-01-01T12:00:00' })).toBe(false);
      expect(isUntouchedDemoChart({ ...demo, tags: ['моя'] })).toBe(false);
      expect(isUntouchedDemoChart({ ...demo, id: 'custom-copy' })).toBe(false);
    }
  });

  it('recognizes pre-fingerprint v2 starter records (including the earlier Putin record) as untouched', () => {
    const { seedFingerprint: _strip, ...legacyV2Starter } = DEMO_CHARTS[0]!;
    expect(isUntouchedDemoChart(legacyV2Starter)).toBe(true);
    expect(isUntouchedDemoChart({ ...legacyV2Starter, notes: 'Edited' })).toBe(false);
    expect(isUntouchedDemoChart(LEGACY_V2_PUTIN)).toBe(true);
    expect(isUntouchedDemoChart(stampStarterChartRecord(LEGACY_V2_PUTIN))).toBe(true);
    expect(isUntouchedDemoChart({ ...LEGACY_V2_PUTIN, localDateTime: '1952-10-07T09:28:00' })).toBe(
      false,
    );
    expect(
      isUntouchedDemoChart({ ...LEGACY_V2_PUTIN, updatedAt: '2026-12-16T09:00:00.000Z' }),
    ).toBe(false);
  });
});

describe('planStarterChartsSync', () => {
  it('seeds all starters on a completely fresh database', () => {
    const plan = planStarterChartsSync([], DEMO_CHARTS, {
      seededV1: false,
      seededV2: false,
      seededV3: false,
    });
    expect(plan.toPut).toEqual(DEMO_CHARTS);
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.markSeededV1).toBe(true);
    expect(plan.markSeededV4).toBe(true);
    expect(plan.markSeededV2).toBe(true);
    expect(plan.markSeededV3).toBe(true);
  });

  it('never resurrects starter charts if the user intentionally deleted all charts', () => {
    const deletedStarter: SavedChartRecord = {
      ...DEMO_CHARTS[0]!,
      deletedAt: '2026-12-06T15:00:00.000Z',
    };
    const plan = planStarterChartsSync([deletedStarter], DEMO_CHARTS, {
      seededV1: true,
      seededV2: true,
      seededV3: true,
    });
    expect(plan.toPut).toEqual([]);
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.markSeededV3).toBe(false);
  });

  it('upgrades untouched legacy v1 demos when user has zero own charts', () => {
    const plan = planStarterChartsSync([LEGACY_V1_MOSCOW], DEMO_CHARTS, {
      seededV1: true,
      seededV2: false,
      seededV3: false,
    });
    expect(plan.toDeleteIds).toEqual(['demo-moscow-1986']);
    expect(plan.toPut).toEqual(DEMO_CHARTS);
    expect(plan.markSeededV2).toBe(true);
    expect(plan.markSeededV3).toBe(true);
  });

  it('preserves user charts and legacy v1 demos untouched if user already has own charts', () => {
    const own = makeUserChart('user-1');
    const plan = planStarterChartsSync([own, LEGACY_V1_MOSCOW], DEMO_CHARTS, {
      seededV1: true,
      seededV2: false,
      seededV3: false,
    });
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.toPut).toEqual([]);
    expect(plan.markSeededV2).toBe(true);
    expect(plan.markSeededV3).toBe(true);
  });

  it('upgrades v2 directly, with or without fingerprints, without duplicating Putin', () => {
    for (const stamped of [false, true]) {
      const legacy = [LEGACY_V2_PUTIN, DEMO_CHARTS[2]!, LEGACY_MUSK];
      const plan = planStarterChartsSync(
        stamped ? legacy.map(stampStarterChartRecord) : legacy,
        DEMO_CHARTS,
        { seededV1: true, seededV2: true },
      );
      expect(plan.toDeleteIds).toEqual([LEGACY_MUSK.id]);
      expect(plan.toPut).toEqual(DEMO_CHARTS.slice(0, 2));
      expect(plan.markSeededV3).toBe(true);
      expect(plan.markSeededV4).toBe(true);
    }
  });

  it('only replaces the original v3 Musk and leaves timestamps on Einstein and Trump intact', () => {
    const [einstein, putin, trump] = DEMO_CHARTS;
    const before = [einstein!, trump!, stampStarterChartRecord(LEGACY_MUSK), makeUserChart('mine')];
    const plan = planStarterChartsSync(before, DEMO_CHARTS, V3);
    expect(plan.toDeleteIds).toEqual([LEGACY_MUSK.id]);
    expect(plan.toPut).toEqual([putin]);
    expect(plan.markSeededV4).toBe(true);
    const later = planStarterChartsSync([...DEMO_CHARTS, LEGACY_MUSK], DEMO_CHARTS, {
      ...V3,
      seededV4: true,
    });
    expect(later.toDeleteIds).toEqual([]);
    expect(later.toPut).toEqual([]);
    expect(later.markSeededV4).toBe(false);
  });

  it('preserves user copies, soft deletions, bookmarks and draft bases during migration', () => {
    const timestamp = '2026-12-12T10:00:00.000Z';
    for (const original of [LEGACY_MUSK, LEGACY_V2_PUTIN]) {
      const stamped = stampStarterChartRecord(original);
      for (const edited of [
        { ...stamped, notes: 'Моя ректификация' },
        { ...stamped, folder: 'Мои примеры' },
        { ...stamped, deletedAt: timestamp },
        { ...original, updatedAt: timestamp },
      ]) {
        const plan = planStarterChartsSync([edited], DEMO_CHARTS, {
          seededV1: true,
          seededV2: true,
        });
        expect(plan.toDeleteIds).toEqual([]);
        expect(plan.toPut).toEqual([]);
      }
      const protectedPlan = planStarterChartsSync([stamped], DEMO_CHARTS, V3, [original.id]);
      expect(protectedPlan.toDeleteIds).toEqual([]);
      expect(protectedPlan.toPut).toEqual([]);
    }
  });

  it('never overwrites existing copies or resurrects deleted starters, even with missing flags', () => {
    for (const starter of DEMO_CHARTS.slice(0, 2)) {
      const removed = { ...starter, deletedAt: '2026-12-12T10:00:00.000Z' };
      const source = starter.id === LEGACY_V2_PUTIN.id ? LEGACY_MUSK : LEGACY_V2_PUTIN;
      const noFlags = { seededV1: false, seededV2: false };
      for (const existing of [removed, { ...starter, notes: 'Личная заметка' }]) {
        const plan = planStarterChartsSync([source, existing], DEMO_CHARTS, noFlags);
        expect(plan.toDeleteIds).not.toContain(starter.id);
        expect(plan.toPut.map((c) => c.id)).not.toContain(starter.id);
      }
      expect(planStarterChartsSync([removed], DEMO_CHARTS, noFlags).toPut).toEqual([]);
      expect(
        planStarterChartsSync([removed, LEGACY_V1_MOSCOW], DEMO_CHARTS, noFlags).toPut,
      ).not.toContainEqual(starter);
    }
  });

  it('refreshes ONLY untouched starter charts when library content updates in a future release, leaving user charts & edited starters untouched', () => {
    // Simulate a future release where Einstein & Trump notes/metadata were refined
    const nextStarters = DEMO_CHARTS.map((demo) =>
      demo.id === 'famous-einstein-1879'
        ? stampStarterChartRecord({
            ...demo,
            notes: `${demo.notes} [Обновлено]`,
            updatedAt: '2027-01-10T12:00:03.000Z',
          })
        : demo.id === 'famous-trump-1946'
          ? stampStarterChartRecord({
              ...demo,
              notes: `${demo.notes} [Уточнён источник]`,
              updatedAt: '2027-01-10T12:00:02.000Z',
            })
          : demo,
    );

    const ownClient = makeUserChart('client-42', 'Мария');

    // User RECTIFIED Einstein's starter chart & saved it (no seedFingerprint, custom time & notes)
    const { seedFingerprint: _drop, ...einsteinBase } = DEMO_CHARTS[0]!;
    const userEditedEinstein: SavedChartRecord = {
      ...einsteinBase,
      localDateTime: '1879-03-14T11:28:00',
      notes: 'Моя уточнённая версия времени',
      updatedAt: '2026-12-08T10:00:00.000Z',
    };

    // User NEVER touched Trump starter chart
    const untouchedTrump = DEMO_CHARTS[2]!;

    // User DELETED Putin starter chart
    const deletedPutin: SavedChartRecord = {
      ...DEMO_CHARTS[1]!,
      deletedAt: '2026-12-07T09:00:00.000Z',
    };

    const plan = planStarterChartsSync(
      [ownClient, userEditedEinstein, untouchedTrump, deletedPutin],
      nextStarters,
      { ...V3, seededV4: true },
    );

    // ONLY untouchedTrump should be refreshed!
    // ownClient, userEditedEinstein, and deletedPutin MUST NOT be touched or resurrected!
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.toPut.map((c) => c.id)).toEqual(['famous-trump-1946']);
    expect(plan.toPut[0]!.notes).toContain('[Уточнён источник]');
    expect(isUntouchedDemoChart(plan.toPut[0]!)).toBe(true);
  });

  it('stamps seedFingerprint onto pre-fingerprint untouched v2 starters from cfdd53b', () => {
    const { seedFingerprint: _strip, ...preFpEinstein } = DEMO_CHARTS[0]!;
    const own = makeUserChart('client-1');

    const plan = planStarterChartsSync([own, preFpEinstein], DEMO_CHARTS, {
      seededV1: true,
      seededV2: true,
    });

    expect(plan.toPut.map((c) => c.id)).toEqual(['famous-einstein-1879']);
    expect(plan.toPut[0]!.seedFingerprint).toBe(DEMO_CHARTS[0]!.seedFingerprint);
  });

  it('preserves valid seedFingerprint on backup JSON round-trip and strips stale fingerprint if edited', () => {
    const untouched = DEMO_CHARTS[0]!;
    const editedWithStaleFp: SavedChartRecord = {
      ...DEMO_CHARTS[2]!,
      name: 'Трамп (мои заметки)',
    };
    const raw = JSON.stringify({
      app: 'jyotish-workbench',
      schemaVersion: 1,
      charts: [untouched, editedWithStaleFp],
    });
    const parsed = parseChartsBackupJson(raw);
    expect(parsed.valid).toHaveLength(2);
    expect(isUntouchedDemoChart(parsed.valid[0]!)).toBe(true);
    expect(parsed.valid[0]!.seedFingerprint).toBe(untouched.seedFingerprint);
    expect(isUntouchedDemoChart(parsed.valid[1]!)).toBe(false);
    expect(parsed.valid[1]!.seedFingerprint).toBeUndefined();
  });
});
