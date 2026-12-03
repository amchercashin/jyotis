#!/usr/bin/env node
/**
 * Builds two production-grade offline datasets for @jyotish/geo (v0.1.4):
 *
 * 1. packages/geo/data/tz-transitions.json.gz
 *    - Official IANA tzdata compiled WITH backzone (PACKRATDATA=backzone)
 *    - Combines binary TZif v2/v3 transitions + raw IANA Zone STDOFF definitions so every transition
 *      knows its EXACT stdOffset and dstSave (e.g. +60m regular DST, +120m double/war time, +30m Lord Howe)
 *    - Extracts alphabetic timezone abbreviations (LMT, MMT, MSK, MSD, IST, CET, CEST...) while filtering
 *      out tautological numeric abbreviations (+04, +05)
 *    - Expands POSIX TZ footer transitions through 2099
 *
 * 2. packages/geo/data/cities.json.gz
 *    - GeoNames cities1000 (RU/CIS >= 1k pop so all district centers/PGT work offline; India >= 5k; World >= 15k)
 *    - Filters out PPLX urban districts; maps GeoNames admin1Code -> ISO 3166-2 regionCode (e.g. RU-TA, RU-KO)
 *    - Validates single-zone Russian regions against canonical IANA zones
 *    - Streams official alternateNamesV2.zip for verified Cyrillic RU names & historic USSR/India aliases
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
// PART 1: IANA tzdata WITH backzone + raw STDOFF + abbrs + POSIX -> 2099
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

const sourceFiles = [
  'africa',
  'antarctica',
  'asia',
  'australasia',
  'europe',
  'northamerica',
  'southamerica',
  'etcetera',
  'backzone',
];

const zicInputs = [...sourceFiles, 'backward-filtered']
  .map((f) => path.join(tzRawDir, f))
  .filter((f) => fs.existsSync(f));

execFileSync('/usr/sbin/zic', ['-b', 'fat', '-d', tzCompiledDir, ...zicInputs]);

// --- Parse raw IANA Zone STDOFF intervals for exact stdOffset vs dstSave decomposition ---
const MONTH_MAP = {
  Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6,
  Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12,
};

function parseIanaSignedTimeSec(str) {
  const clean = str.trim();
  const m = clean.match(/^([+-]?)(\d+)(?::(\d+))?(?::(\d+))?(?:\.\d+)?$/);
  if (!m) return 0;
  const sign = m[1] === '-' ? -1 : 1;
  return sign * (parseInt(m[2], 10) * 3600 + parseInt(m[3] || '0', 10) * 60 + parseInt(m[4] || '0', 10));
}

function parseUntilUtcSec(tokens, stdOffSec) {
  if (!tokens || tokens.length === 0) return Infinity;
  const year = parseInt(tokens[0], 10);
  if (Number.isNaN(year)) return Infinity;
  const month = tokens[1] && MONTH_MAP[tokens[1].slice(0, 3)] ? MONTH_MAP[tokens[1].slice(0, 3)] : 1;
  let day = 1;
  if (tokens[2]) {
    const dm = tokens[2].match(/^(\d+)/);
    if (dm) day = parseInt(dm[1], 10);
  }
  let timeSec = 0;
  let suffix = 'w';
  if (tokens[3]) {
    const tm = tokens[3].match(/^([+-]?\d+(?::\d+){0,2})([usgwz]?)$/i);
    if (tm) {
      timeSec = parseIanaSignedTimeSec(tm[1]);
      suffix = (tm[2] || 'w').toLowerCase();
    }
  }
  const baseUtc = Math.floor(Date.UTC(year, month - 1, day) / 1000) + timeSec;
  if (suffix === 'u' || suffix === 'g' || suffix === 'z') return baseUtc;
  return baseUtc - stdOffSec;
}

/** @type {Map<string, { stdOffSec: number; untilUtcSec: number }[]>} */
const rawZoneStdoffs = new Map();
/** @type {Map<string, string>} */
const rawLinks = new Map();

