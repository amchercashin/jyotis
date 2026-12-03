#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
PKG_DIR="$ROOT_DIR/packages/ephemeris-swisseph-wasm"
SWE_SRC="${SWE_SRC:-$ROOT_DIR/.tools/swisseph-src}"
EMSDK_DIR="${EMSDK_DIR:-$ROOT_DIR/.tools/emsdk}"
OUT_DIR="$PKG_DIR/wasm"

if ! command -v emcc >/dev/null 2>&1; then
  if [ -f "$EMSDK_DIR/emsdk_env.sh" ]; then
    # shellcheck disable=SC1091
    source "$EMSDK_DIR/emsdk_env.sh" >/dev/null
  else
    echo "Error: emcc not found and $EMSDK_DIR/emsdk_env.sh does not exist." >&2
    exit 1
  fi
fi

if [ ! -f "$SWE_SRC/swephexp.h" ]; then
  echo "Error: Swiss Ephemeris sources not found at $SWE_SRC" >&2
  exit 1
fi

mkdir -p "$OUT_DIR"

SWE_C_FILES=(
  "$SWE_SRC/swedate.c"
  "$SWE_SRC/swehouse.c"
  "$SWE_SRC/swejpl.c"
  "$SWE_SRC/swemmoon.c"
  "$SWE_SRC/swemplan.c"
  "$SWE_SRC/sweph.c"
  "$SWE_SRC/swephlib.c"
  "$SWE_SRC/swecl.c"
  "$SWE_SRC/swehel.c"
)

echo "Building single-threaded Swiss Ephemeris WASM (no pthreads/SharedArrayBuffer)..."
emcc -O3 \
  -I"$SWE_SRC" \
  -Wno-incompatible-pointer-types \
  -Wno-deprecated-non-prototype \
  "${SWE_C_FILES[@]}" \
  "$PKG_DIR/csrc/swe_bridge.c" \
  -sMODULARIZE=1 \
  -sEXPORT_ES6=1 \
  -sEXPORT_NAME=createSwissEphemerisModule \
  -sENVIRONMENT=web,worker,node \
  -sFILESYSTEM=1 \
  -sFORCE_FILESYSTEM=1 \
  -sALLOW_MEMORY_GROWTH=1 \
  -sINITIAL_MEMORY=16777216 \
  -sSTACK_SIZE=1048576 \
  -sEXPORTED_RUNTIME_METHODS='["FS","UTF8ToString","stringToUTF8","lengthBytesUTF8","HEAPF64"]' \
  -sEXPORTED_FUNCTIONS='["_malloc","_free","_jyotish_swe_version","_jyotish_swe_set_ephe_path","_jyotish_swe_set_sid_mode","_jyotish_swe_set_topo","_jyotish_swe_julday","_jyotish_swe_get_ayanamsa_ut","_jyotish_swe_calc_ut","_jyotish_swe_houses_ex","_jyotish_swe_rise_trans","_jyotish_swe_azalt","_jyotish_swe_close"]' \
  -o "$OUT_DIR/swisseph.mjs"

cat > "$OUT_DIR/swisseph.d.mts" <<'EOF'
export default function createSwissEphemerisModule(
  options?: Record<string, unknown>,
): Promise<unknown>;
EOF

echo "Build complete:"
ls -lh "$OUT_DIR/swisseph.mjs" "$OUT_DIR/swisseph.wasm"
gzip -c "$OUT_DIR/swisseph.wasm" | wc -c | awk '{printf "swisseph.wasm gzipped: %.1f KB\n", $1/1024}'
