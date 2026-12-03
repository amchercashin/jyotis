#!/usr/bin/env node
/**
 * Builds two production-grade offline datasets for @jyotish/geo:
 * 1. packages/geo/data/tz-transitions.json.gz
 *    - Official IANA tzdata compiled WITH backzone (PACKRATDATA=backzone)
 *    - Parses TZif v2/v3 POSIX TZ footer to expand DST transitions all the way to 2099
 *    - Preserves historical pre-zone LMT offsets to exact seconds
 *    - Canonicalizes zone names using official zone1970.tab priority
 *
 * 2. packages/geo/data/cities.json.gz
 *    - GeoNames cities5000 (world >= 15k + RU/CIS/India >= 5k), filtering out PPLX city districts
 *    - Official Russian names from alternateNamesV2.txt (isolanguage === 'ru', isPreferredName priority)
 *    - Historic USSR/India search aliases (Ленинград, Свердловск, Куйбышев, Горький, Бомбей, Мадрас...)
 */
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');
const SRC_DIR = path.join(ROOT, '.tools/geo-src');
const OUT_DIR = path.resolve(__dirname, '../data');

fs.mkdirSync(OUT_DIR, { recursive: true });

// ============================================================
// PART 1: IANA tzdata WITH backzone + POSIX footer -> 2099
// ============================================================
const tzRawDir = path.join(SRC_DIR, 'tzdata-raw');
const tzCompiledDir = path.join(SRC_DIR, 'tz-compiled');
fs.rmSync(tzRawDir, { recursive: true, force: true });
fs.rmSync(tzCompiledDir, { recursive: true, force: true });
fs.mkdirSync(tzRawDir, { recursive: true });
fs.mkdirSync(tzCompiledDir, { recursive: true });

execFileSync('tar', ['-xzf', path.join(SRC_DIR, 'tzdata-latest.tar.gz'), '-C', tzRawDir]);
const tzVersion = fs.existsSync(path.join(tzRawDir, 'version'))
  ? fs.readFileSync(path.join(tzRawDir, 'version'), 'utf8').trim()
  : 'unknown';

// Read canonical zone names from zone1970.tab so Europe/Kyiv & Europe/Berlin stay canonical
const canonicalZone1970 = new Set();
const z1970Path = path.join(tzRawDir, 'zone1970.tab');
if (fs.existsSync(z1970Path)) {
  for (const line of fs.readFileSync(z1970Path, 'utf8').split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const cols = line.split('\t');
    if (cols[2]) canonicalZone1970.add(cols[2].trim());
  }
}

const backzonePath = path.join(tzRawDir, 'backzone');
const backzoneZones = new Set();
if (fs.existsSync(backzonePath)) {
  for (const m of fs.readFileSync(backzonePath, 'utf8').matchAll(/^Zone\s+(\S+)/gm)) {
    backzoneZones.add(m[1]);
  }
}

const backwardPath = path.join(tzRawDir, 'backward');
const backwardFilteredPath = path.join(tzRawDir, 'backward-filtered');
if (fs.existsSync(backwardPath)) {
  const filteredLines = fs
    .readFileSync(backwardPath, 'utf8')
    .split('\n')
    .filter((line) => {
      const m = line.match(/^Link\s+\S+\s+(\S+)/);
      return !(m && backzoneZones.has(m[1]));
    });
  fs.writeFileSync(backwardFilteredPath, filteredLines.join('\n'));
}

const zicInputs = [
  'africa',
  'antarctica',
  'asia',
  'australasia',
  'europe',
  'northamerica',
  'southamerica',
  'etcetera',
  'backzone',
  'backward-filtered',
]
  .map((f) => path.join(tzRawDir, f))
  .filter((f) => fs.existsSync(f));

execFileSync('/usr/sbin/zic', ['-b', 'fat', '-d', tzCompiledDir, ...zicInputs]);

// Parse POSIX TZ string like "EST5EDT,M3.2.0,M11.1.0" or "CET-1CEST,M3.5.0,M10.5.0/3"
function parsePosixOffsetSec(str) {
  // Note: POSIX sign is INVERTED relative to ISO UTC offset! ("EST5" means UTC-5, "CET-1" means UTC+1)
  const m = str.match(/^([+-]?)(\d+)(?::(\d+))?(?::(\d+))?$/);
  if (!m) return null;
  const sign = m[1] === '-' ? 1 : -1;
  const h = parseInt(m[2], 10);
  const min = parseInt(m[3] || '0', 10);
  const sec = parseInt(m[4] || '0', 10);
  return sign * (h * 3600 + min * 60 + sec);
}