for (const fname of sourceFiles.concat(['backward-filtered'])) {
  const full = path.join(tzRawDir, fname);
  if (!fs.existsSync(full)) continue;
  const lines = fs.readFileSync(full, 'utf8').split('\n');
  let currentZone = null;

  for (const rawLine of lines) {
    const noComment = rawLine.replace(/#.*$/, '').trimEnd();
    if (!noComment.trim()) {
      currentZone = null;
      continue;
    }

    if (/^Link\s+/.test(noComment)) {
      currentZone = null;
      const parts = noComment.trim().split(/\s+/);
      if (parts[1] && parts[2]) rawLinks.set(parts[2], parts[1]);
      continue;
    }

    if (/^Zone\s+/.test(noComment)) {
      const parts = noComment.trim().split(/\s+/);
      currentZone = parts[1];
      const stdOffSec = parseIanaSignedTimeSec(parts[2]);
      const untilTokens = parts.slice(5);
      const entry = { stdOffSec, untilUtcSec: parseUntilUtcSec(untilTokens, stdOffSec) };
      rawZoneStdoffs.set(currentZone, [entry]);
      if (untilTokens.length === 0) currentZone = null;
      continue;
    }

    if (currentZone && /^\s+/.test(noComment)) {
      const parts = noComment.trim().split(/\s+/);
      if (parts.length >= 3) {
        const stdOffSec = parseIanaSignedTimeSec(parts[0]);
        const untilTokens = parts.slice(3);
        const list = rawZoneStdoffs.get(currentZone);
        if (list) {
          list.push({ stdOffSec, untilUtcSec: parseUntilUtcSec(untilTokens, stdOffSec) });
        }
        if (untilTokens.length === 0) currentZone = null;
      }
      continue;
    }

    currentZone = null;
  }
}

function getZoneStdoffIntervals(zoneName) {
  let curr = zoneName;
  for (let hop = 0; hop < 8; hop++) {
    const found = rawZoneStdoffs.get(curr);
    if (found) return found;
    const next = rawLinks.get(curr);
    if (!next) break;
    curr = next;
  }
  return null;
}

function lookupStdOffSec(intervals, ts, totalOffSec, isDst) {
  if (!isDst) return totalOffSec;
  if (!intervals || intervals.length === 0) return totalOffSec - 3600;
  // Probe slightly inside the interval (+3600s) to avoid wall-clock boundary jitter around UNTIL
  const probe = ts + 3600;
  for (const seg of intervals) {
    if (probe < seg.untilUtcSec) {
      const diff = totalOffSec - seg.stdOffSec;
      // Sanity: valid DST save is typically 15m..180m (allow negative only if non-zero)
      if (diff !== 0 && Math.abs(diff) <= 3 * 3600) {
        return seg.stdOffSec;
      }
    }
  }
  return totalOffSec - 3600;
}

// Keep only human-readable alphabetic abbreviations (LMT, MMT, MSK, MSD, IST, CET, CEST, EST, EDT...)
// Filter out tautological numeric abbreviations like "+04", "-03", "+0630"
function cleanAbbr(raw) {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/^<|>$/g, '');
  if (/^[+-]?\d{1,4}$/.test(trimmed)) return '';
  return trimmed;
}

const abbrList = [''];
const abbrMap = new Map([['', 0]]);
function getAbbrIdx(raw) {
  const clean = cleanAbbr(raw);
  let idx = abbrMap.get(clean);
  if (idx === undefined) {
    idx = abbrList.length;
    abbrList.push(clean);
    abbrMap.set(clean, idx);
  }
  return idx;
}

function parsePosixOffsetSec(str) {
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
  const mTz = tzPart.match(/^(<[^>]+>|[A-Za-z]+)([+-]?\d+(?::\d+){0,2})(<[^>]+>|[A-Za-z]+)([+-]?\d+(?::\d+){0,2})?$/);
  if (!mTz) return [];

  const stdAbbr = cleanAbbr(mTz[1]);
  const stdOffSec = parsePosixOffsetSec(mTz[2]);
  if (stdOffSec === null) return [];
  const dstAbbr = cleanAbbr(mTz[3]);
  const dstOffSec = mTz[4] ? parsePosixOffsetSec(mTz[4]) : stdOffSec + 3600;
  if (dstOffSec === null) return [];
  const dstSaveMin = Math.round((dstOffSec - stdOffSec) / 60);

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
      { ts: tStart, offSec: dstOffSec, dstSaveMin, abbr: dstAbbr },
      { ts: tEnd, offSec: stdOffSec, dstSaveMin: 0, abbr: stdAbbr },
    ].sort((a, b) => a.ts - b.ts);
    for (const item of pair) {
      if (item.ts > lastTransitionTs + 3600) {
        extra.push(item);
      }
    }
  }
  return extra;
}

