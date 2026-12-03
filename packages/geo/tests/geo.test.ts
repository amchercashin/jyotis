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

describe('@jyotish/geo — IANA tzdata (backzone) & GeoNames', () => {
  it('resolves historical USSR/Russia timezone reforms accurately', () => {
    // 1986 summer Moscow -> UTC+4 (DST) with USSR historical review warning
    const msk1986 = resolveTimezone(tzDb, 'Europe/Moscow', '1986-07-14T14:25:00');
    expect(msk1986.utcOffsetMinutes).toBe(240);
    expect(msk1986.isDst).toBe(true);
    expect(msk1986.historicalConfidence).toBe('review_recommended');

    // 1986 winter Moscow -> UTC+3
    const msk1986W = resolveTimezone(tzDb, 'Europe/Moscow', '1986-01-14T14:25:00');
    expect(msk1986W.utcOffsetMinutes).toBe(180);
    expect(msk1986W.isDst).toBe(false);

    // 2012 winter Moscow ("eternal summer time" 2011-2014) -> UTC+4
    const msk2012 = resolveTimezone(tzDb, 'Europe/Moscow', '2012-01-15T12:00:00');
    expect(msk2012.utcOffsetMinutes).toBe(240);
    expect(msk2012.historicalConfidence).toBe('review_recommended');

    // 2015 winter Moscow (after Oct 2014 reform) -> UTC+3
    const msk2015 = resolveTimezone(tzDb, 'Europe/Moscow', '2015-01-15T12:00:00');
    expect(msk2015.utcOffsetMinutes).toBe(180);
    expect(msk2015.historicalConfidence).toBe('high');
  });

  it('detects ambiguous fall-back DST hours cleanly', () => {
    // Moscow clocks fell back from 03:00 (UTC+4) to 02:00 (UTC+3) on 1996-10-27
    const amb = resolveTimezone(tzDb, 'Europe/Moscow', '1996-10-27T02:30:00');
    expect(amb.isAmbiguousDst).toBe(true);
    expect(amb.ambiguousOffsets?.map((o) => o.utcOffsetMinutes)).toEqual([240, 180]);
  });

  it('resolves India (IST +5:30) and New York DST properly', () => {
    const ist = resolveTimezone(tzDb, 'Asia/Kolkata', '1995-05-10T10:00:00');
    expect(ist.utcOffsetMinutes).toBe(330);
    expect(ist.isDst).toBe(false);

    // Legacy alias Asia/Calcutta resolves to Asia/Kolkata
    const cal = resolveTimezone(tzDb, 'Asia/Calcutta', '1995-05-10T10:00:00');
    expect(cal.utcOffsetMinutes).toBe(330);

    const nySummer = resolveTimezone(tzDb, 'America/New_York', '2024-07-15T12:00:00');
    expect(nySummer.utcOffsetMinutes).toBe(-240);
    expect(nySummer.isDst).toBe(true);
  });

  it('searches unified GeoNames dataset in both Russian and English', () => {
    expect(cities.length).toBeGreaterThan(20000);

    const msk = searchCitiesList(cities, 'Москв', 5);
    expect(msk[0]?.nameRu).toBe('Москва');
    expect(msk[0]?.ianaTimezone).toBe('Europe/Moscow');

    const spb = searchCitiesList(cities, 'Санкт', 5);
    expect(spb[0]?.nameRu).toBe('Санкт-Петербург');

    const mumbai = searchCitiesList(cities, 'Mumbai', 5);
    expect(mumbai[0]?.nameEn).toBe('Mumbai');
    expect(mumbai[0]?.ianaTimezone).toBe('Asia/Kolkata');

    const murmansk = searchCitiesList(cities, 'Мурманск', 5);
    expect(murmansk[0]?.latitude).toBeGreaterThan(68.9);
  });
});
