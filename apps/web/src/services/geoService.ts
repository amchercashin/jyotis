import {
  normalizeCityQuery,
  resolveTimezone,
  unpackCitiesDataset,
  type CityRecord,
  type CompactCitiesDataset,
  type TimezoneResolution,
  type TzDatabase,
} from '@jyotish/geo';
import { db, type IndexedCityRow } from './chartDb.ts';

const CITIES_DATASET_VERSION = 'geonames-cities15000-v1';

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
    );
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

let citiesIndexPromise: Promise<void> | null = null;

/**
 * Однократно скачивает единый cities.json.gz (~867 КБ) и записывает 34k городов в IndexedDB.
 * После этого поиск работает 100% офлайн с ~0 МБ RAM.
 */
export function ensureOfflineCitiesIndexed(): Promise<void> {
  if (!citiesIndexPromise) {
    citiesIndexPromise = (async () => {
      const marker = await db.meta.get('cities_dataset_version');
      if (marker?.value === CITIES_DATASET_VERSION) {
        const count = await db.cities.count();
        if (count > 10000) return;
      }
      const dataset = await fetchGunzipJson<CompactCitiesDataset>(
        `${import.meta.env.BASE_URL}geo/cities.json.gz`,
      );
      const unpacked = unpackCitiesDataset(dataset);
      const rows: IndexedCityRow[] = unpacked.map((c) => ({
        id: c.id,
        nameRu: c.nameRu,
        nameEn: c.nameEn,
        nameRuLower: c.nameRu ? normalizeCityQuery(c.nameRu) : '',
        nameEnLower: normalizeCityQuery(c.nameEn),
        country: c.country,
        latitude: c.latitude,
        longitude: c.longitude,
        ianaTimezone: c.ianaTimezone,
        population: c.population,
      }));

      await db.cities.clear();
      const CHUNK = 4000;
      for (let i = 0; i < rows.length; i += CHUNK) {
        await db.cities.bulkPut(rows.slice(i, i + CHUNK));
      }
      await db.meta.put({
        key: 'cities_dataset_version',
        value: CITIES_DATASET_VERSION,
      });
    })();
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
    const top = await db.cities.orderBy('population').reverse().limit(limit).toArray();
    return top;
  }

  const [ruMatches, enMatches] = await Promise.all([
    db.cities.where('nameRuLower').startsWith(q).limit(80).toArray(),
    db.cities.where('nameEnLower').startsWith(q).limit(80).toArray(),
  ]);

  const seen = new Map<number, IndexedCityRow>();
  for (const row of [...ruMatches, ...enMatches]) {
    seen.set(row.id, row);
  }
  return Array.from(seen.values())
    .sort((a, b) => b.population - a.population)
    .slice(0, limit);
}

export interface OsmSearchResult {
  name: string;
  latitude: number;
  longitude: number;
  countryCode: string;
}

export async function searchOnlineOsm(query: string): Promise<OsmSearchResult[]> {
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
  return items.map((it) => ({
    name: it.display_name.split(',').slice(0, 2).join(', '),
    latitude: parseFloat(it.lat),
    longitude: parseFloat(it.lon),
    countryCode: (it.address?.country_code ?? '').toUpperCase(),
  }));
}