function parseRuleTimeSec(str) {
  if (!str) return 2 * 3600;
  const m = str.match(/^([+-]?)(\d+)(?::(\d+))?(?::(\d+))?$/);
  if (!m) return 2 * 3600;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (parseInt(m[2], 10) * 3600 + parseInt(m[3] || '0', 10) * 60 + parseInt(m[4] || '0', 10));
}

function nthWeekdayUtcSec(year, month, week, dow, timeSec, wallOffsetSec) {
  // month: 1..12, week: 1..5 (5 = last occurrence in month), dow: 0=Sun..6=Sat
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let day;
  if (week === 5) {
    const lastDow = new Date(Date.UTC(year, month - 1, daysInMonth)).getUTCDay();
    const diff = (lastDow - dow + 7) % 7;
    day = daysInMonth - diff;
  } else {
    const firstDow = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const diff = (dow - firstDow + 7) % 7;
    day = 1 + diff + (week - 1) * 7;
  }
  const midnightUtcSec = Math.floor(Date.UTC(year, month - 1, day) / 1000);
  return midnightUtcSec + timeSec - wallOffsetSec;
}

function expandPosixFooter(footer, lastTransitionTs, endYear = 2099) {
  const f = footer.trim();
  if (!f || !f.includes(',')) return [];
  const parts = f.split(',');
  if (parts.length !== 3) return [];

  const tzPart = parts[0];
  const mTz = tzPart.match(/^(?:<[^>]+>|[A-Za-z]+)([+-]?\d+(?::\d+){0,2})(?:<[^>]+>|[A-Za-z]+)([+-]?\d+(?::\d+){0,2})?$/);
  if (!mTz) return [];

  const stdOffSec = parsePosixOffsetSec(mTz[1]);
  if (stdOffSec === null) return [];
  const dstOffSec = mTz[2] ? parsePosixOffsetSec(mTz[2]) : stdOffSec + 3600;
  if (dstOffSec === null) return [];

  const mStart = parts[1].match(/^M(\d+)\.(\d+)\.(\d+)(?:\/(.+))?$/);
  const mEnd = parts[2].match(/^M(\d+)\.(\d+)\.(\d+)(?:\/(.+))?$/);
  if (!mStart || !mEnd) return [];

  const sM = parseInt(mStart[1], 10), sW = parseInt(mStart[2], 10), sD = parseInt(mStart[3], 10);
  const sTime = parseRuleTimeSec(mStart[4]);
  const eM = parseInt(mEnd[1], 10), eW = parseInt(mEnd[2], 10), eD = parseInt(mEnd[3], 10);
  const eTime = parseRuleTimeSec(mEnd[4]);

  const startYear = lastTransitionTs > 0
    ? new Date(lastTransitionTs * 1000).getUTCFullYear()
    : 2037;

  const extra = [];
  for (let y = startYear; y <= endYear; y++) {
    const tStart = nthWeekdayUtcSec(y, sM, sW, sD, sTime, stdOffSec);
    const tEnd = nthWeekdayUtcSec(y, eM, eW, eD, eTime, dstOffSec);
    const pair = [
      { ts: tStart, offSec: dstOffSec, dst: 1 },
      { ts: tEnd, offSec: stdOffSec, dst: 0 },
    ].sort((a, b) => a.ts - b.ts);
    for (const item of pair) {
      if (item.ts > lastTransitionTs + 3600) {
        extra.push(item);
      }
    }
  }
  return extra;
}

