#!/usr/bin/env node
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');
const SWE_SRC = path.join(ROOT, '.tools/swisseph-src');
const EPHE_DIR = path.join(ROOT, 'packages/ephemeris-swisseph-wasm/ephe');
const REF_BIN = path.join(__dirname, 'swe_ref');

// 1. Compile native C reference oracle directly against official Swiss Ephemeris C sources
const sweFiles = [
  'swedate.c',
  'swehouse.c',
  'swejpl.c',
  'swemmoon.c',
  'swemplan.c',
  'sweph.c',
  'swephlib.c',
  'swecl.c',
  'swehel.c',
].map((f) => path.join(SWE_SRC, f));

console.log('Compiling native C Swiss Ephemeris reference oracle (Apple clang -O3)...');
execFileSync(
  'clang',
  [
    '-O3',
    `-I${SWE_SRC}`,
    '-Wno-incompatible-pointer-types',
    '-Wno-deprecated-non-prototype',
    ...sweFiles,
    path.join(__dirname, 'swe_ref.c'),
    '-lm',
    '-o',
    REF_BIN,
  ],
  { stdio: 'inherit' },
);

// 2. Generate 50 diverse test cases across 1805–2099, global latitudes, polar day/night, both presets
const locations = [
  { name: 'Moscow', lat: 55.7558, lon: 37.6173 },
  { name: 'New Delhi', lat: 28.6139, lon: 77.209 },
  { name: 'Mumbai', lat: 19.076, lon: 72.8777 },
  { name: 'Quito (Equator)', lat: -0.1807, lon: -78.4678 },
  { name: 'Sydney (South)', lat: -33.8688, lon: 151.2093 },
  { name: 'Ushuaia (Far South)', lat: -54.8019, lon: -68.303 },
  { name: 'New York', lat: 40.7128, lon: -74.006 },
  { name: 'Tokyo', lat: 35.6762, lon: 139.6503 },
  { name: 'Reykjavik (High N)', lat: 64.1466, lon: -21.9426 },
  { name: 'Murmansk (Arctic)', lat: 68.9585, lon: 33.0827 },
];

const testCases = [];
for (let i = 0; i < 48; i++) {
  const year = 1805 + Math.floor((i * 290) / 47);
  const month = (i % 12) + 1;
  const day = ((i * 7) % 27) + 1;
  const hour = (i * 3.73) % 24;
  const loc = locations[i % locations.length];
  const useJhora = i % 2 === 1;
  testCases.push({
    label: `#${i + 1} ${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')} ${loc.name}`,
    year,
    month,
    day,
    hour,
    lat: loc.lat,
    lon: loc.lon,
    sidMode: useJhora ? 27 : 1, // SE_SIDM_TRUE_CITRA vs SE_SIDM_LAHIRI
    ayanamsha: useJhora ? 'lahiri_true_chitrapaksha' : 'lahiri_standard',
    rsmiMod: useJhora ? 128 | 256 | 512 : 0, // SE_BIT_HINDU_RISING vs apparent upper limb
    sunriseMode: useJhora ? 'center_no_refraction' : 'upper_limb_refraction',
  });
}
// Explicit Murmansk polar solstice edge cases
testCases.push({
  label: '#49 Murmansk Polar Day (2024-06-21)',
  year: 2024,
  month: 6,
  day: 21,
  hour: 12.0,
  lat: 68.9585,
  lon: 33.0827,
  sidMode: 1,
  ayanamsha: 'lahiri_standard',
  rsmiMod: 0,
  sunriseMode: 'upper_limb_refraction',
});
testCases.push({
  label: '#50 Murmansk Polar Night (2024-12-21)',
  year: 2024,
  month: 12,
  day: 21,
  hour: 12.0,
  lat: 68.9585,
  lon: 33.0827,
  sidMode: 1,
  ayanamsha: 'lahiri_standard',
  rsmiMod: 0,
  sunriseMode: 'upper_limb_refraction',
});

const stdinPayload =
  testCases
    .map(
      (c) => `${c.year} ${c.month} ${c.day} ${c.hour} ${c.lat} ${c.lon} ${c.sidMode} ${c.rsmiMod}`,
    )
    .join('\n') + '\n';

const refRun = spawnSync(REF_BIN, [EPHE_DIR], {
  input: stdinPayload,
  encoding: 'utf8',
  maxBuffer: 10 * 1024 * 1024,
});
if (refRun.status !== 0) {
  console.error('Native C oracle failed:', refRun.stderr);
  process.exit(1);
}
const refResults = refRun.stdout
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l));

// 3. Run the exact same 50 cases through our compiled swisseph.wasm module
const { default: createModule } = await import(
  path.join(ROOT, 'packages/ephemeris-swisseph-wasm/wasm/swisseph.mjs')
);
const mod = await createModule();
if (!mod.FS.analyzePath('/ephe').exists) mod.FS.mkdir('/ephe');
for (const f of ['sepl_18.se1', 'semo_18.se1', 'seleapsec.txt']) {
  mod.FS.writeFile(`/ephe/${f}`, new Uint8Array(fs.readFileSync(path.join(EPHE_DIR, f))));
}

