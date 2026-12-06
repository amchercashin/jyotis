import {
  normalizeCityQuery,
  scoreCityMatch,
  type CityRecord,
} from '@jyotish/geo/cities';
import type { TimezoneResolution, TzDatabase } from '@jyotish/geo';
import { db, type IndexedCityRow } from './dbSchema.ts';
import { APP_BUILD_INFO, buildCitiesDatasetVersionTag } from './buildInfo.ts';
import { decodeMaybeGzipJson } from '../utils/gzipJson.ts';
import type { GeoWorkerResponse } from '../worker/geoIndex.worker.ts';

let geoTzModulePromise: Promise<typeof import('@jyotish/geo')> | null = null;

function loadGeoTzModule(): Promise<typeof import('@jyotish/geo')> {
  if (!geoTzModulePromise) {
    geoTzModulePromise = import('@jyotish/geo').catch((err) => {
      geoTzModulePromise = null;
      throw err;
    });
  }
  return geoTzModulePromise;
}

let tzLookupPromise: Promise<(lat: number, lon: number) => string> | null = null;

function loadTzLookup(): Promise<(lat: number, lon: number) => string> {
  if (!tzLookupPromise) {
    tzLookupPromise = import('tz-lookup').then((m) => m.default);
  }
  return tzLookupPromise;
}

async function fetchGunzipJson<T>(url: string): Promise<T> {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Failed to fetch ${url}: HTTP ${resp.status}`);
  }
  return decodeMaybeGzipJson<T>(resp);
}

let tzDbPromise: Promise<TzDatabase> | null = null;

export function loadTzDatabase(): Promise<TzDatabase> {
  if (!tzDbPromise) {
    tzDbPromise = fetchGunzipJson<TzDatabase>(
      `${import.meta.env.BASE_URL}geo/tz-transitions.json.gz`,
    ).catch((err) => {
      tzDbPromise = null;
      throw err;
    });
  }
  return tzDbPromise;
}

export async function resolveHistoricalTimezone(
  ianaId: string,
  localDateTime: string,
  longitude?: number,
  regionCode?: string,
): Promise<TimezoneResolution> {
  const [tzDb, { resolveTimezone }] = await Promise.all([loadTzDatabase(), loadGeoTzModule()]);
  return resolveTimezone(tzDb, ianaId, localDateTime, longitude, regionCode);
}

/**
 * Офлайн-определение IANA-таймзоны по координатам (с приоритетом точного ISO 3166-2 региона).
 * Пакет tz-lookup (~72 KB) загружается лениво только при реальном вызове, не замедляя первый старт PWA.
 */
export async function lookupTimezoneByCoords(
  latitude: number,
  longitude: number,
  regionCode?: string,
): Promise<string> {
  if (regionCode) {
    const { resolveIanaByIsoRegion } = await loadGeoTzModule();
    const byRegion = resolveIanaByIsoRegion(regionCode);
    if (byRegion) return byRegion;
  }
  try {
    const tzlookup = await loadTzLookup();
    return tzlookup(latitude, longitude);
  } catch {
    return 'UTC';
  }
}

let citiesIndexPromise: Promise<number> | null = null;

/**
 * Разовая индексация 42k городов (включая райцентры и ПГТ РФ/СНГ) в IndexedDB внутри Web Worker.
 */
export function ensureOfflineCitiesIndexed(): Promise<number> {
  if (!citiesIndexPromise) {
    citiesIndexPromise = new Promise<number>((resolve, reject) => {
      const worker = new Worker(
        new URL('../worker/geoIndex.worker.ts', import.meta.url),
        { type: 'module' },
      );
      const citiesHash = APP_BUILD_INFO.citiesHash;
      const url = new URL(
        `${import.meta.env.BASE_URL}geo/cities.json.gz?h=${encodeURIComponent(citiesHash)}`,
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
      worker.postMessage({
        type: 'index_cities',
        url,
        expectedVersion: buildCitiesDatasetVersionTag(citiesHash),
      });
    });
  }
  return citiesIndexPromise;
}

export async function searchOfflineCities(
  rawQuery: string,
  limit = 12,
): Promise<CityRecord[]> {
  await ensureOfflineCitiesIndexed();
  const q = normalizeCityQuery(rawQuery);
  if (!q) {
    return db.cities.orderBy('population').reverse().limit(limit).toArray();
  }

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
  regionCode?: string;
  ianaTimezone: string;
}

let lastOsmRequestMs = 0;

const OSM_FETCH_TIMEOUT_MS = 10_000;

export async function searchOnlineOsm(query: string): Promise<OsmSearchResult[]> {
  const now = Date.now();
  if (now - lastOsmRequestMs < 1100) {
    await new Promise((r) => setTimeout(r, 1100 - (now - lastOsmRequestMs)));
  }
  lastOsmRequestMs = Date.now();

  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=6&addressdetails=1&q=${encodeURIComponent(query)}`;
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), OSM_FETCH_TIMEOUT_MS) : null;
  let resp: Response;
  try {
    resp = await fetch(url, {
      headers: { Accept: 'application/json' },
      ...(controller ? { signal: controller.signal } : {}),
    });
  } finally {
    if (timeoutId !== null) clearTimeout(timeoutId);
  }
  if (!resp.ok) throw new Error(`OSM HTTP ${resp.status}`);
  const items = (await resp.json()) as {
    display_name: string;
    lat: string;
    lon: string;
    address?: {
      country_code?: string;
      'ISO3166-2-lvl4'?: string;
      'ISO3166-2-lvl3'?: string;
    };
  }[];
  const validItems = items
    .map((it) => ({
      it,
      latitude: parseFloat(it.lat),
      longitude: parseFloat(it.lon),
    }))
    .filter(
      ({ latitude, longitude }) =>
        Number.isFinite(latitude) &&
        Number.isFinite(longitude) &&
        latitude >= -90 &&
        latitude <= 90 &&
        longitude >= -180 &&
        longitude <= 180,
    );

  return Promise.all(
    validItems.map(async ({ it, latitude, longitude }) => {
      const regionCode =
        it.address?.['ISO3166-2-lvl4'] || it.address?.['ISO3166-2-lvl3'] || undefined;
      return {
        name: it.display_name.split(',').slice(0, 2).join(', '),
        latitude,
        longitude,
        countryCode: (it.address?.country_code ?? '').toUpperCase(),
        ...(regionCode ? { regionCode } : {}),
        ianaTimezone: await lookupTimezoneByCoords(latitude, longitude, regionCode),
      };
    }),
  );
}
