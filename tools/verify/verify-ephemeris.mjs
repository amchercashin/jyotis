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
const FIXTURE_PATH = path.join(__dirname, 'ephemeris-reference.json');
const WRITE_FIXTURE = !process.argv.includes('--no-write');
// Pinned upstream source: https://github.com/aloistr/swisseph/commit/255717a...
// sweph.h at this commit declares SE_VERSION "2.10.04".
const SWE_PINNED_COMMIT = '255717a309b3f14d1c7610baa1810b1d74510437';
const TOLERANCES = {
  ayanamshaArcsec: 0.1,
  planetLongitudeArcsec: 0.1,
  planetLatitudeArcsec: 0.1,
  planetSpeedDegPerDay: 0.001,
  ascendantArcsec: 0.1,
  sunriseSeconds: 1.0,
  sunsetSeconds: 1.0,
};

function readSwissephVersion() {
  try {
    const header = fs.readFileSync(path.join(SWE_SRC, 'sweph.h'), 'utf8');
    return /#define\s+SE_VERSION\s+"([^"]+)"/.exec(header)?.[1] ?? 'unknown';
  } catch {
    return 'unknown';
  }
}

function readSwissephCommit() {
  // Only trust a git repository rooted at SWE_SRC itself; a source copy without
  // .git must not fall through to an enclosing worktree's HEAD.
  if (!fs.existsSync(path.join(SWE_SRC, '.git'))) return SWE_PINNED_COMMIT;
  try {
    return execFileSync('git', ['-C', SWE_SRC, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    // The reproducible nightly/CI checkout is a source tarball without .git.
    return SWE_PINNED_COMMIT;
  }
}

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

// 2. Generate 50 diverse test cases across 1805–2095, global latitudes, polar day/night, both presets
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
let maxPlanetLatArcsec = 0;
let maxPlanetSpeedDiff = 0;
let maxAscArcsec = 0;
let maxSunriseSec = 0;
let maxSunsetSec = 0;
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
    const lat = mod.HEAPF64[(xxPtr >> 3) + 1];
    const speed = mod.HEAPF64[(xxPtr >> 3) + 3];
    const diff = angDiffArcsec(lon, ref.planets[b][0]);
    maxPlanetArcsec = Math.max(maxPlanetArcsec, diff);
    maxPlanetLatArcsec = Math.max(maxPlanetLatArcsec, angDiffArcsec(lat, ref.planets[b][1]));
    maxPlanetSpeedDiff = Math.max(maxPlanetSpeedDiff, Math.abs(speed - ref.planets[b][2]));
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
  const setSearchStart = rCode === 0 ? sunrise : localMid;
  const sCode = mod._jyotish_swe_rise_trans(
    setSearchStart,
    0,
    2,
    2 | c.rsmiMod,
    c.lon,
    c.lat,
    0,
    1013.25,
    15.0,
    tretPtr,
    serrPtr,
  );
  const sunset = mod.HEAPF64[tretPtr >> 3];
  if (sCode !== ref.setCode) {
    throw new Error(`Set code mismatch on ${c.label}: WASM=${sCode} vs C=${ref.setCode}`);
  }
  if (sCode === 0) {
    maxSunsetSec = Math.max(maxSunsetSec, Math.abs(sunset - ref.sunset) * 86400);
  }
}

// 4. Freeze the native-C reference values for the unit test that runs on every
// `pnpm test` (no C compiler or .tools checkout needed). The JSON contains inputs
// and native outputs only; it is never produced from the WASM under test.
const BODY_NAMES = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu'];
const fixture = {
  meta: {
    generator: 'tools/verify/verify-ephemeris.mjs',
    swissephVersion: readSwissephVersion(),
    swissephCommit: readSwissephCommit(),
    pinnedCommit: SWE_PINNED_COMMIT,
    ephemerisFiles: ['sepl_18.se1', 'semo_18.se1', 'seleapsec.txt'],
    caseCount: testCases.length,
    tolerances: TOLERANCES,
    provenance:
      'Native C Swiss Ephemeris oracle (swe_ref.c, clang -O3) reading the committed .se1 files; no WASM involved.',
  },
  cases: testCases.map((c, i) => {
    const ref = refResults[i];
    return {
      ...c,
      jdUt: ref.jdUt,
      ayanamshaDeg: ref.ayanamsha,
      ascendant: ref.ascendant,
      mc: ref.mc,
      planets: Object.fromEntries(
        BODY_NAMES.map((name, b) => [
          name,
          {
            longitude: ref.planets[b][0],
            latitude: ref.planets[b][1],
            speedLon: ref.planets[b][2],
          },
        ]),
      ),
      riseCode: ref.riseCode,
      sunrise: ref.sunrise,
      setCode: ref.setCode,
      sunset: ref.sunset,
    };
  }),
};
if (WRITE_FIXTURE) fs.writeFileSync(FIXTURE_PATH, `${JSON.stringify(fixture, null, 2)}\n`);

mod._jyotish_swe_close();
mod._free(xxPtr);
mod._free(serrPtr);
mod._free(cuspsPtr);
mod._free(ascmcPtr);
mod._free(tretPtr);

console.log('\n=== CONTOUR 1 VERIFICATION SUMMARY (50 GLOBAL CASES: WASM vs NATIVE C) ===');
console.log(`  Max Ayanamsha diff : ${maxAyanArcsec.toExponential(3)} arcsec (limit: 0.1")`);
console.log(`  Max Planet Lon diff: ${maxPlanetArcsec.toExponential(3)} arcsec (limit: 0.1")`);
console.log(`  Max Planet Lat diff: ${maxPlanetLatArcsec.toExponential(3)} arcsec (limit: 0.1")`);
console.log(`  Max Planet Speed   : ${maxPlanetSpeedDiff.toExponential(3)} deg/day (limit: 0.001)`);
console.log(`  Max Ascendant diff : ${maxAscArcsec.toExponential(3)} arcsec (limit: 0.1")`);
console.log(`  Max Sunrise diff   : ${maxSunriseSec.toExponential(3)} sec    (limit: 1.0s)`);
console.log(`  Max Sunset diff    : ${maxSunsetSec.toExponential(3)} sec    (limit: 1.0s)`);
console.log(`  Polar cases matched: ${polarCasesVerified}`);
console.log(
  `  Reference fixture  : ${path.relative(ROOT, FIXTURE_PATH)}${WRITE_FIXTURE ? ' (written)' : ' (not written: --no-write)'}`,
);

if (
  maxAyanArcsec > TOLERANCES.ayanamshaArcsec ||
  maxPlanetArcsec > TOLERANCES.planetLongitudeArcsec ||
  maxPlanetLatArcsec > TOLERANCES.planetLatitudeArcsec ||
  maxPlanetSpeedDiff > TOLERANCES.planetSpeedDegPerDay ||
  maxAscArcsec > TOLERANCES.ascendantArcsec ||
  maxSunriseSec > TOLERANCES.sunriseSeconds ||
  maxSunsetSec > TOLERANCES.sunsetSeconds
) {
  console.error('❌ Verification FAILED: exceeded tolerance threshold.');
  process.exit(1);
}

console.log('✅ PASS: swisseph.wasm matches native C Swiss Ephemeris across all 50 test cases!');
