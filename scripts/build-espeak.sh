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
# Needs a C compiler, make, git and curl. Python 3.10 or later and CMake are the system's, or
# else fetched into the work folder: a pinned standalone Python (macOS ships 3.9) and CMake
# from PyPI. Does nothing when the output is there.
#
#   scripts/build-espeak.sh [--force]
set -euo pipefail

EMSDK_VERSION=7.0.0
ESPEAK_VERSION=1.52.0
ESPEAK_SHA256=bb4338102ff3b49a81423da8a1a158b420124b055b60fa76cfb4b18677130a23
CMAKE_VERSION=3.31.6
PYTHON_RELEASE=20261110
PYTHON_VERSION=3.12.16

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

# Python 3.10 or later, for the Emscripten SDK: the system's, or a pinned standalone build.
python_ok() { "$1" -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; }
PYTHON=python3
if ! python_ok python3; then
  case "$(uname -s)-$(uname -m)" in
    Darwin-arm64) triple=aarch64-apple-darwin
      sum=e956e60bc9465d577ef8062059aa05cd3a2665b4b8678a2ed24e432368330b8f ;;
    Darwin-x86_64) triple=x86_64-apple-darwin
      sum=83f2922437e6d546d0fcdb8c11f150a8e52787e8d9ea8651b1974e20908eb1bc ;;
    Linux-x86_64) triple=x86_64-unknown-linux-gnu
      sum=c2f87d4b4e8db3abddb0f116c6ccfc503d0cbdbb9ee8faacddad1b679ec12e99 ;;
    *) echo "No Python 3.10 or later, and no standalone Python pinned for $(uname -sm)." >&2
      exit 1 ;;
  esac
  if ! python_ok python/bin/python3; then
    file="cpython-$PYTHON_VERSION+$PYTHON_RELEASE-$triple-install_only.tar.gz"
    curl -fL --retry 3 -o "$file" \
      "https://github.com/astral-sh/python-build-standalone/releases/download/$PYTHON_RELEASE/${file//+/%2B}"
    got=$(sha256 "$file")
    if [ "$got" != "$sum" ]; then
      echo "$file: SHA-256 $got, expected $sum" >&2
      exit 1
    fi
    rm -rf python cmake-venv
    tar xzf "$file"
  fi
  PYTHON="$WORK/python/bin/python3"
  export PATH="$WORK/python/bin:$PATH"
fi
export EMSDK_PYTHON="$PYTHON"

# CMake: the system's, or a pinned one from PyPI in the work folder.
if ! command -v cmake >/dev/null; then
  if [ ! -x cmake-venv/bin/cmake ] || ! python_ok cmake-venv/bin/python3; then
    rm -rf cmake-venv
    "$PYTHON" -m venv cmake-venv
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
# Plain POSIX: by default Emscripten's C library (musl) also declares iswpunct() and the like
# in <wchar.h>, where eSpeak NG's compat headers have renamed them to its own ucd_ functions,
# and the two clash. Its own Unicode functions are the ones it means to use. Plain POSIX has
# no M_PI, which the waveform code uses, so it is given.
emcmake cmake -S source -B wasm "${OPTIONS[@]}" \
  "-DCMAKE_C_FLAGS=-D_POSIX_C_SOURCE=200809L -DM_PI=3.14159265358979323846" >/dev/null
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
