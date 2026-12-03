import Dexie, { type EntityTable } from 'dexie';
import { STORAGE_SCHEMA_VERSION, type SavedChartRecord } from '@jyotish/core';

export interface IndexedCityRow {
  id: number;
  nameRu: string;
  nameEn: string;
  nameRuLower: string;
  nameEnLower: string;
  country: string;
  latitude: number;
  longitude: number;
  ianaTimezone: string;
  population: number;
}

export interface MetaRow {
  key: string;
  value: string;
}

class JyotishDatabase extends Dexie {
  charts!: EntityTable<SavedChartRecord, 'id'>;
  cities!: EntityTable<IndexedCityRow, 'id'>;
  meta!: EntityTable<MetaRow, 'key'>;

  constructor() {
    super('jyotish-workbench-db');
    this.version(1).stores({
      charts: 'id, name, updatedAt, *tags',
      cities: 'id, nameRuLower, nameEnLower, population',
      meta: 'key',
    });
  }
}

export const db = new JyotishDatabase();

const DEMO_CHARTS: readonly SavedChartRecord[] = [
  {
    id: 'demo-moscow-1986',
    schemaVersion: STORAGE_SCHEMA_VERSION,
    name: 'Пример · Москва (1986)',
    localDateTime: '1986-07-14T14:25:00',
    calendar: 'auto',
    locationName: 'Москва, RU',
    countryCode: 'RU',
    coordinates: { latitude: 55.7522, longitude: 37.6156, elevationMeters: 156 },
    ianaTimezone: 'Europe/Moscow',
    utcOffsetMinutes: 240,
    isManualOffset: false,
    historicalNote: 'СССР (1981–1991): летнее время UTC+4 (проверьте по бирке).',
    tags: ['пример', 'СССР'],
    notes: 'Демо-карта: пограничная Лагна Весы 00°08\', стационарный ретро-Юпитер и Раху в Ганданте.',
    presetId: 'classic_ru',
    createdAt: '2026-12-03T12:00:00Z',
    updatedAt: '2026-12-03T12:00:00Z',
  },
  {
    id: 'demo-stellium-1962',
    schemaVersion: STORAGE_SCHEMA_VERSION,
    name: 'Тест стеллиума · Козерог (1962)',
    localDateTime: '1962-02-05T06:15:00',
    calendar: 'auto',
    locationName: 'Нью-Дели, IN',
    countryCode: 'IN',
    coordinates: { latitude: 28.6139, longitude: 77.209, elevationMeters: 216 },
    ianaTimezone: 'Asia/Kolkata',
    utcOffsetMinutes: 330,
    isManualOffset: false,
    tags: ['пример', 'стеллиум'],
    notes: 'Знаменитый парад 8 грах (Солнце, Луна, Марс, Меркурий, Юпитер, Венера, Сатурн, Кету) в Козероге — тест читаемости SVG-карты при максимальном стеллиуме.',
    presetId: 'classic_ru',
    createdAt: '2026-12-03T12:00:00Z',
    updatedAt: '2026-12-03T12:00:00Z',
  },
];

export async function ensureSeedCharts(): Promise<SavedChartRecord[]> {
  const existing = await db.charts.orderBy('updatedAt').reverse().toArray();
  if (existing.length > 0) return existing;

  const seededFlag = await db.meta.get('seeded_v1');
  if (!seededFlag) {
    await db.charts.bulkPut([...DEMO_CHARTS]);
    await db.meta.put({ key: 'seeded_v1', value: 'true' });
    return db.charts.orderBy('updatedAt').reverse().toArray();
  }
  return [];
}

export async function saveChartRecord(record: SavedChartRecord): Promise<void> {
  await db.charts.put({
    ...record,
    schemaVersion: STORAGE_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteChartRecord(id: string): Promise<void> {
  await db.charts.delete(id);
}

export async function exportAllChartsJson(): Promise<string> {
  const charts = await db.charts.toArray();
  return JSON.stringify(
    {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      charts,
    },
    null,
    2,
  );
}

export async function importChartsJson(rawJson: string): Promise<number> {
  const parsed = JSON.parse(rawJson) as {
    schemaVersion?: number;
    charts?: SavedChartRecord[];
  };
  if (!Array.isArray(parsed.charts)) {
    throw new Error('Некорректный JSON-бэкап: отсутствует массив charts');
  }
  const valid = parsed.charts.filter(
    (c) => c && typeof c.id === 'string' && typeof c.localDateTime === 'string',
  );
  await db.charts.bulkPut(valid);
  return valid.length;
}