function parseTzif(buf, zoneName) {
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

  const rawTypes = [];
  for (let i = 0; i < typecnt; i++) {
    const gmtoffSec = buf.readInt32BE(off); off += 4;
    const isdst = buf[off++];
    const abbrind = buf[off++];
    rawTypes.push({ gmtoffSec, isdst, abbrind });
  }

  const abbrBuf = buf.subarray(off, off + charcnt);
  function readAbbr(idx) {
    let end = idx;
    while (end < abbrBuf.length && abbrBuf[end] !== 0) end++;
    return abbrBuf.subarray(idx, end).toString('ascii');
  }

  const types = rawTypes.map((tp) => ({
    gmtoffSec: tp.gmtoffSec,
    isdst: tp.isdst,
    abbr: readAbbr(tp.abbrind),
  }));

  off += charcnt + leapcnt * (use64 ? 12 : 8) + stdcnt + utcnt;
  const footer = use64 && off < buf.length ? buf.subarray(off).toString('ascii').trim() : '';

  const MIN_TS = -5364662400; // 1800-01-01
  const MAX_TS = 4102444800; // 2100-01-01
  const stdIntervals = getZoneStdoffIntervals(zoneName);

  const computeSaveMin = (ts, tp) => {
    if (!tp.isdst) return 0;
    const stdOff = lookupStdOffSec(stdIntervals, ts, tp.gmtoffSec, tp.isdst);
    const saveMin = Math.round((tp.gmtoffSec - stdOff) / 60);
    return saveMin !== 0 ? saveMin : 60;
  };

  let initTp = types[0] ?? { gmtoffSec: 0, isdst: 0, abbr: '' };
  let initSaveMin = computeSaveMin(MIN_TS - 86400, initTp);
  const filteredTimes = [];
  const filteredOffsetsSec = [];
  const filteredDstSaveMin = [];
  const filteredAbbrIdx = [];

  for (let i = 0; i < times.length; i++) {
    const t = times[i];
    const tp = types[typeIdx[i]] ?? initTp;
    if (t < MIN_TS) {
      initTp = tp;
      initSaveMin = computeSaveMin(t, tp);
      continue;
    }
    if (t > MAX_TS) break;
    filteredTimes.push(t);
    filteredOffsetsSec.push(tp.gmtoffSec);
    filteredDstSaveMin.push(computeSaveMin(t, tp));
    filteredAbbrIdx.push(getAbbrIdx(tp.abbr));
  }

  const lastTs = filteredTimes.length > 0 ? filteredTimes[filteredTimes.length - 1] : 0;
  const extra = expandPosixFooter(footer, lastTs, 2099);
  for (const e of extra) {
    if (e.ts <= MAX_TS) {
      filteredTimes.push(e.ts);
      filteredOffsetsSec.push(e.offSec);
      filteredDstSaveMin.push(e.dstSaveMin);
      filteredAbbrIdx.push(getAbbrIdx(e.abbr));
    }
  }

  const deltas = [];
  let prev = 0;
  for (const t of filteredTimes) {
    deltas.push(t - prev);
    prev = t;
  }

  return {
    i: [initTp.gmtoffSec, initSaveMin, getAbbrIdx(initTp.abbr)],
    t: deltas,
    o: filteredOffsetsSec,
    d: filteredDstSaveMin, // 0 = std, 60 = +1h DST, 120 = +2h double/war, 30 = +30m (Lord Howe), etc.
    a: filteredAbbrIdx,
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
      const parsed = parseTzif(fs.readFileSync(full), name);
      if (parsed) rawZones.set(name, parsed);
    }
  }
}
walkTz(tzCompiledDir);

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

const tzPayload = {
  version: tzVersion,
  format: 'v2-stdoff-abbr',
  unit: 'seconds',
  abbrs: abbrList,
  zones,
  aliases,
};
const tzJson = Buffer.from(JSON.stringify(tzPayload), 'utf8');
const tzGz = zlib.gzipSync(tzJson, { level: 9 });
fs.writeFileSync(path.join(OUT_DIR, 'tz-transitions.json.gz'), tzGz);
console.log(
  `Built tz-transitions.json.gz (${tzVersion}, v2-stdoff-abbr, POSIX->2099): ${Object.keys(zones).length} canonical zones + ${Object.keys(aliases).length} aliases + ${abbrList.length} abbrs | ${(tzGz.length / 1024).toFixed(1)} KB gzip`,
);

// ============================================================
// PART 2: GeoNames cities1000 (RU/CIS >= 1k, India >= 5k, World >= 15k) + ISO 3166-2 regions
// ============================================================
const cities1000Txt = path.join(SRC_DIR, 'cities1000.txt');
if (!fs.existsSync(cities1000Txt)) {
  execFileSync('unzip', ['-o', path.join(SRC_DIR, 'cities1000.zip'), '-d', SRC_DIR]);
}

