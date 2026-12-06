import Dexie, { type EntityTable } from 'dexie';
import { STORAGE_SCHEMA_VERSION, type SavedChartRecord } from '@jyotish/core';

export interface IndexedCityRow {
  id: number;
  nameRu: string;
  nameEn: string;
  aliases: string[];
  tokens: string[];
  country: string;
  regionCode?: string;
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
    this.version(2).stores({
      charts: 'id, name, updatedAt, deletedAt, *tags',
      cities: 'id, *tokens, population',
      meta: 'key',
    });
  }
}

export const db = new JyotishDatabase();

export const DEMO_CHARTS: readonly SavedChartRecord[] = [
  {
    id: 'demo-moscow-1986',
    schemaVersion: STORAGE_SCHEMA_VERSION,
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

const DEMO_CHARTS_BY_ID = new Map<string, SavedChartRecord>(
  DEMO_CHARTS.map((c) => [c.id, c]),
);

/**
 * Возвращает true только для исходной нетронутой демо-карты.
 * Если пользователь отредактировал демо-карту и сохранил под себя, она считается его картой.
 */
export function isUntouchedDemoChart(record: SavedChartRecord): boolean {
  const demo = DEMO_CHARTS_BY_ID.get(record.id);
  if (!demo) return false;
  return (
    record.name === demo.name &&
    record.localDateTime === demo.localDateTime &&
    record.locationName === demo.locationName &&
    record.notes === demo.notes &&
    record.updatedAt === demo.updatedAt
  );
}

export function createChartId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `chart-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface ImportJsonResult {
  imported: number;
  added: number;
  updated: number;
  skipped: number;
  records: SavedChartRecord[];
}

export interface ParsedChartsBackup {
  valid: SavedChartRecord[];
  skipped: number;
}

/**
 * Server-Ready абстракция хранилища карт (IndexedDB сейчас → E2EE SyncingRepository в PRO).
 */
export interface ChartRepository {
  list(): Promise<SavedChartRecord[]>;
  getById(id: string): Promise<SavedChartRecord | undefined>;
  save(record: SavedChartRecord): Promise<SavedChartRecord>;
  softDelete(id: string): Promise<void>;
  restore(record: SavedChartRecord): Promise<void>;
  exportJson(): Promise<string>;
  importJson(rawJson: string, locale?: 'ru' | 'en'): Promise<ImportJsonResult>;
}

const ISO_DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/;

function isValidSavedChartRecord(c: unknown): c is SavedChartRecord {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  const r = c as Partial<SavedChartRecord>;
  return (
    typeof r.id === 'string' && r.id.length > 0 &&
    typeof r.name === 'string' &&
    typeof r.localDateTime === 'string' && ISO_DT_RE.test(r.localDateTime) &&
    typeof r.utcOffsetMinutes === 'number' && Number.isFinite(r.utcOffsetMinutes) &&
    r.utcOffsetMinutes >= -840 && r.utcOffsetMinutes <= 840 &&
    r.coordinates !== undefined &&
    r.coordinates !== null &&
    typeof r.coordinates === 'object' &&
    typeof r.coordinates.latitude === 'number' && Number.isFinite(r.coordinates.latitude) &&
    r.coordinates.latitude >= -90 && r.coordinates.latitude <= 90 &&
    typeof r.coordinates.longitude === 'number' && Number.isFinite(r.coordinates.longitude) &&
    r.coordinates.longitude >= -180 && r.coordinates.longitude <= 180
  );
}

/**
 * Чистый парсер и валидатор JSON-бэкапа карт (тестируется без IndexedDB).
 */
export function parseChartsBackupJson(
  rawJson: string,
  locale: 'ru' | 'en' = 'ru',
): ParsedChartsBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(rawJson);
  } catch {
    throw new Error(
      locale === 'ru' ? 'Некорректный JSON-файл бэкапа' : 'Invalid JSON backup file',
    );
  }

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error(
      locale === 'ru'
        ? 'Некорректный JSON-бэкап: ожидается объект с массивом charts'
        : 'Invalid JSON backup: expected an object with a charts array',
    );
  }

  const parsed = raw as { schemaVersion?: unknown; charts?: unknown };
  if (!Array.isArray(parsed.charts)) {
    throw new Error(
      locale === 'ru'
        ? 'Некорректный JSON-бэкап: отсутствует массив charts'
        : 'Invalid JSON backup: missing charts array',
    );
  }

  const valid: SavedChartRecord[] = [];
  let skipped = 0;

  for (const item of parsed.charts) {
    if (!isValidSavedChartRecord(item)) {
      skipped += 1;
      continue;
    }
    const { deletedAt: _drop, ...clean } = item;
    const nowIso = new Date().toISOString();
    valid.push({
      ...clean,
      schemaVersion: STORAGE_SCHEMA_VERSION,
      calendar:
        clean.calendar === 'gregorian' || clean.calendar === 'julian' ? clean.calendar : 'auto',
      locationName: typeof clean.locationName === 'string' ? clean.locationName : '',
      ianaTimezone:
        typeof clean.ianaTimezone === 'string' && clean.ianaTimezone.length > 0
          ? clean.ianaTimezone
          : 'UTC',
      isManualOffset: Boolean(clean.isManualOffset),
      tags: Array.isArray(clean.tags) ? clean.tags.map(String) : [],
      notes: typeof clean.notes === 'string' ? clean.notes : '',
      presetId: typeof clean.presetId === 'string' ? clean.presetId : 'classic_ru',
      createdAt: typeof clean.createdAt === 'string' ? clean.createdAt : nowIso,
      updatedAt: typeof clean.updatedAt === 'string' ? clean.updatedAt : nowIso,
    });
  }

  if (valid.length === 0) {
    throw new Error(
      locale === 'ru'
        ? 'В JSON-файле не найдено ни одной корректной карты'
        : 'No valid charts found in the JSON file',
    );
  }

  return { valid, skipped };
}

export class IndexedDbChartRepository implements ChartRepository {
  async list(): Promise<SavedChartRecord[]> {
    const all = await db.charts.orderBy('updatedAt').reverse().toArray();
    const active = all.filter((c) => !c.deletedAt);
    if (active.length > 0) return active;

    const seededFlag = await db.meta.get('seeded_v1');
    if (!seededFlag) {
      await db.transaction('rw', [db.charts, db.meta], async () => {
        await db.charts.bulkPut([...DEMO_CHARTS]);
        await db.meta.put({ key: 'seeded_v1', value: 'true' });
      });
      return db.charts.orderBy('updatedAt').reverse().toArray();
    }
    return [];
  }

  async getById(id: string): Promise<SavedChartRecord | undefined> {
    return db.charts.get(id);
  }

  async save(record: SavedChartRecord): Promise<SavedChartRecord> {
    return db.transaction('rw', [db.charts, db.meta], async () => {
      const existing = await db.charts.get(record.id);
      const merged: SavedChartRecord = {
        ...existing,
        ...record,
        schemaVersion: STORAGE_SCHEMA_VERSION,
        createdAt: existing?.createdAt ?? record.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        tags: record.tags ?? existing?.tags ?? [],
        coordinates: {
          latitude: record.coordinates.latitude,
          longitude: record.coordinates.longitude,
          ...(record.coordinates.elevationMeters !== undefined
            ? { elevationMeters: record.coordinates.elevationMeters }
            : existing?.coordinates.elevationMeters !== undefined
              ? { elevationMeters: existing.coordinates.elevationMeters }
              : {}),
        },
        ...(record.countryCode !== undefined
          ? { countryCode: record.countryCode }
          : existing?.countryCode !== undefined
            ? { countryCode: existing.countryCode }
            : {}),
        ...(record.regionCode !== undefined
          ? { regionCode: record.regionCode }
          : existing?.regionCode !== undefined
            ? { regionCode: existing.regionCode }
            : {}),
      };
      // Clear deletedAt if saving an active record
      const { deletedAt: _drop, ...clean } = merged;
      await db.charts.put(clean);
      await db.meta.put({ key: 'seeded_v1', value: 'true' });
      return clean;
    });
  }

  async softDelete(id: string): Promise<void> {
    const existing = await db.charts.get(id);
    if (!existing) return;
    await db.charts.put({
      ...existing,
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }

  async restore(record: SavedChartRecord): Promise<void> {
    const { deletedAt: _drop, ...clean } = record;
    await db.charts.put({
      ...clean,
      updatedAt: new Date().toISOString(),
    });
  }

  async exportJson(): Promise<string> {
    const charts = await this.list();
    return JSON.stringify(
      {
        app: 'jyotish-workbench',
        schemaVersion: STORAGE_SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        charts,
      },
      null,
      2,
    );
  }

  async importJson(rawJson: string, locale: 'ru' | 'en' = 'ru'): Promise<ImportJsonResult> {
    const { valid, skipped } = parseChartsBackupJson(rawJson, locale);

    return db.transaction('rw', [db.charts, db.meta], async () => {
      let added = 0;
      let updated = 0;
      for (const rec of valid) {
        const existing = await db.charts.get(rec.id);
        if (existing && !existing.deletedAt) {
          updated += 1;
        } else {
          added += 1;
        }
      }
      await db.charts.bulkPut(valid);
      await db.meta.put({ key: 'seeded_v1', value: 'true' });
      return {
        imported: valid.length,
        added,
        updated,
        skipped,
        records: valid,
      };
    });
  }
}

export const chartRepository: ChartRepository = new IndexedDbChartRepository();
