#!/usr/bin/env bash
# Build eSpeak NG as WebAssembly, for the natural voices' pronunciation
# (docs/briefs/B50-natural-voices.md), into vendor/kokoro/espeak/:
#
#   espeak.mjs, espeak.wasm   eSpeak NG 1.52.0 and scripts/espeak/vo-espeak.c, for Node
#   espeak-ng-data/           English only: intonation, phonemes, the en dictionary, voices
#
# Built by us from a pinned, checked source archive, so the source we offer is exactly what
# we ship (eSpeak NG is GPL-3.0-or-later; scripts/collect-sources.mjs gathers it). Steps:
#
#   1. the Emscripten SDK, pinned (EMSDK_VERSION), in the work folder;
#   2. eSpeak NG's source, checked against ESPEAK_SHA256;
#   3. a native build, only to run eSpeak NG's own compiler over the English data;
#   4. the library built with Emscripten, linked with vo-espeak.c into espeak.mjs/.wasm.
#
# Needs a C compiler, make, git, curl and Python 3 (and CMake, which it fetches from PyPI
# into the work folder when there is none). Does nothing when the output is there.
#
#   scripts/build-espeak.sh [--force]
set -euo pipefail

EMSDK_VERSION=7.0.0
ESPEAK_VERSION=1.52.0
ESPEAK_SHA256=bb4338102ff3b49a81423da8a1a158b420124b055b60fa76cfb4b18677130a23
CMAKE_VERSION=3.31.6

ROOT=$(cd "$(dirname "$0")/.." && pwd)
OUT="$ROOT/vendor/kokoro/espeak"
WORK="${ESPEAK_WORK:-$ROOT/vendor/.espeak-build}"

if [ -f "$OUT/espeak.wasm" ] && [ "${1:-}" != "--force" ]; then
  echo "eSpeak NG is already built in $OUT."
  exit 0
fi

mkdir -p "$WORK"
cd "$WORK"

sha256() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }

# 2. eSpeak NG's source, checked before it is unpacked.
archive="espeak-ng-$ESPEAK_VERSION.tar.gz"
if [ ! -f "$archive" ] || [ "$(sha256 "$archive")" != "$ESPEAK_SHA256" ]; then
  curl -fL --retry 3 -o "$archive" \
    "https://github.com/espeak-ng/espeak-ng/archive/refs/tags/$ESPEAK_VERSION.tar.gz"
fi
got=$(sha256 "$archive")
if [ "$got" != "$ESPEAK_SHA256" ]; then
  echo "$archive: SHA-256 $got, expected $ESPEAK_SHA256" >&2
  exit 1
fi
rm -rf source native wasm
mkdir source
tar xzf "$archive" -C source --strip-components 1

# CMake: the system's, or a pinned one from PyPI in the work folder.
if ! command -v cmake >/dev/null; then
  if [ ! -x cmake-venv/bin/cmake ]; then
    python3 -m venv cmake-venv
    cmake-venv/bin/pip install --quiet "cmake==$CMAKE_VERSION"
  fi
  export PATH="$WORK/cmake-venv/bin:$PATH"
fi

# 1. The Emscripten SDK, pinned.
if [ ! -d emsdk ]; then
  git clone --quiet --depth 1 --branch "$EMSDK_VERSION" https://github.com/emscripten-core/emsdk.git
fi
emsdk/emsdk install "$EMSDK_VERSION" >/dev/null
emsdk/emsdk activate "$EMSDK_VERSION" >/dev/null
# shellcheck disable=SC1091
EMSDK_QUIET=1 source emsdk/emsdk_env.sh

# Only what making phonemes needs: no audio output, no other synthesisers.
OPTIONS=(
  -DCMAKE_BUILD_TYPE=Release
  -DUSE_ASYNC=OFF -DUSE_MBROLA=OFF -DUSE_LIBSONIC=OFF -DUSE_LIBPCAUDIO=OFF
  -DUSE_KLATT=OFF -DUSE_SPEECHPLAYER=OFF -DESPEAK_BUILD_MANPAGES=OFF
)

# 3. Native, to compile the English data with eSpeak NG's own compiler (as cmake/data.cmake
#    does for every language).
cmake -S source -B native "${OPTIONS[@]}" >/dev/null
cmake --build native --target espeak-ng-bin -j 4 >/dev/null
run() { (cd "$1" && ESPEAK_DATA_PATH="$WORK/native" "$WORK/native/src/espeak-ng" "${@:2}"); }
run native/phsource --compile-intonations >/dev/null
run native/phsource --compile-phonemes >/dev/null
dictionary=(source/dictsource/en_rules source/dictsource/en_list)
for extra in source/dictsource/extra/en_listx source/dictsource/en_listx source/dictsource/en_emoji; do
  [ -f "$extra" ] && dictionary+=("$extra")
done
mkdir -p native/dictsource
cp "${dictionary[@]}" native/dictsource/
run native/dictsource --compile=en >/dev/null

# 4. The library, with Emscripten, and our wrapper linked to it.
emcmake cmake -S source -B wasm "${OPTIONS[@]}" >/dev/null
cmake --build wasm --target espeak-ng -j 4 >/dev/null
rm -rf "$OUT"
mkdir -p "$OUT"
emcc -O2 "$ROOT/scripts/espeak/vo-espeak.c" \
  -I source/src/include \
  wasm/src/libespeak-ng/libespeak-ng.a wasm/src/ucd-tools/libucd.a \
  -sMODULARIZE=1 -sEXPORT_ES6=1 -sENVIRONMENT=node -sNODERAWFS=1 \
  -sALLOW_MEMORY_GROWTH=1 -sEXIT_RUNTIME=0 \
  -sEXPORTED_FUNCTIONS=_vo_init,_vo_voice,_vo_ipa,_free,_malloc \
  -sEXPORTED_RUNTIME_METHODS=ccall,UTF8ToString,stringToNewUTF8 \
  -o "$OUT/espeak.mjs"

# English data only.
data="$OUT/espeak-ng-data"
mkdir -p "$data/lang/gmw" "$data/voices"
cp native/espeak-ng-data/{phondata,phonindex,phontab,intonations,en_dict} "$data/"
cp native/espeak-ng-data/lang/gmw/en* "$data/lang/gmw/"
cp -R "native/espeak-ng-data/voices/!v" "$data/voices/"
cp source/COPYING "$OUT/COPYING"
echo "Built eSpeak NG $ESPEAK_VERSION into $OUT."
