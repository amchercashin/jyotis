import { describe, expect, it } from 'vitest';
import type { SavedChartRecord } from '@jyotish/core';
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

describe('computeChartSeedFingerprint & isUntouchedDemoChart', () => {
  it('stamps every DEMO_CHART with a tamper-evident fingerprint', () => {
    for (const demo of DEMO_CHARTS) {
      expect(demo.seedFingerprint).toBe(computeChartSeedFingerprint(demo));
      expect(isUntouchedDemoChart(demo)).toBe(true);

      // Mutating ANY user-visible field immediately marks it as user-owned
      expect(isUntouchedDemoChart({ ...demo, name: `${demo.name} (ред.)` })).toBe(false);
      expect(isUntouchedDemoChart({ ...demo, notes: 'Мои заметки' })).toBe(false);
      expect(isUntouchedDemoChart({ ...demo, localDateTime: '1952-10-07T09:28:00' })).toBe(false);
      expect(isUntouchedDemoChart({ ...demo, tags: ['моя'] })).toBe(false);
      expect(isUntouchedDemoChart({ ...demo, id: 'custom-copy' })).toBe(false);
    }
  });

  it('recognizes pre-fingerprint v2 starter records from earlier deployments as untouched', () => {
    const { seedFingerprint: _strip, ...legacyV2Starter } = DEMO_CHARTS[0]!;
    expect(isUntouchedDemoChart(legacyV2Starter)).toBe(true);
    expect(isUntouchedDemoChart({ ...legacyV2Starter, notes: 'Edited' })).toBe(false);
  });
});

describe('planStarterChartsSync', () => {
  it('seeds all starters on a completely fresh database', () => {
    const plan = planStarterChartsSync([], DEMO_CHARTS, { seededV1: false, seededV2: false });
    expect(plan.toPut).toEqual(DEMO_CHARTS);
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.markSeededV1).toBe(true);
    expect(plan.markSeededV2).toBe(true);
  });

  it('never resurrects starter charts if the user intentionally deleted all charts', () => {
    const deletedStarter: SavedChartRecord = {
      ...DEMO_CHARTS[0]!,
      deletedAt: '2026-12-06T15:00:00.000Z',
    };
    const plan = planStarterChartsSync([deletedStarter], DEMO_CHARTS, {
      seededV1: true,
      seededV2: true,
    });
    expect(plan.toPut).toEqual([]);
    expect(plan.toDeleteIds).toEqual([]);
  });

  it('upgrades untouched legacy v1 demos when user has zero own charts', () => {
    const plan = planStarterChartsSync([LEGACY_V1_MOSCOW], DEMO_CHARTS, {
      seededV1: true,
      seededV2: false,
    });
    expect(plan.toDeleteIds).toEqual(['demo-moscow-1986']);
    expect(plan.toPut).toEqual(DEMO_CHARTS);
    expect(plan.markSeededV2).toBe(true);
  });

  it('preserves user charts and legacy v1 demos untouched if user already has own charts', () => {
    const own = makeUserChart('user-1');
    const plan = planStarterChartsSync([own, LEGACY_V1_MOSCOW], DEMO_CHARTS, {
      seededV1: true,
      seededV2: false,
    });
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.toPut).toEqual([]);
    expect(plan.markSeededV2).toBe(true);
  });

  it('refreshes ONLY untouched starter charts when library content updates in a future release, leaving user charts & edited starters untouched', () => {
    // Simulate a future v3 release where Putin & Trump notes/metadata were refined
    const v3Starters = DEMO_CHARTS.map((demo) =>
      demo.id === 'famous-putin-1952'
        ? stampStarterChartRecord({
            ...demo,
            notes: `${demo.notes} [Обновлено в v3]`,
            updatedAt: '2027-01-10T12:00:03.000Z',
          })
        : demo.id === 'famous-trump-1946'
          ? stampStarterChartRecord({
              ...demo,
              notes: `${demo.notes} [Уточнён источник v3]`,
              updatedAt: '2027-01-10T12:00:02.000Z',
            })
          : demo,
    );

    const ownClient = makeUserChart('client-42', 'Мария');

    // User RECTIFIED Putin's starter chart & saved it (no seedFingerprint, custom time & notes)
    const { seedFingerprint: _drop, ...putinBase } = DEMO_CHARTS[0]!;
    const userEditedPutin: SavedChartRecord = {
      ...putinBase,
      localDateTime: '1952-10-07T09:28:00',
      notes: 'Моя ректификация под Скорпион D-9',
      updatedAt: '2026-12-08T10:00:00.000Z',
    };

    // User NEVER touched Trump starter chart
    const untouchedTrump = DEMO_CHARTS[1]!;

    // User DELETED Musk starter chart
    const deletedMusk: SavedChartRecord = {
      ...DEMO_CHARTS[2]!,
      deletedAt: '2026-12-07T09:00:00.000Z',
    };

    const plan = planStarterChartsSync(
      [ownClient, userEditedPutin, untouchedTrump, deletedMusk],
      v3Starters,
      { seededV1: true, seededV2: true },
    );

    // ONLY untouchedTrump should be refreshed!
    // ownClient, userEditedPutin, and deletedMusk MUST NOT be touched or resurrected!
    expect(plan.toDeleteIds).toEqual([]);
    expect(plan.toPut.map((c) => c.id)).toEqual(['famous-trump-1946']);
    expect(plan.toPut[0]!.notes).toContain('[Уточнён источник v3]');
    expect(isUntouchedDemoChart(plan.toPut[0]!)).toBe(true);
  });

  it('stamps seedFingerprint onto pre-fingerprint untouched v2 starters from cfdd53b', () => {
    const { seedFingerprint: _strip, ...preFpPutin } = DEMO_CHARTS[0]!;
    const own = makeUserChart('client-1');

    const plan = planStarterChartsSync([own, preFpPutin], DEMO_CHARTS, {
      seededV1: true,
      seededV2: true,
    });

    expect(plan.toPut.map((c) => c.id)).toEqual(['famous-putin-1952']);
    expect(plan.toPut[0]!.seedFingerprint).toBe(DEMO_CHARTS[0]!.seedFingerprint);
  });

  it('preserves valid seedFingerprint on backup JSON round-trip and strips stale fingerprint if edited', () => {
    const untouched = DEMO_CHARTS[0]!;
    const editedWithStaleFp: SavedChartRecord = {
      ...DEMO_CHARTS[1]!,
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