const RU_CIS_1K_COUNTRIES = new Set([
  'RU', 'BY', 'UA', 'KZ', 'UZ', 'AM', 'GE', 'AZ', 'KG', 'TJ', 'MD', 'TM',
]);
const INDIA_5K_COUNTRIES = new Set(['IN']);

// Complete verified mapping of all 83 GeoNames RU admin1 codes -> ISO 3166-2 codes
const GEONAMES_RU_ADMIN1_TO_ISO = {
  '01': 'RU-AD', '03': 'RU-AL', '04': 'RU-ALT', '05': 'RU-AMU', '06': 'RU-ARK',
  '07': 'RU-AST', '08': 'RU-BA', '09': 'RU-BEL', '10': 'RU-BRY', '11': 'RU-BU',
  '12': 'RU-CE', '13': 'RU-CHE', '15': 'RU-CHU', '16': 'RU-CU', '17': 'RU-DA',
  '19': 'RU-IN', '20': 'RU-IRK', '21': 'RU-IVA', '22': 'RU-KB', '23': 'RU-KGD',
  '24': 'RU-KL', '25': 'RU-KLU', '27': 'RU-KC', '28': 'RU-KR', '29': 'RU-KEM',
  '30': 'RU-KHA', '31': 'RU-KK', '32': 'RU-KHM', '33': 'RU-KIR', '34': 'RU-KO',
  '37': 'RU-KOS', '38': 'RU-KDA', '40': 'RU-KGN', '41': 'RU-KRS', '42': 'RU-LEN',
  '43': 'RU-LIP', '44': 'RU-MAG', '45': 'RU-ME', '46': 'RU-MO', '47': 'RU-MOS',
  '48': 'RU-MOW', '49': 'RU-MUR', '50': 'RU-NEN', '51': 'RU-NIZ', '52': 'RU-NGR',
  '53': 'RU-NVS', '54': 'RU-OMS', '55': 'RU-ORE', '56': 'RU-ORL', '57': 'RU-PNZ',
  '59': 'RU-PRI', '60': 'RU-PSK', '61': 'RU-ROS', '62': 'RU-RYA', '63': 'RU-SA',
  '64': 'RU-SAK', '65': 'RU-SAM', '66': 'RU-SPE', '67': 'RU-SAR', '68': 'RU-SE',
  '69': 'RU-SMO', '70': 'RU-STA', '71': 'RU-SVE', '72': 'RU-TAM', '73': 'RU-TA',
  '75': 'RU-TOM', '76': 'RU-TUL', '77': 'RU-TVE', '78': 'RU-TYU', '79': 'RU-TY',
  '80': 'RU-UD', '81': 'RU-ULY', '83': 'RU-VLA', '84': 'RU-VGG', '85': 'RU-VLG',
  '86': 'RU-VOR', '87': 'RU-YAN', '88': 'RU-YAR', '89': 'RU-YEV', '90': 'RU-PER',
  '91': 'RU-KYA', '92': 'RU-KAM', '93': 'RU-ZAB',
};