function parseTzif(buf) {
  if (buf.subarray(0, 4).toString('ascii') !== 'TZif') return null;
  const ver = buf[4];
  let off = 20;
  const tzh_ttisutcnt = buf.readUInt32BE(off); off += 4;
  const tzh_ttisstdcnt = buf.readUInt32BE(off); off += 4;
  const tzh_leapcnt = buf.readUInt32BE(off); off += 4;
  const tzh_timecnt = buf.readUInt32BE(off); off += 4;
  const tzh_typecnt = buf.readUInt32BE(off); off += 4;
  const tzh_charcnt = buf.readUInt32BE(off); off += 4;

  const use64 = ver === 0x32 || ver === 0x33 || ver === 0x34;
  let timecnt = tzh_timecnt;
  let typecnt = tzh_typecnt;
  let charcnt = tzh_charcnt;
  let leapcnt = tzh_leapcnt;
  let stdcnt = tzh_ttisstdcnt;
  let utcnt = tzh_ttisutcnt;

  if (use64) {
    off += tzh_timecnt * 5 + tzh_typecnt * 6 + tzh_charcnt + tzh_leapcnt * 8 + tzh_ttisstdcnt + tzh_ttisutcnt;
    if (buf.subarray(off, off + 4).toString('ascii') !== 'TZif') return null;
    off += 20;
    utcnt = buf.readUInt32BE(off); off += 4;
    stdcnt = buf.readUInt32BE(off); off += 4;
    leapcnt = buf.readUInt32BE(off); off += 4;
    timecnt = buf.readUInt32BE(off); off += 4;
    typecnt = buf.readUInt32BE(off); off += 4;
    charcnt = buf.readUInt32BE(off); off += 4;
  }

  const times = [];
  for (let i = 0; i < timecnt; i++) {
    if (use64) {
      times.push(Number(buf.readBigInt64BE(off)));
      off += 8;
    } else {
      times.push(buf.readInt32BE(off));
      off += 4;
    }
  }

  const typeIdx = [];
  for (let i = 0; i < timecnt; i++) {
    typeIdx.push(buf[off++]);
  }

  const types = [];
  for (let i = 0; i < typecnt; i++) {
    const gmtoffSec = buf.readInt32BE(off); off += 4;
    const isdst = buf[off++];
    off += 1; // abbrind
    types.push([gmtoffSec, isdst]);
  }

  // Skip abbrs, leap seconds, std/ut indicators to reach POSIX TZ footer
  off += charcnt + leapcnt * (use64 ? 12 : 8) + stdcnt + utcnt;
  const footer = use64 && off < buf.length ? buf.subarray(off).toString('ascii').trim() : '';

  const MIN_TS = -5364662400; // 1800-01-01
  const MAX_TS = 4102444800; // 2100-01-01

  let initType = types[0] ?? [0, 0];
  const filteredTimes = [];
  const filteredOffsetsSec = [];
  const filteredDst = [];

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    const tp = types[typeIdx[i]] ?? initType;
    if (t < MIN_TS) {
      initType = tp;
      continue;
    }
    if (t > MAX_TS) break;
    filteredTimes.push(t);
    filteredOffsetsSec.push(tp[0]);
    filteredDst.push(tp[1]);
  }

  // Expand POSIX TZ footer transitions through 2099
  const lastTs = filteredTimes.length > 0 ? filteredTimes[filteredTimes.length - 1] : 0;
  const extra = expandPosixFooter(footer, lastTs, 2099);
  for (const e of extra) {
    if (e.ts <= MAX_TS) {
      filteredTimes.push(e.ts);
      filteredOffsetsSec.push(e.offSec);
      filteredDst.push(e.dst);
    }
  }

  const deltas = [];
  let prev = 0;
  for (const t of filteredTimes) {
    deltas.push(t - prev);
    prev = t;
  }

  return {
    i: initType, // [initOffsetSec, initIsDst]
    t: deltas,
    o: filteredOffsetsSec,
    d: filteredDst,
  };
}

const rawZones = new Map();
function walkTz(dir, prefix = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      walkTz(full, name);
    } else {
      const parsed = parseTzif(fs.readFileSync(full));
      if (parsed) rawZones.set(name, parsed);
    }
  }
}
walkTz(tzCompiledDir);

// Prefer official zone1970.tab canonical names over deprecated aliases (e.g. Europe/Kyiv > Europe/Kiev, Europe/Berlin > Arctic/Longyearbyen)
const sigToCanonical = new Map();
const zones = {};
const aliases = {};
const sortedNames = Array.from(rawZones.keys()).sort((a, b) => {
  const a1970 = canonicalZone1970.has(a) ? 0 : 1;
  const b1970 = canonicalZone1970.has(b) ? 0 : 1;
  if (a1970 !== b1970) return a1970 - b1970;
  const aSlash = a.includes('/') ? 0 : 1;
  const bSlash = b.includes('/') ? 0 : 1;
  if (aSlash !== bSlash) return aSlash - bSlash;
  return a.localeCompare(b);
});

