import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  resolveIanaByIsoRegion,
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

describe('@jyotish/geo — v0.1.4 transparent & historically accurate time', () => {
  it('resolves exact stdOffset + dstSave + alphabetic abbr + human explanations (Moscow 1986, 1991, India 1943, London 1943, Lord Howe)', () => {
    const msk1986 = resolveTimezone(tzDb, 'Europe/Moscow', '1986-07-14T14:25:00');
    expect(msk1986.utcOffsetMinutes).toBe(240);
    expect(msk1986.stdOffsetSeconds).toBe(3 * 3600);
    expect(msk1986.dstSaveSeconds).toBe(3600);
    expect(msk1986.abbr).toBe('MSD');
    expect(msk1986.validFrom).toBe('1986-03-30');
    expect(msk1986.validUntil).toBe('1986-09-28');
    expect(msk1986.explanationRu).toContain('UTC+04:00 (MSD)');
    expect(msk1986.explanationRu).toContain('+03:00');
    expect(msk1986.explanationRu).toContain('+01:00');

    // March–Sept 1991: decree time repealed (std +02:00) + summer (+01:00) = +03:00 (EEST)
    const msk1991 = resolveTimezone(tzDb, 'Europe/Moscow', '1991-07-14T14:00:00');
    expect(msk1991.utcOffsetSeconds).toBe(3 * 3600);
    expect(msk1991.stdOffsetSeconds).toBe(2 * 3600);
    expect(msk1991.dstSaveSeconds).toBe(3600);
    expect(msk1991.abbr).toBe('EEST');

    // India 1943 War Time: +05:30 + 01:00 = +06:30 (numeric +0630 filtered out!)
    const ind1943 = resolveTimezone(tzDb, 'Asia/Kolkata', '1943-06-01T12:00:00');
    expect(ind1943.utcOffsetMinutes).toBe(390);
    expect(ind1943.stdOffsetSeconds).toBe(330 * 60);
    expect(ind1943.dstSaveSeconds).toBe(3600);
    expect(ind1943.abbr).toBe('');
    expect(ind1943.explanationRu).toContain('военное время');

    // UK 1943 Double Summer Time (+2h)
    const lon1943 = resolveTimezone(tzDb, 'Europe/London', '1943-06-01T12:00:00');
    expect(lon1943.utcOffsetSeconds).toBe(2 * 3600);
    expect(lon1943.stdOffsetSeconds).toBe(0);
    expect(lon1943.dstSaveSeconds).toBe(2 * 3600);
    expect(lon1943.abbr).toBe('BDST');
    expect(lon1943.explanationRu).toContain('двойное летнее');

    // Lord Howe Island 30-minute DST
    const lhi = resolveTimezone(tzDb, 'Australia/Lord_Howe', '2026-01-15T12:00:00');
    expect(lhi.stdOffsetSeconds).toBe(10.5 * 3600);
    expect(lhi.dstSaveSeconds).toBe(1800);

    // Samara numeric abbreviation "+05" must be filtered out (no tautology)
    const sam1986 = resolveTimezone(tzDb, 'Europe/Samara', '1986-07-14T12:00:00');
    expect(sam1986.abbr).toBe('');
    expect(sam1986.explanationRu).not.toContain('(+05)');
  });

  it('does NOT emit Russia 2011-2014 warning for Kyiv/Almaty/Tbilisi and keeps canonical names', () => {
    const msk2012 = resolveTimezone(tzDb, 'Europe/Moscow', '2012-01-15T12:00:00');
    expect(msk2012.utcOffsetMinutes).toBe(240);
    expect(msk2012.historicalNote).toContain('РФ (2011–2014)');

    for (const tz of ['Europe/Kyiv', 'Asia/Almaty', 'Asia/Tbilisi', 'Europe/Minsk']) {
      const r = resolveTimezone(tzDb, tz, '2012-06-15T12:00:00');
      expect(r.historicalNote ?? '').not.toContain('РФ (2011–2014)');
    }

    expect(resolveTimezone(tzDb, 'Europe/Kyiv', '2024-06-01T12:00:00').canonicalId).toBe(
      'Europe/Kyiv',
    );
    expect(resolveTimezone(tzDb, 'Europe/Berlin', '2024-06-01T12:00:00').canonicalId).toBe(
      'Europe/Berlin',
    );
  });

  it('Layer 2: computes exact city longitude LMT pre-zone (Kazan 1870/1910) while preserving India 1890 Madras Rail MMT with 1-click LMT option', () => {
    // Moscow without fallback lon still preserves exact 1890 MMT seconds (+02:30:17)
    const msk1890 = resolveTimezone(tzDb, 'Europe/Moscow', '1890-05-01T12:00:00');
    expect(msk1890.utcOffsetSeconds).toBe(2 * 3600 + 30 * 60 + 17);

    // Kazan (49.1221°E) in 1870 (strict LMT) -> +03:16:29 instead of Moscow +02:30:17!
    const kazan1870 = resolveTimezone(
      tzDb,
      'Europe/Moscow',
      '1870-06-15T12:00:00',
      49.1221,
      'RU-TA',
    );
    expect(kazan1870.sourceType).toBe('city_lmt');
    expect(kazan1870.utcOffsetSeconds).toBe(Math.round(49.1221 * 240));
    expect(kazan1870.alternatives?.length).toBeGreaterThanOrEqual(2);

    // Kazan (49.1221°E) in 1910 (Russian Empire MMT) -> city solar time + 3 options (Local / Moscow MMT / Pulkovo Rail)
    const kazan1910 = resolveTimezone(
      tzDb,
      'Europe/Moscow',
      '1910-06-15T12:00:00',
      49.1221,
      'RU-TA',
    );
    expect(kazan1910.sourceType).toBe('city_lmt');
    expect(kazan1910.utcOffsetSeconds).toBe(Math.round(49.1221 * 240));
    expect(kazan1910.alternatives?.length).toBe(3);

    // Mumbai (72.88°E) in 1890 (India Madras Rail MMT +05:21:10) -> preserves Madras MMT, offers City LMT alternative
    const mum1890 = resolveTimezone(tzDb, 'Asia/Kolkata', '1890-06-15T12:00:00', 72.88);
    expect(mum1890.sourceType).toBe('iana');
    expect(mum1890.utcOffsetSeconds).toBe(5 * 3600 + 21 * 60 + 10);
    expect(mum1890.alternatives?.length).toBe(2);
  });

  it('Layer 3: applies Class A USSR regional overrides (Tatarstan/Komi/Tyumen) and Class B disputed advisories (Udmurtia/Samara)', () => {
    // Class A: Tatarstan (Kazan, RU-TA) in Jan 1982 -> UTC+04:00 (stayed on MSK+1 Oct 1981 – Apr 1982)
    const kazan1982 = resolveTimezone(tzDb, 'Europe/Moscow', '1982-01-15T12:00:00', 49.12, 'RU-TA');
    expect(kazan1982.sourceType).toBe('regional_override');
    expect(kazan1982.utcOffsetMinutes).toBe(240);
    expect(kazan1982.sourceLabelRu).toContain('126');
    expect(kazan1982.alternatives?.some((a) => a.utcOffsetMinutes === 180)).toBe(true);

    // Class A: Komi (Syktyvkar, RU-KO) in Jan 1985 -> UTC+04:00 (MSK+1 until 1988-03-27)
    const komi1985 = resolveTimezone(tzDb, 'Europe/Moscow', '1985-01-15T12:00:00', 50.82, 'RU-KO');
    expect(komi1985.sourceType).toBe('regional_override');
    expect(komi1985.utcOffsetMinutes).toBe(240);
    // After 1988-03-27 -> normal IANA Europe/Moscow (+03:00 in winter)
    const komi1989 = resolveTimezone(tzDb, 'Europe/Moscow', '1989-01-15T12:00:00', 50.82, 'RU-KO');
    expect(komi1989.sourceType).toBe('iana');
    expect(komi1989.utcOffsetMinutes).toBe(180);

    // Class A: Tyumen (RU-TYU) in Jan 1982 -> UTC+06:00
    const tyu1982 = resolveTimezone(
      tzDb,
      'Asia/Yekaterinburg',
      '1982-01-15T12:00:00',
      65.53,
      'RU-TYU',
    );
    expect(tyu1982.sourceType).toBe('regional_override');
    expect(tyu1982.utcOffsetMinutes).toBe(360);

    // Class B: Samara (RU-SAM) in Jul 1991 -> keeps IANA base, exposes +1h advisory button!
    const sam1991 = resolveTimezone(tzDb, 'Europe/Samara', '1991-07-15T12:00:00', 50.15, 'RU-SAM');
    expect(sam1991.sourceType).toBe('iana');
    expect(sam1991.alternatives?.length).toBe(2);

    // Class B: Udmurtia (RU-UD) in Jun 1986 -> keeps IANA base, exposes ±1h advisory button!
    const izh1986 = resolveTimezone(tzDb, 'Europe/Samara', '1986-06-15T12:00:00', 53.2, 'RU-UD');
    expect(izh1986.sourceType).toBe('iana');
    expect(izh1986.alternatives?.length).toBe(2);

    // Single-zone ISO 3166-2 -> IANA lookup
    expect(resolveIanaByIsoRegion('RU-TA')).toBe('Europe/Moscow');
    expect(resolveIanaByIsoRegion('RU-SAM')).toBe('Europe/Samara');
    expect(resolveIanaByIsoRegion('RU-TYU')).toBe('Asia/Yekaterinburg');
  });

  it('expands POSIX TZ footer for post-2037 DST transitions (2045 NY & Berlin) and detects ambiguous fall-back hour', () => {
    const ny2045 = resolveTimezone(tzDb, 'America/New_York', '2045-07-15T12:00:00');
    expect(ny2045.utcOffsetMinutes).toBe(-240);
    expect(ny2045.isDst).toBe(true);
    expect(ny2045.abbr).toBe('EDT');

    const berlin2045 = resolveTimezone(tzDb, 'Europe/Berlin', '2045-07-15T12:00:00');
    expect(berlin2045.utcOffsetMinutes).toBe(120);
    expect(berlin2045.abbr).toBe('CEST');

    const amb = resolveTimezone(tzDb, 'Europe/Moscow', '1996-10-27T02:30:00');
    expect(amb.isAmbiguousDst).toBe(true);
    expect(amb.alternatives?.map((o) => o.utcOffsetMinutes)).toEqual([240, 180]);
  });

  it('finds Moscow/SPb, ISO regionCodes, small Russian district towns (cities1000), and USSR/India historic aliases', () => {
    expect(searchCitiesList(cities, 'мо', 5)[0]?.nameRu).toBe('Москва');
    expect(searchCitiesList(cities, 'Петербург', 5)[0]?.nameRu).toBe('Санкт-Петербург');
    expect(searchCitiesList(cities, 'Ленинград', 5)[0]?.nameRu).toBe('Санкт-Петербург');
    expect(searchCitiesList(cities, 'Свердловск', 5)[0]?.nameRu).toBe('Екатеринбург');
    expect(searchCitiesList(cities, 'Бомбей', 5)[0]?.nameEn).toBe('Mumbai');

    const kazan = searchCitiesList(cities, 'Казань', 3)[0];
    expect(kazan?.regionCode).toBe('RU-TA');
    const sykt = searchCitiesList(cities, 'Сыктывкар', 3)[0];
    expect(sykt?.regionCode).toBe('RU-KO');

    // Small Russian district town (< 5k pop, now offline via cities1000!)
    const myshkin = searchCitiesList(cities, 'Мышкин', 5)[0];
    expect(myshkin?.nameRu).toBe('Мышкин');
    expect(myshkin?.regionCode).toBe('RU-YAR');

    // Global ISO 3166-2 region codes for India (Bombay/Calcutta) and China (Xinjiang/Chongqing)
    expect(searchCitiesList(cities, 'Mumbai', 3)[0]?.regionCode).toBe('IN-MH');
    expect(searchCitiesList(cities, 'Kolkata', 3)[0]?.regionCode).toBe('IN-WB');
    expect(searchCitiesList(cities, 'Ürümqi', 3)[0]?.regionCode).toBe('CN-XJ');

    for (const ruCity of [
      'Тюмень',
      'Тверь',
      'Астрахань',
      'Ставрополь',
      'Норильск',
      'Новокузнецк',
    ]) {
      const hits = searchCitiesList(cities, ruCity, 5);
      expect(hits[0]?.nameRu).toBe(ruCity);
    }
  });

  it('Layer 3 (Global Class B): surfaces transparent 1-click advisories for US pre-1967, Canada pre-1970, Bombay/Calcutta, China/Xinjiang, and WWII Europe', () => {
    // US (Miami, FL) summer 1955 -> IANA gives EDT (-4h), Class B offers Standard (-5h) because Uniform Time Act was 1966
    const miami1955 = resolveTimezone(
      tzDb,
      'America/New_York',
      '1955-07-15T12:00:00',
      -80.19,
      'US-FL',
    );
    expect(miami1955.utcOffsetMinutes).toBe(-240);
    expect(miami1955.alternatives?.map((a) => a.utcOffsetMinutes)).toEqual([-240, -300]);
    expect(miami1955.explanationRu).toContain('1967');

    // US summer 1943 (federal mandatory WWII War Time) -> NO pre-1967 opt-out advisory!
    const ny1943 = resolveTimezone(tzDb, 'America/New_York', '1943-07-15T12:00:00', -74.0, 'US-NY');
    expect(ny1943.alternatives).toBeUndefined();

    // Canada summer 1955 -> offers No-DST option
    const toronto1955 = resolveTimezone(tzDb, 'America/Toronto', '1955-07-15T12:00:00', -79.38);
    expect(toronto1955.alternatives?.length).toBe(2);

    // India: Bombay (IN-MH) 1935 -> IST (+05:30) + Bombay Time (+04:51) button!
    const bombay1935 = resolveTimezone(tzDb, 'Asia/Kolkata', '1935-06-15T12:00:00', 72.88, 'IN-MH');
    expect(bombay1935.utcOffsetMinutes).toBe(330);
    expect(bombay1935.alternatives?.some((a) => a.utcOffsetSeconds === 4 * 3600 + 51 * 60)).toBe(
      true,
    );

    // India: Calcutta (IN-WB) 1935 -> IST (+05:30) + Calcutta Time (+05:53:20) button!
    const calc1935 = resolveTimezone(tzDb, 'Asia/Kolkata', '1935-06-15T12:00:00', 88.36, 'IN-WB');
    expect(calc1935.alternatives?.some((a) => a.utcOffsetSeconds === 5 * 3600 + 53 * 60 + 20)).toBe(
      true,
    );

    // China: Xinjiang (CN-XJ) in 2000 -> Beijing (+08:00) + Xinjiang (+06:00) button!
    const urumqi2000 = resolveTimezone(tzDb, 'Asia/Urumqi', '2000-06-15T12:00:00', 87.6, 'CN-XJ');
    expect(urumqi2000.alternatives?.some((a) => a.utcOffsetMinutes === 480)).toBe(true);

    // China: Chongqing (CN-CQ) in 1935 -> 5-zone era Gansu-Sichuan (+07:00) button!
    const chongqing1935 = resolveTimezone(
      tzDb,
      'Asia/Shanghai',
      '1935-06-15T12:00:00',
      106.55,
      'CN-CQ',
    );
    expect(chongqing1935.alternatives?.some((a) => a.utcOffsetMinutes === 420)).toBe(true);

    // WWII Europe: France 1941, Italy 1944, Germany 1946
    const paris1941 = resolveTimezone(tzDb, 'Europe/Paris', '1941-06-15T12:00:00');
    expect(paris1941.alternatives?.length).toBe(2);
    const rome1944 = resolveTimezone(tzDb, 'Europe/Rome', '1944-06-15T12:00:00');
    expect(rome1944.alternatives?.length).toBe(2);
    const berlin1946 = resolveTimezone(tzDb, 'Europe/Berlin', '1946-06-15T12:00:00');
    expect(berlin1946.alternatives?.length).toBe(2);
  });

  it('Phase 1.2 regressions: Class A overrides win during ambiguous DST fall-back & hyphen/space city queries match', () => {
    // 1981-10-01 00:30 in Kazan (RU-TA): 28 RSFSR regions did NOT fall back (stayed UTC+04:00, not ambiguous Moscow DST!)
    const kazan1981 = resolveTimezone(tzDb, 'Europe/Moscow', '1981-10-01T00:30:00', 49.12, 'RU-TA');
    expect(kazan1981.sourceType).toBe('regional_override');
    expect(kazan1981.utcOffsetMinutes).toBe(240);
    expect(kazan1981.isAmbiguousDst).toBe(false);

    // 1981-10-01 00:30 in Syktyvkar (RU-KO): stayed UTC+05:00 without fall-back
    const sykt1981 = resolveTimezone(tzDb, 'Europe/Moscow', '1981-10-01T00:30:00', 50.82, 'RU-KO');
    expect(sykt1981.sourceType).toBe('regional_override');
    expect(sykt1981.utcOffsetMinutes).toBe(300);
    expect(sykt1981.isAmbiguousDst).toBe(false);

    // 1985-09-29 02:30 in Syktyvkar (RU-KO): genuine fall-back shifted to MSK+1 (+05:00 / +04:00)
    const sykt1985 = resolveTimezone(tzDb, 'Europe/Moscow', '1985-09-29T02:30:00', 50.82, 'RU-KO');
    expect(sykt1985.sourceType).toBe('regional_override');
    expect(sykt1985.isAmbiguousDst).toBe(true);
    expect(sykt1985.ambiguousOffsets?.map((o) => o.utcOffsetMinutes)).toEqual([300, 240]);

    // Hyphenated cities match when typed with spaces instead of hyphens
    const spbSpace = searchCitiesList(cities, 'санкт петербург', 5);
    expect(spbSpace[0]?.nameRu).toBe('Санкт-Петербург');
    const rostovSpace = searchCitiesList(cities, 'ростов на дону', 5);
    expect(rostovSpace[0]?.nameRu).toBe('Ростов-на-Дону');
  });
});
