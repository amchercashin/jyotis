import {
  isValidIsoLocalDateTime,
  parseCustomConfig,
  type SavedChartRecord,
  STORAGE_SCHEMA_VERSION,
} from '@jyotish/core';
import { buildStarterDemoCharts } from '../data/starterCharts.ts';
import { channelKey } from './channel.ts';
import { db, type IndexedCityRow, type MetaRow } from './dbSchema.ts';

export { db, type IndexedCityRow, type MetaRow };

/**
 * Детерминированный отпечаток содержимого пользовательских полей карты.
 * Используется для штамповки автоматически подложенных стартовых демо-карт:
 * если пользователь изменил хотя бы один символ (имя, дату, заметку, тег, координаты),
 * отпечаток перестаёт совпадать и карта считается пользовательской — обновления
 * библиотеки её никогда не перезапишут.
 */
function chartContentKey(record: SavedChartRecord): string {
  const fields: unknown[] = [
    record.id,
    record.name,
    record.localDateTime,
    record.calendar,
    record.locationName,
    record.countryCode ?? '',
    record.regionCode ?? '',
    record.coordinates.latitude,
    record.coordinates.longitude,
    record.coordinates.elevationMeters ?? null,
    record.ianaTimezone,
    record.utcOffsetMinutes,
    record.isManualOffset,
    record.historicalNote ?? '',
    record.tags,
    record.notes,
    record.presetId,
    ...(record.calcConfig ? [parseCustomConfig(record.calcConfig)] : []),
  ];
  // Folder is user data too (v2.2): a backup that only moves a chart between
  // folders must still be restored. Appending conditionally keeps legacy
  // fingerprints (where folder was absent) stable for untouched starter charts.
  const folder = record.folder?.trim();
  if (folder) fields.push(folder);
  return JSON.stringify(fields);
}

