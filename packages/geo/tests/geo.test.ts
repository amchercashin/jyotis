import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  resolveTimezone,
  searchCitiesList,
  unpackCitiesDataset,
  type CompactCitiesDataset,
  type TzDatabase,
} from '../src/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, '../data');

const tzDb = JSON.parse(
  zlib.gunzipSync(fs.readFileSync(path.join(dataDir, 'tz-transitions.json.gz'))).toString('utf8'),
) as TzDatabase;

const citiesData = JSON.parse(
  zlib.gunzipSync(fs.readFileSync(path.join(dataDir, 'cities.json.gz'))).toString('utf8'),
) as CompactCitiesDataset;
const cities = unpackCitiesDataset(citiesData);

describe('@jyotish/geo — IANA backzone + POSIX 2099 + GeoNames RU/aliases', () => {
  it('resolves USSR/Russia reforms and does NOT emit Russia 2011-2014 warning for Kyiv/Almaty/Tbilisi', () => {
    const msk1986 = resolveTimezone(tzDb, 'Europe/Moscow', '1986-07-14T14:25:00');
    expect(msk1986.utcOffsetMinutes).toBe(240);
    expect(msk1986.isDst).toBe(true);
    expect(msk1986.historicalConfidence).toBe('review_recommended');

    const msk2012 = resolveTimezone(tzDb, 'Europe/Moscow', '2012-01-15T12:00:00');
    expect(msk2012.utcOffsetMinutes).toBe(240);
    expect(msk2012.historicalNote).toContain('РФ (2011–2014)');

    // Kyiv, Almaty, Tbilisi in 2012 must NOT receive Russian 2011-2014 warning!
    for (const tz of ['Europe/Kyiv', 'Asia/Almaty', 'Asia/Tbilisi', 'Europe/Minsk']) {
      const r = resolveTimezone(tzDb, tz, '2012-06-15T12:00:00');
      expect(r.historicalNote ?? '').not.toContain('РФ (2011–2014)');
    }

    // Europe/Kyiv & Europe/Berlin stay canonical (not mapped to Kiev / Longyearbyen)
    expect(resolveTimezone(tzDb, 'Europe/Kyiv', '2024-06-01T12:00:00').canonicalId).toBe('Europe/Kyiv');
    expect(resolveTimezone(tzDb, 'Europe/Berlin', '2024-06-01T12:00:00').canonicalId).toBe('Europe/Berlin');
  });

  it('expands POSIX TZ footer for post-2037 DST transitions (2045 NY & Berlin)', () => {
    const ny2045 = resolveTimezone(tzDb, 'America/New_York', '2045-07-15T12:00:00');
    expect(ny2045.utcOffsetMinutes).toBe(-240); // EDT UTC-4
    expect(ny2045.isDst).toBe(true);

    const ny2045W = resolveTimezone(tzDb, 'America/New_York', '2045-01-15T12:00:00');
    expect(ny2045W.utcOffsetMinutes).toBe(-300); // EST UTC-5
    expect(ny2045W.isDst).toBe(false);

    const berlin2045 = resolveTimezone(tzDb, 'Europe/Berlin', '2045-07-15T12:00:00');
    expect(berlin2045.utcOffsetMinutes).toBe(120); // CEST UTC+2
    expect(berlin2045.isDst).toBe(true);
  });

  it('preserves exact seconds for pre-zone historical LMT (Moscow 1890 = +02:30:17)', () => {
    const msk1890 = resolveTimezone(tzDb, 'Europe/Moscow', '1890-05-01T12:00:00');
    expect(msk1890.utcOffsetSeconds).toBe(2 * 3600 + 30 * 60 + 17);
  });

  it('detects ambiguous fall-back DST hours cleanly', () => {
    const amb = resolveTimezone(tzDb, 'Europe/Moscow', '1996-10-27T02:30:00');
    expect(amb.isAmbiguousDst).toBe(true);
    expect(amb.ambiguousOffsets?.map((o) => o.utcOffsetMinutes)).toEqual([240, 180]);
  });

  it('finds Moscow/SPb on short prefixes, exact Cyrillic Russian cities, and USSR/India historic aliases', () => {
    expect(searchCitiesList(cities, 'мо', 5)[0]?.nameRu).toBe('Москва');
    expect(searchCitiesList(cities, 'сан', 5).some((c) => c.nameRu === 'Санкт-Петербург')).toBe(true);
    expect(searchCitiesList(cities, 'Петербург', 5)[0]?.nameRu).toBe('Санкт-Петербург');
    expect(searchCitiesList(cities, 'Ленинград', 5)[0]?.nameRu).toBe('Санкт-Петербург');
    expect(searchCitiesList(cities, 'Свердловск', 5)[0]?.nameRu).toBe('Екатеринбург');
    expect(searchCitiesList(cities, 'Бомбей', 5)[0]?.nameEn).toBe('Mumbai');

    for (const ruCity of ['Тюмень', 'Тверь', 'Астрахань', 'Ставрополь', 'Норильск', 'Новокузнецк']) {
      const hits = searchCitiesList(cities, ruCity, 5);
      expect(hits[0]?.nameRu).toBe(ruCity);
    }
  });
});