for (const name of sortedNames) {
  const data = rawZones.get(name);
  const sig = JSON.stringify(data);
  const existing = sigToCanonical.get(sig);
  if (existing) {
    aliases[name] = existing;
  } else {
    sigToCanonical.set(sig, name);
    zones[name] = data;
  }
}

const tzPayload = { version: tzVersion, unit: 'seconds', zones, aliases };
const tzJson = Buffer.from(JSON.stringify(tzPayload), 'utf8');
const tzGz = zlib.gzipSync(tzJson, { level: 9 });
fs.writeFileSync(path.join(OUT_DIR, 'tz-transitions.json.gz'), tzGz);
console.log(
  `Built tz-transitions.json.gz (${tzVersion}, POSIX->2099, sec-exact LMT): ${Object.keys(zones).length} canonical zones + ${Object.keys(aliases).length} aliases | ${(tzGz.length / 1024).toFixed(1)} KB gzip`,
);

// ============================================================
// PART 2: GeoNames cities5000 + official alternateNamesV2 (ru + historic aliases)
// ============================================================
const cities5000Txt = path.join(SRC_DIR, 'cities5000.txt');
if (!fs.existsSync(cities5000Txt)) {
  execFileSync('unzip', ['-o', path.join(SRC_DIR, 'cities5000.zip'), '-d', SRC_DIR]);
}

const EXTENDED_5K_COUNTRIES = new Set([
  'RU', 'BY', 'UA', 'KZ', 'UZ', 'AM', 'GE', 'AZ', 'KG', 'TJ', 'MD', 'IN',
]);

// Guaranteed historic/common aliases for USSR & India
const GUARANTEED_ALIASES = {
  '498817': ['Ленинград', 'Петроград', 'Leningrad'],
  '1486209': ['Свердловск', 'Sverdlovsk'],
  '499099': ['Куйбышев', 'Kuybyshev'],
  '520555': ['Горький', 'Gorky'],
  '480060': ['Калинин', 'Kalinin'],
  '472757': ['Сталинград', 'Царицын', 'Stalingrad'],
  '1526384': ['Алма-Ата', 'Alma-Ata'],
  '1526273': ['Нур-Султан', 'Целиноград', 'Акмола'],
  '1528675': ['Фрунзе', 'Frunze'],
  '709930': ['Днепропетровск', 'Dnepropetrovsk'],
  '554234': ['Кёнигсберг', 'Konigsberg'],
  '548408': ['Орджоникидзе'],
  '540075': ['Загорск'],
  '1275339': ['Бомбей', 'Bombay'],
  '1264527': ['Мадрас', 'Madras'],
  '1275004': ['Калькутта', 'Calcutta'],
  '1277333': ['Бангалор', 'Bangalore'],
  '1278994': ['Аллахабад', 'Allahabad', 'Праяградж'],
};

const rawCityMap = new Map();
for (const line of fs.readFileSync(cities5000Txt, 'utf8').split('\n')) {
  if (!line) continue;
  const cols = line.split('\t');
  if (cols.length < 18) continue;
  const featureCode = cols[7];
  // Filter out city districts/suburbs (PPLX)
  if (featureCode === 'PPLX') continue;

  const country = cols[8];
  const pop = parseInt(cols[14], 10) || 0;
  if (pop < 15000 && !EXTENDED_5K_COUNTRIES.has(country)) continue;

  const geonameId = cols[0];
  const nameEn = cols[1];
  const lat = Math.round(parseFloat(cols[4]) * 10000) / 10000;
  const lon = Math.round(parseFloat(cols[5]) * 10000) / 10000;
  const tz = cols[17];
  if (!tz || Number.isNaN(lat) || Number.isNaN(lon)) continue;

  rawCityMap.set(geonameId, {
    geonameId,
    nameEn,
    country,
    lat,
    lon,
    tz,
    pop,
    ruCandidates: [],
    aliases: new Set(GUARANTEED_ALIASES[geonameId] ?? []),
  });
}