export function computeChartSeedFingerprint(record: SavedChartRecord): string {
  const payload = chartContentKey(record);
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i & 0xff) << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `seed-${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export function stampStarterChartRecord(record: SavedChartRecord): SavedChartRecord {
  return {
    ...record,
    seedFingerprint: computeChartSeedFingerprint(record),
  };
}

export const DEMO_CHARTS: readonly SavedChartRecord[] =
  buildStarterDemoCharts('ru').map(stampStarterChartRecord);

/**
 * Прежние (v1) технические демо-карты — храним для аккуратного распознавания
 * нетронутых демо-записей у существующих пользователей (без ложных напоминаний о бэкапе
 * и с безопасной заменой, если пользователь ещё не добавлял и не правил карты).
 */
const LEGACY_V1_DEMO_CHARTS: readonly SavedChartRecord[] = [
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
    notes:
      "Демо-карта: пограничная Лагна Весы 00°08', стационарный ретро-Юпитер и Раху в Ганданте.",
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
    notes:
      'Знаменитый парад 8 грах (Солнце, Луна, Марс, Меркурий, Юпитер, Венера, Сатурн, Кету) в Козероге — тест читаемости SVG-карты при максимальном стеллиуме.',
    presetId: 'classic_ru',
    createdAt: '2026-12-03T12:00:00Z',
    updatedAt: '2026-12-03T12:00:00Z',
  },
];

const DEMO_CHARTS_BY_ID = new Map<string, SavedChartRecord>(DEMO_CHARTS.map((c) => [c.id, c]));

const LEGACY_V1_DEMO_BY_ID = new Map<string, SavedChartRecord>(
  LEGACY_V1_DEMO_CHARTS.map((c) => [c.id, c]),
);

/**
 * Прежняя стартовая карта v2 (до замены заглавной карты на Эйнштейна AA в v3).
 * Хранится отдельно от ленивого чанка famousCharts.ts, чтобы:
 * 1) корректно распознавать нетронутые записи из ранних v2-баз без seedFingerprint
 *    (без ложных напоминаний о бэкапе);
 * 2) безопасно заменить только нетронутую стартовую запись Путина на Эйнштейна
 *    у существующих пользователей при обновлении v2 → v3.
 */
const LEGACY_V2_RETIRED_STARTERS: readonly SavedChartRecord[] = [
  {
    id: 'famous-putin-1952',
    schemaVersion: STORAGE_SCHEMA_VERSION,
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
  },
];

const LEGACY_V2_RETIRED_BY_ID = new Map<string, SavedChartRecord>(
  LEGACY_V2_RETIRED_STARTERS.map((c) => [c.id, c]),
);

const V2_TO_V3_STARTER_REPLACEMENTS: ReadonlyMap<string, string> = new Map([
  ['famous-putin-1952', 'famous-einstein-1879'],
]);

function matchesTemplateRecord(record: SavedChartRecord, template: SavedChartRecord): boolean {
  return (
    record.updatedAt === template.updatedAt && chartContentKey(record) === chartContentKey(template)
  );
}

export function isUntouchedLegacyV1DemoChart(record: SavedChartRecord): boolean {
  const legacy = LEGACY_V1_DEMO_BY_ID.get(record.id);
  if (!legacy) return false;
  // Some v1 exports omitted the generated offset note. User notes, tags
  // and all calculation inputs must still match the original template.
  return matchesTemplateRecord(
    record.historicalNote === undefined && legacy.historicalNote
      ? { ...record, historicalNote: legacy.historicalNote }
      : record,
    legacy,
  );
}

/**
 * Возвращает true только для исходной нетронутой стартовой демо-карты (любой версии).
 * - Если у записи есть seedFingerprint: сверяем его с фактическим содержимым записи.
 *   Любая правка пользователя меняет отпечаток -> false.
 * - Для прежних записей без seedFingerprint (v1 и ранняя v2) сверяем поля шаблона.
 */
export function isUntouchedDemoChart(record: SavedChartRecord): boolean {
  if (typeof record.seedFingerprint === 'string' && record.seedFingerprint.length > 0) {
    return record.seedFingerprint === computeChartSeedFingerprint(record);
  }
  const demo = DEMO_CHARTS_BY_ID.get(record.id);
  if (demo && matchesTemplateRecord(record, demo)) return true;
  const retiredV2 = LEGACY_V2_RETIRED_BY_ID.get(record.id);
  if (retiredV2 && matchesTemplateRecord(record, retiredV2)) return true;
  return isUntouchedLegacyV1DemoChart(record);
}

export interface StarterSyncPlan {
  readonly toPut: SavedChartRecord[];
  readonly toDeleteIds: string[];
  readonly markSeededV1: boolean;
  readonly markSeededV2: boolean;
  readonly markSeededV3: boolean;
}

/**
 * Чистый планировщик безопасной синхронизации стартовых карт при обновлении приложения.
 * Гарантирует:
 * 1. Пользовательские карты и отредактированные копии стартовых карт НИКОГДА не перезаписываются.
 * 2. Удалённые пользователем стартовые карты (soft-deleted) НИКОГДА не воскрешаются.
 * 3. Нетронутые стартовые карты в IndexedDB мягко обновляются при обновлении данных библиотеки.
 * 4. При переходе v2 → v3 нетронутая стартовая запись Путина заменяется на Эйнштейна AA,
 *    не затрагивая отредактированные или удалённые пользователем записи.
 */
export function planStarterChartsSync(
  allRecords: readonly SavedChartRecord[],
  starterCharts: readonly SavedChartRecord[],
  meta: { seededV1: boolean; seededV2: boolean; seededV3?: boolean },
): StarterSyncPlan {
  const seededV3 = Boolean(meta.seededV3);
  const active = allRecords.filter((c) => !c.deletedAt);

  if (active.length === 0) {
    if (!meta.seededV1 && !meta.seededV2 && !seededV3) {
      return {
        toPut: [...starterCharts],
        toDeleteIds: [],
        markSeededV1: true,
        markSeededV2: true,
        markSeededV3: true,
      };
    }
    return {
      toPut: [],
      toDeleteIds: [],
      markSeededV1: false,
      markSeededV2: !meta.seededV2,
      markSeededV3: !seededV3,
    };
  }

  // Безопасная замена v1 → v3, только если пользователь ни разу не добавлял и не правил карты.
  if (!meta.seededV2 && active.every((c) => isUntouchedLegacyV1DemoChart(c))) {
    return {
      toPut: [...starterCharts],
      toDeleteIds: active.map((c) => c.id),
      markSeededV1: !meta.seededV1,
      markSeededV2: true,
      markSeededV3: true,
    };
  }

  const starterById = new Map(starterCharts.map((c) => [c.id, c]));
  const allById = new Map(allRecords.map((c) => [c.id, c]));
  const toPut: SavedChartRecord[] = [];
  const toDeleteIds: string[] = [];

  if (!seededV3) {
    for (const rec of active) {
      const replacementId = V2_TO_V3_STARTER_REPLACEMENTS.get(rec.id);
      if (!replacementId || !isUntouchedDemoChart(rec)) continue;
      toDeleteIds.push(rec.id);
      const replacement = starterById.get(replacementId);
      // Never overwrite an active copy or resurrect a soft-deleted record of the replacement chart.
      if (replacement && !allById.has(replacement.id)) {
        toPut.push(
          replacement.seedFingerprint ? replacement : stampStarterChartRecord(replacement),
        );
      }
    }
  }

  for (const rec of active) {
    const latestStarter = starterById.get(rec.id);
    if (!latestStarter) continue;
    if (!isUntouchedDemoChart(rec)) continue;

    const latestFingerprint =
      latestStarter.seedFingerprint ?? computeChartSeedFingerprint(latestStarter);
    const currentContentFingerprint = computeChartSeedFingerprint(rec);

    if (
      rec.seedFingerprint !== latestFingerprint ||
      currentContentFingerprint !== latestFingerprint
    ) {
      toPut.push(
        latestStarter.seedFingerprint ? latestStarter : stampStarterChartRecord(latestStarter),
      );
    }
  }

  return {
    toPut,
    toDeleteIds,
    markSeededV1: false,
    markSeededV2: !meta.seededV2,
    markSeededV3: !seededV3,
  };
}

export function createChartId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `chart-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export const CHART_SYNC_KEY = channelKey('jyotish_charts_changed_v1');

