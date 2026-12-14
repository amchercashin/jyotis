# Ephemeris verification (Contour 1)

This directory holds the **astronomical** verification lane. It does **not**
verify Shadbala, Jaimini, dashas or any other astrology layer, and there is no
JHora golden corpus in the repository.

## Pinned reference

| Item                     | Value                                                                                                |
| ------------------------ | ---------------------------------------------------------------------------------------------------- |
| Upstream source          | <https://github.com/aloistr/swisseph>                                                                |
| Pinned commit            | `255717a309b3f14d1c7610baa1810b1d74510437`                                                           |
| `SE_VERSION` (`sweph.h`) | `2.10.04`                                                                                            |
| Ephemeris files          | `sepl_18.se1`, `semo_18.se1`, `seleapsec.txt` (committed in `packages/ephemeris-swisseph-wasm/ephe`) |
| WASM binary              | `packages/ephemeris-swisseph-wasm/wasm/swisseph.wasm`                                                |
| Reference fixture        | `tools/verify/ephemeris-reference.json` (50 cases, inputs + native C outputs)                        |

The fixture was produced by compiling `swe_ref.c` against the pinned native C
sources with `clang -O3` and running the same 50 inputs as the WASM check. It
contains **native C output only** — never WASM output — so the unit test that
consumes it is an independent reference, not a snapshot of the implementation.

## What runs where

- **Every `pnpm test` (CI):** `packages/core/tests/ephemeris-reference.test.ts`
  loads the committed JSON fixture and checks `SwissEphemerisWasmProvider`
  against it. No C compiler and no `.tools` checkout are needed. Tolerances:
  ayanamsha / planet longitude / latitude / ascendant ≤ `0.1″`, planet speed
  ≤ `0.001°/day`, sunrise / sunset ≤ `1 s`.
- **`pnpm verify:ephemeris` (manual / nightly):** requires `.tools/swisseph-src`
  at the pinned commit and `clang`. It compiles `swe_ref.c`, runs the 50 cases
  against the raw WASM plus native oracle, prints the maximum deviations, and
  rewrites `tools/verify/ephemeris-reference.json`. It exits non-zero if any
  tolerance is exceeded or a rise/set code differs.
- **`.github/workflows/ephemeris-native-verify.yml`:** weekly + manual; fetches
  the pinned upstream tarball and runs `verify-ephemeris.mjs --no-write`
  (native C vs WASM for all 50 cases), then runs the fixture-driven unit test
  against the committed JSON. `--no-write` avoids platform-specific `libm`
  last-digit churn in the JSON; regenerate the fixture manually only when the
  pinned sources or WASM change.

To fetch the pinned source locally (the folder is gitignored):

```bash
mkdir -p .tools/swisseph-src
curl -fsSL https://github.com/aloistr/swisseph/archive/255717a309b3f14d1c7610baa1810b1d74510437.tar.gz \
  | tar -xz --strip-components=1 -C .tools/swisseph-src
pnpm verify:ephemeris
pnpm exec biome format --write tools/verify/ephemeris-reference.json
```

## Scope and limits

- 50 cases: 48 spread across 1805–2095 at 10 global locations (both Lahiri modes
  and both sunrise definitions, alternating) plus two Murmansk polar solstice
  cases. The practical range of the committed `.se1` files is 1800–2399;
  outside it the provider silently falls back to Moshier (reported as
  `ephemerisSource: 'moshier'`) and is **not** covered by these tolerances.
- Compared: ayanamsha, geocentric sidereal longitude/latitude/speed of the seven
  grahas + true Rahu, whole-sign ascendant and MC, sunrise and sunset codes/times.
- Not compared: mean node, topocentric mode, other house systems, cusps beyond
  Asc/MC, speed in latitude, dip/refraction model differences beyond the two
  configured modes.
- Passing this lane says nothing about “parity with JHora” or the correctness of
  the astrological method choices — those need a separate reference.