console.log(`Selected ${rawCityMap.size} cities from cities5000 (filtered PPLX). Streaming alternateNamesV2.zip...`);

// Stream alternateNamesV2.txt directly out of zip without extracting 700MB to disk
await new Promise((resolve, reject) => {
  const unzip = spawn('unzip', ['-p', path.join(SRC_DIR, 'alternateNamesV2.zip'), 'alternateNamesV2.txt'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const rl = readline.createInterface({ input: unzip.stdout, crlfDelay: Infinity });
  rl.on('line', (line) => {
    const cols = line.split('\t');
    const gid = cols[1];
    const entry = rawCityMap.get(gid);
    if (!entry) return;
    const lang = cols[2];
    const name = cols[3];
    if (!name || name.length < 2 || name.length > 60) return;
    const isPreferred = cols[4] === '1';
    const isShort = cols[5] === '1';
    const isColloquial = cols[6] === '1';
    const isHistoric = cols[7] === '1';

    if (lang === 'ru') {
      if (!/[А-ЯЁа-яё]/.test(name)) return; // ignore Latin transliterations mistagged as 'ru'
      if (isHistoric) {
        entry.aliases.add(name);
      } else {
        entry.ruCandidates.push({ name, isPreferred, isShort, isColloquial });
      }
    } else if (lang === 'en' && isHistoric && entry.pop >= 200000) {
      entry.aliases.add(name);
    }
  });
  rl.on('close', resolve);
  unzip.on('error', reject);
});

const tzIndexMap = new Map();
const tzList = [];
function getTzIdx(tz) {
  let idx = tzIndexMap.get(tz);
  if (idx === undefined) {
    idx = tzList.length;
    tzList.push(tz);
    tzIndexMap.set(tz, idx);
  }
  return idx;
}

const cities = [];
for (const entry of rawCityMap.values()) {
  let nameRu = '';
  if (entry.ruCandidates.length > 0) {
    entry.ruCandidates.sort((a, b) => {
      const score = (c) =>
        (c.isPreferred ? 10 : 0) - (c.isColloquial ? 5 : 0) - (c.isShort ? 2 : 0);
      return score(b) - score(a);
    });
    nameRu = entry.ruCandidates[0].name;
  }

  // Keep only distinct aliases (up to 4) not duplicating primary names
  const aliasList = Array.from(entry.aliases)
    .filter((a) => a !== nameRu && a !== entry.nameEn)
    .slice(0, 4);

  const tzIdx = getTzIdx(entry.tz);
  // Tuple: [nameRu, nameEn, country, lat, lon, tzIdx, pop, aliasesStr (pipe-separated, omitted if empty)]
  if (aliasList.length > 0) {
    cities.push([nameRu, entry.nameEn, entry.country, entry.lat, entry.lon, tzIdx, entry.pop, aliasList.join('|')]);
  } else {
    cities.push([nameRu, entry.nameEn, entry.country, entry.lat, entry.lon, tzIdx, entry.pop]);
  }
}

cities.sort((a, b) => b[6] - a[6]);

const citiesPayload = { tzs: tzList, cities };
const citiesJson = Buffer.from(JSON.stringify(citiesPayload), 'utf8');
const citiesGz = zlib.gzipSync(citiesJson, { level: 9 });
fs.writeFileSync(path.join(OUT_DIR, 'cities.json.gz'), citiesGz);

console.log(
  `Built cities.json.gz: ${cities.length} cities (${cities.filter((c) => c[0]).length} with official RU name, ${cities.filter((c) => c[7]).length} with historic aliases) | ${(citiesGz.length / 1024).toFixed(1)} KB gzip`,
);

// Spot-check previously broken Russian cities!
const spotChecks = ['Тюмень', 'Тверь', 'Астрахань', 'Ставрополь', 'Норильск', 'Новокузнецк', 'Улан-Удэ', 'Череповец', 'Благовещенск', 'Нальчик'];
const foundSpot = spotChecks.map((target) => {
  const hit = cities.find((c) => c[0] === target);
  return `${target}:${hit ? 'OK' : 'MISSING'}`;
});
console.log('RU spot checks:', foundSpot.join(' | '));
