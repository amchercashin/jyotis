import {
  buildCitySearchTokens,
  unpackCitiesDataset,
  type CompactCitiesDataset,
} from '@jyotish/geo';
import { db, type IndexedCityRow } from '../services/chartDb.ts';
import {
  APP_BUILD_INFO,
  CITIES_DATASET_VERSION,
  CITIES_V4_BASELINE_HASH,
  buildCitiesDatasetVersionTag,
} from '../services/buildInfo.ts';

export { CITIES_DATASET_VERSION, buildCitiesDatasetVersionTag };

export type GeoWorkerRequest = {
  type: 'index_cities';
  url: string;
  expectedVersion?: string;
};

export type GeoWorkerResponse =
  | { ok: true; count: number; skipped: boolean }
  | { ok: false; error: string };

self.onmessage = async (event: MessageEvent<GeoWorkerRequest>) => {
  try {
    const expectedVersion =
      event.data.expectedVersion ?? buildCitiesDatasetVersionTag(APP_BUILD_INFO.citiesHash);
    const baselineV4Tag = buildCitiesDatasetVersionTag(CITIES_V4_BASELINE_HASH);
    const marker = await db.meta.get('cities_dataset_version');

    if (marker?.value === expectedVersion) {
      const count = await db.cities.count();
      if (count > 20000) {
        self.postMessage({ ok: true, count, skipped: true } satisfies GeoWorkerResponse);
        return;
      }
    } else if (
      marker?.value === CITIES_DATASET_VERSION &&
      expectedVersion === baselineV4Tag
    ) {
      // Seamless upgrade from pre-hash v4 marker when cities.json.gz bytes are unchanged
      const count = await db.cities.count();
      if (count > 20000) {
        await db.meta.put({ key: 'cities_dataset_version', value: expectedVersion });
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
      value: expectedVersion,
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
