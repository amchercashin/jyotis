#!/usr/bin/env node
/**
 * Builds two compact, offline-ready datasets for @jyotish/geo:
 * 1. packages/geo/data/tz-transitions.json.gz — full IANA tzdata compiled WITH backzone (~70-100 KB gzip)
 * 2. packages/geo/data/cities.json.gz         — unified GeoNames cities15000 (RU/EN) (~1.1-1.5 MB gzip)
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../../..');
const SRC_DIR = path.join(ROOT, '.tools/geo-src');
const OUT_DIR = path.resolve(__dirname, '../data');

fs.mkdirSync(OUT_DIR, { recursive: true });

// ============================================================
// PART 1: Compile official IANA tzdata WITH backzone via zic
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

// Compile primary regions + backward + backzone (preserves pre-1970 history!)
const primaryRegions = [
  'africa',
  'antarctica',
  'asia',
  'australasia',
  'europe',
  'northamerica',
  'southamerica',
  'etcetera',
  'backward',
  'backzone',
];

// Combine primary regions + backzone (PACKRATDATA=backzone) + non-conflicting backward links in ONE zic call
const backzonePath = path.join(tzRawDir, 'backzone');
const backzoneZones = new Set();
if (fs.existsSync(backzonePath)) {
  const backzoneText = fs.readFileSync(backzonePath, 'utf8');
  for (const match of backzoneText.matchAll(/^Zone\s+(\S+)/gm)) {
    backzoneZones.add(match[1]);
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

  // Skip v1 data block to read 64-bit v2/v3 block if available
  const use64 = ver === 0x32 || ver === 0x33 || ver === 0x34;
  let timecnt = tzh_timecnt;
  let typecnt = tzh_typecnt;

  if (use64) {
    off += tzh_timecnt * 5 + tzh_typecnt * 6 + tzh_charcnt + tzh_leapcnt * 8 + tzh_ttisstdcnt + tzh_ttisutcnt;
    if (buf.subarray(off, off + 4).toString('ascii') !== 'TZif') return null;
    off += 20;
    off += 12; // skip utcnt, stdcnt, leapcnt
    timecnt = buf.readUInt32BE(off); off += 4;
    typecnt = buf.readUInt32BE(off); off += 4;
    off += 4; // charcnt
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
    types.push([Math.round(gmtoffSec / 60), isdst]);
  }

  // Filter extreme distant-past/future sentinel timestamps (< 1800 or > 2100)
  const MIN_TS = -5364662400; // 1800-01-01
  const MAX_TS = 4102444800; // 2100-01-01

  let initType = types[0] ?? [0, 0];
  const filteredTimes = [];
  const filteredOffsets = [];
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
    filteredOffsets.push(tp[0]);
    filteredDst.push(tp[1]);
  }

  // Delta-encode timestamps for high compression
  const deltas = [];
  let prev = 0;
  for (const t of filteredTimes) {
    deltas.push(t - prev);
    prev = t;
  }

  return {
    i: initType, // [initOffsetMin, initIsDst]
    t: deltas,
    o: filteredOffsets,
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

// Deduplicate identical transition tables into canonical zones + aliases
const sigToCanonical = new Map();
const zones = {};
const aliases = {};
const sortedNames = Array.from(rawZones.keys()).sort((a, b) => {
  // Prefer canonical Continent/City names over legacy short aliases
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

const tzPayload = { version: tzVersion, zones, aliases };
const tzJson = Buffer.from(JSON.stringify(tzPayload), 'utf8');
const tzGz = zlib.gzipSync(tzJson, { level: 9 });
fs.writeFileSync(path.join(OUT_DIR, 'tz-transitions.json.gz'), tzGz);
console.log(
  `Built tz-transitions.json.gz (${tzVersion}): ${Object.keys(zones).length} canonical zones + ${Object.keys(aliases).length} aliases | ${(tzGz.length / 1024).toFixed(1)} KB gzip`,
);

// ============================================================
// PART 2: Build unified GeoNames cities15000 (RU/EN) bundle
// ============================================================
const citiesTxt = path.join(SRC_DIR, 'cities15000.txt');
if (!fs.existsSync(citiesTxt)) {
  execFileSync('unzip', ['-o', path.join(SRC_DIR, 'cities15000.zip'), '-d', SRC_DIR]);
}

const CYR_TO_LAT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z',
  и: 'i', й: 'y', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r',
  с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch',
  ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

function translitRu(s) {
  let out = '';
  for (const ch of s.toLowerCase()) {
    out += CYR_TO_LAT[ch] ?? ch;
  }
  return out.replace(/[^a-z0-9]/g, '');
}

function diceSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const bigrams = (s) => {
    const m = new Map();
    for (let i = 0; i < s.length - 1; i++) {
      const bg = s.slice(i, i + 2);
      m.set(bg, (m.get(bg) ?? 0) + 1);
    }
    return m;
  };
  const ba = bigrams(a);
  const bb = bigrams(b);
  let inter = 0;
  for (const [k, v] of ba) {
    if (bb.has(k)) inter += Math.min(v, bb.get(k));
  }
  return (2 * inter) / Math.max(1, a.length - 1 + b.length - 1);
}

// Well-known exonyms where Russian name differs strongly from transliteration
const RU_OVERRIDES = {
  '524901': 'Москва',
  '498817': 'Санкт-Петербург',
  '1496747': 'Новосибирск',
  '1486209': 'Екатеринбург',
  '551487': 'Казань',
  '520555': 'Нижний Новгород',
  '1508291': 'Челябинск',
  '499099': 'Самара',
  '1496153': 'Омск',
  '501175': 'Ростов-на-Дону',
  '479561': 'Уфа',
  '1502026': 'Красноярск',
  '472045': 'Воронеж',
  '511196': 'Пермь',
  '472757': 'Волгоград',
  '542420': 'Краснодар',
  '524305': 'Мурманск',
  '1273294': 'Дели',
  '1261481': 'Нью-Дели',
  '1275339': 'Мумбаи',
  '1275004': 'Калькутта',
  '1277333': 'Бангалор',
  '1264527': 'Ченнаи',
  '5128581': 'Нью-Йорк',
  '2643743': 'Лондон',
  '2988507': 'Париж',
  '2950159': 'Берлин',
  '1850147': 'Токио',
  '2147714': 'Сидней',
  '703448': 'Киев',
  '625144': 'Минск',
  '1526384': 'Алматы',
  '1526273': 'Астана',
  '1512569': 'Ташкент',
  '611717': 'Тбилиси',
  '616052': 'Ереван',
  '587084': 'Баку',
};

const PURE_RU_RE = /^[А-ЯЁа-яё][А-ЯЁа-яё0-9\s\-']+$/;

function pickRussianName(geonameId, asciiName, altRaw) {
  if (RU_OVERRIDES[geonameId]) return RU_OVERRIDES[geonameId];
  if (!altRaw) return '';
  const target = asciiName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const candidates = altRaw
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s.length >= 2 && s.length <= 48 && PURE_RU_RE.test(s));
  if (candidates.length === 0) return '';

  let best = candidates[0];
  let bestScore = -1;
  for (const c of candidates) {
    // Penalize obvious adjectives/oblique forms or "г." prefixes
    let score = diceSimilarity(translitRu(c), target);
    if (c.startsWith('г ')) score -= 0.3;
    if (/[А-ЯЁ]/.test(c[0])) score += 0.05;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}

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

const rawLines = fs.readFileSync(citiesTxt, 'utf8').split('\n');
const cities = [];

for (const line of rawLines) {
  if (!line) continue;
  const cols = line.split('\t');
  if (cols.length < 18) continue;
  const geonameId = cols[0];
  const nameEn = cols[1];
  const asciiName = cols[2] || nameEn;
  const altNames = cols[3];
  const lat = Math.round(parseFloat(cols[4]) * 10000) / 10000;
  const lon = Math.round(parseFloat(cols[5]) * 10000) / 10000;
  const country = cols[8];
  const pop = parseInt(cols[14], 10) || 0;
  const tz = cols[17];
  if (!tz || Number.isNaN(lat) || Number.isNaN(lon)) continue;

  const nameRu = pickRussianName(geonameId, asciiName, altNames);
  const tzIdx = getTzIdx(tz);
  // Tuple: [nameRu ("" if none), nameEn, country, lat, lon, tzIdx, pop]
  cities.push([nameRu, nameEn, country, lat, lon, tzIdx, pop]);
}

// Sort by descending population so search naturally prioritizes major cities
cities.sort((a, b) => b[6] - a[6]);

const citiesPayload = { tzs: tzList, cities };
const citiesJson = Buffer.from(JSON.stringify(citiesPayload), 'utf8');
const citiesGz = zlib.gzipSync(citiesJson, { level: 9 });
fs.writeFileSync(path.join(OUT_DIR, 'cities.json.gz'), citiesGz);

console.log(
  `Built cities.json.gz: ${cities.length} cities (${cities.filter((c) => c[0]).length} with Cyrillic RU name) | ${(citiesGz.length / 1024).toFixed(1)} KB gzip`,
);
console.log(
  'Sample top RU cities:',
  cities
    .filter((c) => c[2] === 'RU')
    .slice(0, 10)
    .map((c) => `${c[0]} (${c[1]}, ${tzList[c[5]]})`)
    .join(', '),
);
