import tzlookup from 'tz-lookup';
import {
  normalizeCityQuery,
  resolveTimezone,
  scoreCityMatch,
  type CityRecord,
  type TimezoneResolution,
  type TzDatabase,
} from '@jyotish/geo';
import { db, type IndexedCityRow } from './chartDb.ts';
import type { GeoWorkerResponse } from '../worker/geoIndex.worker.ts';

async function fetchGunzipJson<T>(url: string): Promise<T> {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${resp.status}`);
  }
  if (!resp.body || typeof DecompressionStream === 'undefined') {
    throw new Error('Browser does not support DecompressionStream("gzip")');
  }
  const decompressed = resp.body.pipeThrough(new DecompressionStream('gzip'));
  const text = await new Response(decompressed).text();
  return JSON.parse(text) as T;
}

let tzDbPromise: Promise<TzDatabase> | null = null;

export function loadTzDatabase(): Promise<TzDatabase> {
  if (!tzDbPromise) {
    tzDbPromise = fetchGunzipJson<TzDatabase>(
      `${import.meta.env.BASE_URL}geo/tz-transitions.json.gz`,
    ).catch((err) => {
      tzDbPromise = null; // Prevent permanent promise poisoning on transient failure
      throw err;
    });
  }
  return tzDbPromise;
}

export async function resolveHistoricalTimezone(
  ianaId: string,
  localDateTime: string,
  longitude?: number,
): Promise<TimezoneResolution> {
  const tzDb = await loadTzDatabase();
  return resolveTimezone(tzDb, ianaId, localDateTime, longitude);
}

/**
 * Офлайн-определение IANA-таймзоны по координатам (для OSM и ручного ввода широты/долготы).
 */
export function lookupTimezoneByCoords(latitude: number, longitude: number): string {
  try {
    return tzlookup(latitude, longitude);
  } catch {
    return 'UTC';
  }
}

let citiesIndexPromise: Promise<number> | null = null;

/**
 * Разовая индексация 37k городов в IndexedDB внутри выделенного Web Worker (0 фризов UI).
 * При ошибке промис сбрасывается для повторной попытки.
 */
export function ensureOfflineCitiesIndexed(): Promise<number> {
  if (!citiesIndexPromise) {
    citiesIndexPromise = new Promise<number>((resolve, reject) => {
      const worker = new Worker(
        new URL('../worker/geoIndex.worker.ts', import.meta.url),
        { type: 'module' },
      );
      const url = new URL(
        `${import.meta.env.BASE_URL}geo/cities.json.gz`,
        window.location.origin,
      ).href;

      worker.onmessage = (e: MessageEvent<GeoWorkerResponse>) => {
        worker.terminate();
        if (e.data.ok) {
          resolve(e.data.count);
        } else {
          citiesIndexPromise = null;
          reject(new Error(e.data.error));
        }
      };
      worker.onerror = (e) => {
        worker.terminate();
        citiesIndexPromise = null;
        reject(new Error(e.message || 'Geo index worker error'));
      };
      worker.postMessage({ type: 'index_cities', url });
    });
  }
  return citiesIndexPromise;
}

/**
 * Поиск по офлайн-базе городов через multi-entry индекс *tokens БЕЗ алфавитного обрезания limit(80).
 * Находит «мо» -> Москва, «сан» -> Санкт-Петербург, «ленинград» -> Санкт-Петербург, «Тюмень» -> Тюмень.
 */
export async function searchOfflineCities(
  rawQuery: string,
  limit = 12,
): Promise<CityRecord[]> {
  await ensureOfflineCitiesIndexed();
  const q = normalizeCityQuery(rawQuery);
  if (!q) {
    return db.cities.orderBy('population').reverse().limit(limit).toArray();
  }

  // Query ALL token prefix matches (no premature alphabetical limit!), then rank by relevance + population
  const matches = await db.cities.where('tokens').startsWith(q).toArray();
  const seen = new Map<number, IndexedCityRow>();
  for (const row of matches) {
    if (!seen.has(row.id)) seen.set(row.id, row);
  }

  const scored = Array.from(seen.values())
    .map((row) => ({
      row,
      score: scoreCityMatch(row, q),
    }))
    .filter((s) => s.score >= 0);

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((s) => s.row);
}

export interface OsmSearchResult {
  name: string;
  latitude: number;
  longitude: number;
  countryCode: string;
  ianaTimezone: string;
}

let lastOsmRequestMs = 0;

export async function searchOnlineOsm(query: string): Promise<OsmSearchResult[]> {
  const now = Date.now();
  if (now - lastOsmRequestMs < 1100) {
    await new Promise((r) => setTimeout(r, 1100 - (now - lastOsmRequestMs)));
  }
  lastOsmRequestMs = Date.now();

  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&q=${encodeURIComponent(query)}`;
  const resp = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!resp.ok) throw new Error(`OSM HTTP ${resp.status}`);
  const items = (await resp.json()) as {
    display_name: string;
    lat: string;
    lon: string;
    address?: { country_code?: string };
  }[];
  return items.map((it) => {
    const latitude = parseFloat(it.lat);
    const longitude = parseFloat(it.lon);
    return {
      name: it.display_name.split(',').slice(0, 2).join(', '),
      latitude,
      longitude,
      countryCode: (it.address?.country_code ?? '').toUpperCase(),
      ianaTimezone: lookupTimezoneByCoords(latitude, longitude),
    };
  });
}
