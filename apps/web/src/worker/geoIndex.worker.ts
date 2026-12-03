import {
  buildCitySearchTokens,
  unpackCitiesDataset,
  type CompactCitiesDataset,
} from '@jyotish/geo';
import { db, type IndexedCityRow } from '../services/chartDb.ts';

export const CITIES_DATASET_VERSION = 'geonames-cities1000-iso-v4';

export type GeoWorkerRequest = {
  type: 'index_cities';
  url: string;
};

export type GeoWorkerResponse =
  | { ok: true; count: number; skipped: boolean }
  | { ok: false; error: string };

self.onmessage = async (event: MessageEvent<GeoWorkerRequest>) => {
  try {
    const marker = await db.meta.get('cities_dataset_version');
    if (marker?.value === CITIES_DATASET_VERSION) {
      const count = await db.cities.count();
      if (count > 20000) {
        self.postMessage({ ok: true, count, skipped: true } satisfies GeoWorkerResponse);
        return;
      }
    }

    const resp = await fetch(event.data.url);
    if (!resp.ok) {
      throw new Error(`Failed to fetch cities dataset: HTTP ${resp.status}`);
    }
    if (!resp.body || typeof DecompressionStream === 'undefined') {
      throw new Error('Browser lacks DecompressionStream("gzip")');
    }

    const decompressed = resp.body.pipeThrough(new DecompressionStream('gzip'));
    const text = await new Response(decompressed).text();
    const dataset = JSON.parse(text) as CompactCitiesDataset;
    const unpacked = unpackCitiesDataset(dataset);

    const rows: IndexedCityRow[] = unpacked.map((c) => ({
      id: c.id,
      nameRu: c.nameRu,
      nameEn: c.nameEn,
      aliases: [...c.aliases],
      tokens: buildCitySearchTokens(c.nameRu, c.nameEn, c.aliases),
      country: c.country,
      ...(c.regionCode ? { regionCode: c.regionCode } : {}),
      latitude: c.latitude,
      longitude: c.longitude,
      ianaTimezone: c.ianaTimezone,
      population: c.population,
    }));

    await db.cities.clear();
    const CHUNK = 3500;
    for (let i = 0; i < rows.length; i += CHUNK) {
      await db.cities.bulkPut(rows.slice(i, i + CHUNK));
    }
    await db.meta.put({
      key: 'cities_dataset_version',
      value: CITIES_DATASET_VERSION,
    });

    self.postMessage({
      ok: true,
      count: rows.length,
      skipped: false,
    } satisfies GeoWorkerResponse);
  } catch (err) {
    self.postMessage({
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    } satisfies GeoWorkerResponse);
  }
};