// Canonical single-timezone mapping for 81 single-zone Russian subjects (corrects occasional GeoNames border glitches!)
// Excludes multi-zone subjects: RU-SA (Yakutia), RU-SAK (Sakhalin/Kurils)
const SINGLE_ZONE_RU_ISO_TO_IANA = {
  'RU-KGD': 'Europe/Kaliningrad',
  'RU-AD': 'Europe/Moscow', 'RU-ARK': 'Europe/Moscow', 'RU-BEL': 'Europe/Moscow',
  'RU-BRY': 'Europe/Moscow', 'RU-CE': 'Europe/Moscow', 'RU-CU': 'Europe/Moscow',
  'RU-DA': 'Europe/Moscow', 'RU-IN': 'Europe/Moscow', 'RU-IVA': 'Europe/Moscow',
  'RU-KB': 'Europe/Moscow', 'RU-KC': 'Europe/Moscow', 'RU-KDA': 'Europe/Moscow',
  'RU-KL': 'Europe/Moscow', 'RU-KLU': 'Europe/Moscow', 'RU-KO': 'Europe/Moscow',
  'RU-KOS': 'Europe/Moscow', 'RU-KR': 'Europe/Moscow', 'RU-KRS': 'Europe/Moscow',
  'RU-LEN': 'Europe/Moscow', 'RU-LIP': 'Europe/Moscow', 'RU-ME': 'Europe/Moscow',
  'RU-MO': 'Europe/Moscow', 'RU-MOS': 'Europe/Moscow', 'RU-MOW': 'Europe/Moscow',
  'RU-MUR': 'Europe/Moscow', 'RU-NEN': 'Europe/Moscow', 'RU-NGR': 'Europe/Moscow',
  'RU-NIZ': 'Europe/Moscow', 'RU-ORL': 'Europe/Moscow', 'RU-PNZ': 'Europe/Moscow',
  'RU-PSK': 'Europe/Moscow', 'RU-ROS': 'Europe/Moscow', 'RU-RYA': 'Europe/Moscow',
  'RU-SE': 'Europe/Moscow', 'RU-SMO': 'Europe/Moscow', 'RU-SPE': 'Europe/Moscow',
  'RU-STA': 'Europe/Moscow', 'RU-TA': 'Europe/Moscow', 'RU-TAM': 'Europe/Moscow',
  'RU-TUL': 'Europe/Moscow', 'RU-TVE': 'Europe/Moscow', 'RU-VLA': 'Europe/Moscow',
  'RU-VLG': 'Europe/Moscow', 'RU-VOR': 'Europe/Moscow', 'RU-YAR': 'Europe/Moscow',
  'RU-KIR': 'Europe/Kirov',
  'RU-VGG': 'Europe/Volgograd',
  'RU-AST': 'Europe/Astrakhan',
  'RU-SAM': 'Europe/Samara',
  'RU-UD': 'Europe/Samara',
  'RU-SAR': 'Europe/Saratov',
  'RU-ULY': 'Europe/Ulyanovsk',
  'RU-BA': 'Asia/Yekaterinburg', 'RU-CHE': 'Asia/Yekaterinburg',
  'RU-KGN': 'Asia/Yekaterinburg', 'RU-KHM': 'Asia/Yekaterinburg',
  'RU-ORE': 'Asia/Yekaterinburg', 'RU-PER': 'Asia/Yekaterinburg',
  'RU-SVE': 'Asia/Yekaterinburg', 'RU-TYU': 'Asia/Yekaterinburg',
  'RU-YAN': 'Asia/Yekaterinburg',
  'RU-OMS': 'Asia/Omsk',
  'RU-NVS': 'Asia/Novosibirsk',
  'RU-AL': 'Asia/Barnaul', 'RU-ALT': 'Asia/Barnaul',
  'RU-TOM': 'Asia/Tomsk',
  'RU-KEM': 'Asia/Novokuznetsk',
  'RU-KK': 'Asia/Krasnoyarsk', 'RU-KYA': 'Asia/Krasnoyarsk', 'RU-TY': 'Asia/Krasnoyarsk',
  'RU-BU': 'Asia/Irkutsk', 'RU-IRK': 'Asia/Irkutsk',
  'RU-ZAB': 'Asia/Chita',
  'RU-AMU': 'Asia/Yakutsk',
  'RU-KHA': 'Asia/Vladivostok', 'RU-PRI': 'Asia/Vladivostok', 'RU-YEV': 'Asia/Vladivostok',
  'RU-MAG': 'Asia/Magadan',
  'RU-KAM': 'Asia/Kamchatka',
  'RU-CHU': 'Asia/Anadyr',
};

const GEONAMES_IN_ADMIN1_TO_ISO = {
  '16': 'IN-MH', // Maharashtra (Mumbai / Bombay)
  '28': 'IN-WB', // West Bengal (Kolkata / Calcutta)
};

const GEONAMES_CN_ADMIN1_TO_ISO = {
  '05': 'CN-JL', // Jilin
  '06': 'CN-QH', // Qinghai
  '08': 'CN-HL', // Heilongjiang (Harbin)
  '13': 'CN-XJ', // Xinjiang (Urumqi / Kashgar)
  '14': 'CN-XZ', // Tibet (Xizang)
  '15': 'CN-GS', // Gansu
  '32': 'CN-SC', // Sichuan
  '33': 'CN-CQ', // Chongqing
};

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
  '491422': ['Жданов', 'Мариуполь'],
  '1275339': ['Бомбей', 'Bombay'],
  '1264527': ['Мадрас', 'Madras'],
  '1275004': ['Калькутта', 'Calcutta'],
  '1277333': ['Бангалор', 'Bangalore'],
  '1278994': ['Аллахабад', 'Allahabad', 'Праяградж'],
};