/** Monotonic ISO timestamp: two writes in the same millisecond still get distinct `updatedAt` values. */
function nextUpdatedAtIso(previous?: string): string {
  const now = Date.now();
  const prevMs = previous ? Date.parse(previous) : Number.NaN;
  const nextMs = Number.isFinite(prevMs) && prevMs >= now ? prevMs + 1 : now;
  return new Date(nextMs).toISOString();
}

const TAB_SYNC_ID = (() => {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // fall through
  }
  return `tab-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
})();

type ChartSyncPayload = { readonly at: number; readonly tabId: string };

function chartSyncPayload(): ChartSyncPayload {
  return { at: Date.now(), tabId: TAB_SYNC_ID };
}

function isForeignChartSyncPayload(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = JSON.parse(raw) as Partial<ChartSyncPayload> | null;
    return Boolean(
      parsed &&
        typeof parsed.tabId === 'string' &&
        parsed.tabId.length > 0 &&
        parsed.tabId !== TAB_SYNC_ID,
    );
  } catch {
    return false;
  }
}

/**
 * Tell other tabs (same app scope) that the chart list changed. Uses
 * BroadcastChannel where available and a localStorage storage-event fallback
 * for browsers/modes where BroadcastChannel is absent. Never throws.
 * BroadcastChannel also reaches other channel objects in this same tab, so the
 * payload carries a tab id and subscribers ignore their own echo.
 */
export function notifyChartChange(): void {
  const raw = JSON.stringify(chartSyncPayload());
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHART_SYNC_KEY);
      channel.postMessage(raw);
      channel.close();
    }
  } catch {
    // ignore: storage fallback still runs
  }
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(CHART_SYNC_KEY, raw);
    }
  } catch {
    // private mode / quota: BroadcastChannel may already have delivered the signal
  }
}

/** Subscribe to chart-list changes made by other tabs. Returns an unsubscribe. */
export function subscribeChartChanges(listener: () => void): () => void {
  const cleanups: (() => void)[] = [];
  const dispatch = (raw: unknown) => {
    if (!isForeignChartSyncPayload(raw)) return;
    listener();
  };
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHART_SYNC_KEY);
      channel.onmessage = (event) => dispatch(event.data);
      cleanups.push(() => {
        channel.onmessage = null;
        channel.close();
      });
    }
  } catch {
    // ignore
  }
  try {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      const onStorage = (event: StorageEvent) => {
        if (event.key === CHART_SYNC_KEY) dispatch(event.newValue);
      };
      window.addEventListener('storage', onStorage);
      cleanups.push(() => window.removeEventListener('storage', onStorage));
    }
  } catch {
    // ignore
  }
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

/** Thrown by `ChartRepository.save` when optimistic concurrency detects another tab's write. */
export class ChartSaveConflictError extends Error {
  readonly existing: SavedChartRecord | null;

  constructor(existing: SavedChartRecord | null) {
    super('Chart was changed or deleted in another tab');
    this.name = 'ChartSaveConflictError';
    this.existing = existing;
  }
}

export interface ImportJsonResult {
  imported: number;
  added: number;
  updated: number;
  copies: number;
  skipped: number;
  records: SavedChartRecord[];
}

/**
 * Restore without overwriting another consultation. A changed copy of a
 * starter may replace its pristine template, never a user's own version.
 * Stable candidate IDs keep repeated imports idempotent. Compare the actual
 * fields before reusing an ID, including for collisions inside one file.
 */
export function planBackupMerge(
  existing: readonly SavedChartRecord[],
  backup: ParsedChartsBackup,
  protectedId?: string,
): ImportJsonResult {
  const byId = new Map(existing.map((record) => [record.id, record]));
  const changes = new Map<string, SavedChartRecord>();
  let skipped = backup.skipped;
  let copies = 0;
  for (const incoming of backup.valid) {
    const local = byId.get(incoming.id);
    let record = incoming;
    if ((local && !local.deletedAt) || protectedId === incoming.id) {
      if (
        isUntouchedDemoChart(incoming) ||
        (local && chartContentKey(local) === chartContentKey(incoming))
      ) {
        skipped++;
        continue;
      }
      if (!local || !isUntouchedDemoChart(local) || protectedId === incoming.id) {
        const base = `backup-${computeChartSeedFingerprint(incoming).slice(5)}`;
        let id = base;
        let suffix = 1;
        let duplicate = false;
        while (byId.has(id) || id === protectedId) {
          const found = byId.get(id);
          if (
            found &&
            !found.deletedAt &&
            chartContentKey(found) === chartContentKey({ ...incoming, id })
          ) {
            duplicate = true;
            break;
          }
          id = `${base}-${++suffix}`;
        }
        if (duplicate) {
          skipped++;
          continue;
        }
        copies++;
        const { seedFingerprint: _discard, ...data } = incoming;
        record = { ...data, id };
      }
    }
    changes.set(record.id, record);
    byId.set(record.id, record);
  }
  const records = [...changes.values()];
  const updated = existing.filter((r) => !r.deletedAt && changes.has(r.id)).length;
  return {
    imported: records.length,
    added: records.length - updated,
    updated,
    copies,
    skipped,
    records,
  };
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
  save(
    record: SavedChartRecord,
    options?: { expectedUpdatedAt?: string | null },
  ): Promise<SavedChartRecord>;
  softDelete(id: string, options?: { expectedUpdatedAt?: string }): Promise<void>;
  restore(record: SavedChartRecord): Promise<void>;
  exportJson(): Promise<string>;
  importJson(
    rawJson: string,
    locale?: 'ru' | 'en',
    protectedId?: string,
  ): Promise<ImportJsonResult>;
}

const MAX_BACKUP_JSON_BYTES = 10 * 1024 * 1024;
const MAX_BACKUP_CHARTS = 5000;
const MAX_NAME_LEN = 200;
const MAX_LOCATION_LEN = 300;
const MAX_NOTES_LEN = 20_000;
const MAX_NOTE_HIST_LEN = 2000;
const MAX_TAGS_COUNT = 50;
const MAX_TAG_LEN = 64;

function isValidSavedChartRecord(c: unknown): c is SavedChartRecord {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return false;
  const r = c as Partial<SavedChartRecord>;
  return (
    typeof r.id === 'string' &&
    r.id.trim().length > 0 &&
    r.id.length <= 160 &&
    typeof r.name === 'string' &&
    typeof r.localDateTime === 'string' &&
    isValidIsoLocalDateTime(r.localDateTime, r.calendar) &&
    typeof r.utcOffsetMinutes === 'number' &&
    Number.isFinite(r.utcOffsetMinutes) &&
    r.utcOffsetMinutes >= -840 &&
    r.utcOffsetMinutes <= 840 &&
    r.coordinates !== undefined &&
    r.coordinates !== null &&
    typeof r.coordinates === 'object' &&
    typeof r.coordinates.latitude === 'number' &&
    Number.isFinite(r.coordinates.latitude) &&
    r.coordinates.latitude >= -90 &&
    r.coordinates.latitude <= 90 &&
    typeof r.coordinates.longitude === 'number' &&
    Number.isFinite(r.coordinates.longitude) &&
    r.coordinates.longitude >= -180 &&
    r.coordinates.longitude <= 180
  );
}

/**
 * Чистый парсер и валидатор JSON-бэкапа карт (тестируется без IndexedDB).
 */
export function parseChartsBackupJson(
  rawJson: string,
  locale: 'ru' | 'en' = 'ru',
): ParsedChartsBackup {
  if (rawJson.length > MAX_BACKUP_JSON_BYTES) {
    throw new Error(
      locale === 'ru'
        ? 'Файл бэкапа слишком большой (максимум 10 МБ)'
        : 'Backup file is too large (max 10 MB)',
    );
  }

  let raw: unknown;
  try {
    raw = JSON.parse(rawJson);
  } catch {
    throw new Error(locale === 'ru' ? 'Некорректный JSON-файл бэкапа' : 'Invalid JSON backup file');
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

  if (parsed.charts.length > MAX_BACKUP_CHARTS) {
    throw new Error(
      locale === 'ru'
        ? `Слишком много карт в бэкапе (максимум ${MAX_BACKUP_CHARTS})`
        : `Too many charts in backup (max ${MAX_BACKUP_CHARTS})`,
    );
  }

  const valid: SavedChartRecord[] = [];
  let skipped = 0;

  for (const item of parsed.charts) {
    if (!isValidSavedChartRecord(item)) {
      skipped += 1;
      continue;
    }
    const nowIso = new Date().toISOString();
    const calcConfig = parseCustomConfig(item.calcConfig);
    if (item.calcConfig !== undefined && (item.presetId !== 'custom' || !calcConfig)) {
      skipped += 1;
      continue;
    }
    const rawElev = item.coordinates.elevationMeters;
    const elevationMeters =
      typeof rawElev === 'number' && Number.isFinite(rawElev) && rawElev >= -500 && rawElev <= 12000
        ? rawElev
        : undefined;
    const countryCode =
      typeof item.countryCode === 'string' && item.countryCode.trim().length > 0
        ? item.countryCode.trim().slice(0, 8)
        : undefined;
    const regionCode =
      typeof item.regionCode === 'string' && item.regionCode.trim().length > 0
        ? item.regionCode.trim().slice(0, 16)
        : undefined;
    const historicalNote =
      typeof item.historicalNote === 'string' && item.historicalNote.length > 0
        ? item.historicalNote.slice(0, MAX_NOTE_HIST_LEN)
        : undefined;
    const rawFolder = (item as { folder?: unknown }).folder;
    const folder =
      typeof rawFolder === 'string' && rawFolder.trim().length > 0
        ? rawFolder.trim().slice(0, 64)
        : undefined;
    const tags = Array.isArray(item.tags)
      ? item.tags
          .map((t) => String(t).trim().slice(0, MAX_TAG_LEN))
          .filter(Boolean)
          .slice(0, MAX_TAGS_COUNT)
      : [];

    // Explicit property whitelist — never spread untrusted keys into IndexedDB.
    const normalized: SavedChartRecord = {
      id: item.id.trim(),
      schemaVersion: STORAGE_SCHEMA_VERSION,
      name: item.name.slice(0, MAX_NAME_LEN),
      localDateTime: item.localDateTime,
      calendar:
        item.calendar === 'gregorian' || item.calendar === 'julian' ? item.calendar : 'auto',
      locationName:
        typeof item.locationName === 'string' ? item.locationName.slice(0, MAX_LOCATION_LEN) : '',
      ...(countryCode !== undefined ? { countryCode } : {}),
      ...(regionCode !== undefined ? { regionCode } : {}),
      coordinates: {
        latitude: item.coordinates.latitude,
        longitude: item.coordinates.longitude,
        ...(elevationMeters !== undefined ? { elevationMeters } : {}),
      },
      ianaTimezone:
        typeof item.ianaTimezone === 'string' && item.ianaTimezone.length > 0
          ? item.ianaTimezone.slice(0, 80)
          : 'UTC',
      utcOffsetMinutes: item.utcOffsetMinutes,
      isManualOffset: Boolean(item.isManualOffset),
      ...(historicalNote !== undefined ? { historicalNote } : {}),
      ...(folder !== undefined ? { folder } : {}),
      tags,
      notes: typeof item.notes === 'string' ? item.notes.slice(0, MAX_NOTES_LEN) : '',
      presetId:
        typeof item.presetId === 'string' && item.presetId.length > 0
          ? item.presetId.slice(0, 64)
          : 'classic_ru',
      ...(calcConfig ? { calcConfig } : {}),
      createdAt: typeof item.createdAt === 'string' ? item.createdAt.slice(0, 40) : nowIso,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt.slice(0, 40) : nowIso,
    };
    const rawSeedFp = (item as { seedFingerprint?: unknown }).seedFingerprint;
    const validSeedFp =
      typeof rawSeedFp === 'string' && rawSeedFp === computeChartSeedFingerprint(normalized)
        ? rawSeedFp
        : undefined;
    valid.push(validSeedFp ? { ...normalized, seedFingerprint: validSeedFp } : normalized);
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
    const [all, seededV1Row, seededV2Row, seededV3Row] = await Promise.all([
      db.charts.orderBy('updatedAt').reverse().toArray(),
      db.meta.get('seeded_v1'),
      db.meta.get('seeded_v2'),
      db.meta.get('seeded_v3'),
    ]);

    const plan = planStarterChartsSync(all, DEMO_CHARTS, {
      seededV1: Boolean(seededV1Row),
      seededV2: Boolean(seededV2Row),
      seededV3: Boolean(seededV3Row),
    });

    if (
      plan.toPut.length > 0 ||
      plan.toDeleteIds.length > 0 ||
      plan.markSeededV1 ||
      plan.markSeededV2 ||
      plan.markSeededV3
    ) {
      await db.transaction('rw', [db.charts, db.meta], async () => {
        if (plan.toDeleteIds.length > 0) {
          await db.charts.bulkDelete(plan.toDeleteIds);
        }
        if (plan.toPut.length > 0) {
          await db.charts.bulkPut(plan.toPut);
        }
        if (plan.markSeededV1) {
          await db.meta.put({ key: 'seeded_v1', value: 'true' });
        }
        if (plan.markSeededV2) {
          await db.meta.put({ key: 'seeded_v2', value: 'true' });
        }
        if (plan.markSeededV3) {
          await db.meta.put({ key: 'seeded_v3', value: 'true' });
        }
      });

      if (plan.toPut.length > 0 || plan.toDeleteIds.length > 0) {
        const refreshed = await db.charts.orderBy('updatedAt').reverse().toArray();
        return refreshed.filter((c) => !c.deletedAt);
      }
    }

    return all.filter((c) => !c.deletedAt);
  }

  async getById(id: string): Promise<SavedChartRecord | undefined> {
    return db.charts.get(id);
  }

  async save(
    record: SavedChartRecord,
    options?: { expectedUpdatedAt?: string | null },
  ): Promise<SavedChartRecord> {
    if (!isValidSavedChartRecord(record)) throw new Error('Invalid chart data');
    const calcConfig = record.presetId === 'custom' ? parseCustomConfig(record.calcConfig) : null;
    if (record.presetId === 'custom' && !calcConfig)
      throw new Error('Missing calculation settings');
    const saved = await db.transaction('rw', [db.charts, db.meta], async () => {
      const existing = await db.charts.get(record.id);
      if (options && 'expectedUpdatedAt' in options) {
        const expected = options.expectedUpdatedAt;
        const active = existing && !existing.deletedAt ? existing : null;
        if (expected === null) {
          // Creating a new chart: an existing row (even soft-deleted) means the
          // local state is stale and must not silently overwrite/resurrect it.
          if (existing) throw new ChartSaveConflictError(existing);
        } else if (!active || active.updatedAt !== expected) {
          throw new ChartSaveConflictError(existing ?? null);
        }
      }
      const nowIso = nextUpdatedAtIso(existing?.updatedAt);
      // Preserve ONLY existing.createdAt; all chart & geo fields come strictly from `record`
      // so clearing regionCode / countryCode / elevationMeters / historicalNote never leaks stale values.
      const clean: SavedChartRecord = {
        id: record.id,
        schemaVersion: STORAGE_SCHEMA_VERSION,
        name: record.name,
        localDateTime: record.localDateTime,
        calendar: record.calendar ?? 'auto',
        locationName: record.locationName,
        ...(record.countryCode !== undefined ? { countryCode: record.countryCode } : {}),
        ...(record.regionCode !== undefined ? { regionCode: record.regionCode } : {}),
        coordinates: {
          latitude: record.coordinates.latitude,
          longitude: record.coordinates.longitude,
          ...(record.coordinates.elevationMeters !== undefined
            ? { elevationMeters: record.coordinates.elevationMeters }
            : {}),
        },
        ianaTimezone: record.ianaTimezone,
        utcOffsetMinutes: record.utcOffsetMinutes,
        isManualOffset: record.isManualOffset,
        ...(record.historicalNote !== undefined ? { historicalNote: record.historicalNote } : {}),
        ...(record.folder?.trim() ? { folder: record.folder.trim().slice(0, 64) } : {}),
        tags: [...(record.tags ?? [])],
        notes: record.notes,
        presetId: record.presetId,
        ...(calcConfig ? { calcConfig } : {}),
        createdAt: existing?.createdAt ?? record.createdAt ?? nowIso,
        updatedAt: nowIso,
      };
      // Clear deletedAt and seedFingerprint — any user save promotes the record to user-owned.
      await db.charts.put(clean);
      await db.meta.put({ key: 'seeded_v1', value: 'true' });
      await db.meta.put({ key: 'seeded_v2', value: 'true' });
      await db.meta.put({ key: 'seeded_v3', value: 'true' });
      return clean;
    });
    notifyChartChange();
    return saved;
  }

  async softDelete(id: string, options?: { expectedUpdatedAt?: string }): Promise<void> {
    let changed = false;
    await db.transaction('rw', db.charts, async () => {
      const existing = await db.charts.get(id);
      if (!existing || existing.deletedAt) return;
      if (
        options?.expectedUpdatedAt !== undefined &&
        existing.updatedAt !== options.expectedUpdatedAt
      ) {
        throw new ChartSaveConflictError(existing);
      }
      const now = nextUpdatedAtIso(existing.updatedAt);
      await db.charts.put({ ...existing, deletedAt: now, updatedAt: now });
      changed = true;
    });
    if (changed) notifyChartChange();
  }

  async restore(record: SavedChartRecord): Promise<void> {
    await db.transaction('rw', db.charts, async () => {
      const latest = await db.charts.get(record.id);
      if (latest && !latest.deletedAt) return;
      const { deletedAt: _drop, ...clean } = latest ?? record;
      await db.charts.put({ ...clean, updatedAt: nextUpdatedAtIso(clean.updatedAt) });
    });
    notifyChartChange();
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

  async importJson(
    rawJson: string,
    locale: 'ru' | 'en' = 'ru',
    protectedId?: string,
  ): Promise<ImportJsonResult> {
    const backup = parseChartsBackupJson(rawJson, locale);
    const result = await db.transaction('rw', [db.charts, db.meta], async () => {
      const plan = planBackupMerge(await db.charts.toArray(), backup, protectedId);
      if (plan.records.length) await db.charts.bulkPut(plan.records);
      await db.meta.put({ key: 'seeded_v1', value: 'true' });
      await db.meta.put({ key: 'seeded_v2', value: 'true' });
      await db.meta.put({ key: 'seeded_v3', value: 'true' });
      return plan;
    });
    if (result.records.length > 0) notifyChartChange();
    return result;
  }
}

export const chartRepository: ChartRepository = new IndexedDbChartRepository();