const ephePathPtr = mod._malloc(16);
mod.stringToUTF8('/ephe', ephePathPtr, 16);
mod._jyotish_swe_set_ephe_path(ephePathPtr);
mod._free(ephePathPtr);

const xxPtr = mod._malloc(6 * 8);
const serrPtr = mod._malloc(256);
const cuspsPtr = mod._malloc(13 * 8);
const ascmcPtr = mod._malloc(10 * 8);
const tretPtr = mod._malloc(8);

const SE_BODIES = [0, 1, 4, 2, 5, 3, 6, 11]; // Sun..Saturn + True Node
const SEFLG = 2 | 256 | (64 * 1024);

function angDiffArcsec(a, b) {
  let d = Math.abs((((a % 360) + 360) % 360) - (((b % 360) + 360) % 360));
  if (d > 180) d = 360 - d;
  return d * 3600;
}

let maxAyanArcsec = 0;
let maxPlanetArcsec = 0;
let maxAscArcsec = 0;
let maxSunriseSec = 0;
let polarCasesVerified = 0;

for (let i = 0; i < testCases.length; i++) {
  const c = testCases[i];
  const ref = refResults[i];

  const jdUt = mod._jyotish_swe_julday(c.year, c.month, c.day, c.hour, 1);
  mod._jyotish_swe_set_sid_mode(c.sidMode, 0, 0);
  const ayan = mod._jyotish_swe_get_ayanamsa_ut(jdUt);
  maxAyanArcsec = Math.max(maxAyanArcsec, Math.abs(ayan - ref.ayanamsha) * 3600);

  mod._jyotish_swe_houses_ex(jdUt, 64 * 1024, c.lat, c.lon, 'W'.charCodeAt(0), cuspsPtr, ascmcPtr);
  const asc = mod.HEAPF64[(ascmcPtr >> 3) + 0];
  maxAscArcsec = Math.max(maxAscArcsec, angDiffArcsec(asc, ref.ascendant));

  for (let b = 0; b < SE_BODIES.length; b++) {
    mod._jyotish_swe_calc_ut(jdUt, SE_BODIES[b], SEFLG, xxPtr, serrPtr);
    const lon = mod.HEAPF64[xxPtr >> 3];
    const diff = angDiffArcsec(lon, ref.planets[b][0]);
    maxPlanetArcsec = Math.max(maxPlanetArcsec, diff);
  }

  const localMid = Math.floor(jdUt + c.lon / 360 + 0.5) - 0.5 - c.lon / 360;
  const rCode = mod._jyotish_swe_rise_trans(
    localMid,
    0,
    2,
    1 | c.rsmiMod,
    c.lon,
    c.lat,
    0,
    1013.25,
    15.0,
    tretPtr,
    serrPtr,
  );
  const sunrise = mod.HEAPF64[tretPtr >> 3];
  if (rCode !== ref.riseCode) {
    throw new Error(`Rise code mismatch on ${c.label}: WASM=${rCode} vs C=${ref.riseCode}`);
  }
  if (rCode === 0) {
    const diffSec = Math.abs(sunrise - ref.sunrise) * 86400;
    maxSunriseSec = Math.max(maxSunriseSec, diffSec);
  } else {
    polarCasesVerified++;
  }
}

mod._jyotish_swe_close();
mod._free(xxPtr);
mod._free(serrPtr);
mod._free(cuspsPtr);
mod._free(ascmcPtr);
mod._free(tretPtr);

console.log('\n=== CONTOUR 1 VERIFICATION SUMMARY (50 GLOBAL CASES: WASM vs NATIVE C) ===');
console.log(`  Max Ayanamsha diff : ${maxAyanArcsec.toExponential(3)} arcsec (limit: 0.1")`);
console.log(`  Max Planet Lon diff: ${maxPlanetArcsec.toExponential(3)} arcsec (limit: 0.1")`);
console.log(`  Max Ascendant diff : ${maxAscArcsec.toExponential(3)} arcsec (limit: 0.1")`);
console.log(`  Max Sunrise diff   : ${maxSunriseSec.toExponential(3)} sec    (limit: 1.0s)`);
console.log(`  Polar cases matched: ${polarCasesVerified}`);

if (maxAyanArcsec > 0.1 || maxPlanetArcsec > 0.1 || maxAscArcsec > 0.1 || maxSunriseSec > 1.0) {
  console.error('❌ Verification FAILED: exceeded tolerance threshold.');
  process.exit(1);
}

console.log('✅ PASS: swisseph.wasm matches native C Swiss Ephemeris across all 50 test cases!');