const rawCityMap = new Map();
let correctedBorderTzs = 0;

for (const line of fs.readFileSync(cities1000Txt, 'utf8').split('\n')) {
  if (!line) continue;
  const cols = line.split('\t');
  if (cols.length < 18) continue;
  const featureCode = cols[7];
  if (featureCode === 'PPLX') continue;

  const country = cols[8];
  const pop = parseInt(cols[14], 10) || 0;
  const keep =
    (RU_CIS_1K_COUNTRIES.has(country) && pop >= 1000) ||
    (INDIA_5K_COUNTRIES.has(country) && pop >= 5000) ||
    pop >= 15000;
  if (!keep) continue;

  const geonameId = cols[0];
  const nameEn = cols[1];
  const lat = Math.round(parseFloat(cols[4]) * 10000) / 10000;
  const lon = Math.round(parseFloat(cols[5]) * 10000) / 10000;
  const admin1 = cols[10] || '';
  let tz = cols[17];
  if (!tz || Number.isNaN(lat) || Number.isNaN(lon)) continue;

  let regionCode = '';
  if (country === 'RU') {
    regionCode = GEONAMES_RU_ADMIN1_TO_ISO[admin1] ?? '';
    const canonicalTz = SINGLE_ZONE_RU_ISO_TO_IANA[regionCode];
    if (canonicalTz && tz !== canonicalTz) {
      tz = canonicalTz;
      correctedBorderTzs++;
    }
  } else if (country === 'US' && admin1 && /^[A-Z]{2}$/.test(admin1)) {
    regionCode = `US-${admin1}`;
  } else if (country === 'IN' && admin1) {
    regionCode = GEONAMES_IN_ADMIN1_TO_ISO[admin1] ?? `IN-${admin1}`;
  } else if (country === 'CN' && admin1) {
    regionCode = GEONAMES_CN_ADMIN1_TO_ISO[admin1] ?? '';
  }

  rawCityMap.set(geonameId, {
    geonameId,
    nameEn,
    country,
    regionCode,
    lat,
    lon,
    tz,
    pop,
    ruCandidates: [],
    aliases: new Set(GUARANTEED_ALIASES[geonameId] ?? []),
  });
}

console.log(
  `Selected ${rawCityMap.size} cities from cities1000 (corrected ${correctedBorderTzs} border-zone RU cities). Streaming alternateNamesV2.zip...`,
);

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
      if (!/[А-ЯЁа-яё]/.test(name)) return;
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

const regIndexMap = new Map([['', 0]]);
const regList = [''];
function getRegIdx(rc) {
  let idx = regIndexMap.get(rc);
  if (idx === undefined) {
    idx = regList.length;
    regList.push(rc);
    regIndexMap.set(rc, idx);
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

  const aliasList = Array.from(entry.aliases)
    .filter((a) => a !== nameRu && a !== entry.nameEn)
    .slice(0, 4);

  const tzIdx = getTzIdx(entry.tz);
  const regIdx = getRegIdx(entry.regionCode);
  const aliasStr = aliasList.join('|');
  // Tuple: [nameRu, nameEn, country, lat, lon, tzIdx, pop, aliasesStr?, regIdx?]
  if (regIdx > 0) {
    cities.push([nameRu, entry.nameEn, entry.country, entry.lat, entry.lon, tzIdx, entry.pop, aliasStr, regIdx]);
  } else if (aliasStr) {
    cities.push([nameRu, entry.nameEn, entry.country, entry.lat, entry.lon, tzIdx, entry.pop, aliasStr]);
  } else {
    cities.push([nameRu, entry.nameEn, entry.country, entry.lat, entry.lon, tzIdx, entry.pop]);
  }
}

cities.sort((a, b) => b[6] - a[6]);

const citiesPayload = { tzs: tzList, regs: regList, cities };
const citiesJson = Buffer.from(JSON.stringify(citiesPayload), 'utf8');
const citiesGz = zlib.gzipSync(citiesJson, { level: 9 });
fs.writeFileSync(path.join(OUT_DIR, 'cities.json.gz'), citiesGz);

console.log(
  `Built cities.json.gz: ${cities.length} cities (${cities.filter((c) => c[0]).length} RU names, ${cities.filter((c) => c[8]).length} with ISO regionCode, ${cities.filter((c) => c[7]).length} with aliases) | ${(citiesGz.length / 1024).toFixed(1)} KB gzip`,
);
