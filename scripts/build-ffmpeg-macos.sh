#!/bin/bash
# Build the media pipeline's ffmpeg on macOS (session 103; docs/briefs/P6.3-media-pipeline.md),
# as Luke approved on 2026-11-23: our own LGPL build from pinned sources. There is no prebuilt
# LGPL ffmpeg for macOS from the source the Windows and Linux builds come from.
#
# It holds:
# - VP9 (libvpx), Opus and MP3 (LAME), the formats courses use;
# - decoders for the royalty-free formats authors import;
# - no H.264, H.265 or AAC code, and none of the system's codecs (as on Linux, a file in those
#   formats is refused with a message saying how to convert it).
#
# Runs natively on Intel and Apple Silicon Macs; needs the Xcode Command Line Tools (clang, make).
#   bash scripts/build-ffmpeg-macos.sh <output folder>
# Writes <output>/bin/{ffmpeg,ffprobe}, <output>/lib/*.dylib, LICENSE.txt and SOURCE.txt.
set -euo pipefail

OUT=${1:?usage: build-ffmpeg-macos.sh <output folder>}
JOBS=$(sysctl -n hw.ncpu 2>/dev/null || echo 4)
WORK=$(mktemp -d "${TMPDIR:-/tmp}/vedraopus-ffmpeg-build.XXXXXX")
TOOLS=$WORK/tools
DEPS=$WORK/deps
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$TOOLS" "$DEPS" "$WORK/src"
export PATH="$TOOLS/bin:$PATH"
export MACOSX_DEPLOYMENT_TARGET=11.0

SOURCES=(
  "ffmpeg-8.1.3.tar.xz https://ffmpeg.org/releases/ffmpeg-8.1.3.tar.xz 7138d28c96d9d3e3af4ee3d8cad72741f8ffb40da90c1112235dea3ecd3178a3"
  "libvpx-1.15.2.tar.gz https://github.com/webmproject/libvpx/archive/refs/tags/v1.15.2.tar.gz 26fcd3db88045dee380e581862a6ef106f49b74b6396ee95c2993a260b4636aa"
  "opus-1.5.2.tar.gz https://downloads.xiph.org/releases/opus/opus-1.5.2.tar.gz 65c1d2f78b9f2fb20082c38cbe47c951ad5839345876e46941612ee87f9a7ce1"
  "lame-3.100.tar.gz https://downloads.sourceforge.net/project/lame/lame/3.100/lame-3.100.tar.gz ddfe36cab873794038ae2c1210557ad34857a4b6bdc515785d1da9e175b1da1e"
  "nasm-2.16.03.tar.xz https://www.nasm.us/pub/nasm/releasebuilds/2.16.03/nasm-2.16.03.tar.xz 1412a1c760bbd05db026b6c0d1657affd6631cd0a63cddb6f73cc6d4aa616148"
  "pkgconf-2.3.0.tar.xz https://distfiles.ariadne.space/pkgconf/pkgconf-2.3.0.tar.xz 3a9080ac51d03615e7c1910a0a2a8df08424892b5f13b0628a204d3fcce0ea8b"
)

# Each source is downloaded (or taken from VEDRAOPUS_FFMPEG_SOURCES, a folder of them),
# checked against its SHA-256, and unpacked. Nothing is built from a file that does not match.
for entry in "${SOURCES[@]}"; do
  read -r file url sum <<< "$entry"
  if [ -n "${VEDRAOPUS_FFMPEG_SOURCES:-}" ] && [ -f "$VEDRAOPUS_FFMPEG_SOURCES/$file" ]; then
    cp "$VEDRAOPUS_FFMPEG_SOURCES/$file" "$WORK/src/$file"
  else
    echo "Downloading $file …"
    curl -sSfL -o "$WORK/src/$file" "$url"
  fi
  got=$(shasum -a 256 "$WORK/src/$file" | cut -d' ' -f1)
  if [ "$got" != "$sum" ]; then
    echo "Checksum mismatch for $file: expected $sum, got $got." >&2
    exit 1
  fi
  tar -xf "$WORK/src/$file" -C "$WORK/src"
done
cd "$WORK/src"

echo "Building the tools (nasm, pkgconf) …"
(cd nasm-2.16.03 && ./configure --prefix="$TOOLS" > /dev/null && make -j"$JOBS" > /dev/null && make install > /dev/null)
(cd pkgconf-2.3.0 && ./configure --prefix="$TOOLS" --with-pkg-config-dir="$DEPS/lib/pkgconfig" > /dev/null \
  && make -j"$JOBS" > /dev/null && make install > /dev/null && ln -sf pkgconf "$TOOLS/bin/pkg-config")
export PKG_CONFIG_PATH="$DEPS/lib/pkgconfig"

echo "Building LAME, Opus and libvpx (static) …"
(cd lame-3.100 && ./configure --prefix="$DEPS" --disable-shared --enable-static --disable-frontend \
  --disable-dependency-tracking > /dev/null && make -j"$JOBS" > /dev/null && make install > /dev/null)
(cd opus-1.5.2 && ./configure --prefix="$DEPS" --disable-shared --enable-static --disable-doc \
  --disable-extra-programs --disable-dependency-tracking > /dev/null && make -j"$JOBS" > /dev/null && make install > /dev/null)
(cd libvpx-1.15.2 && ./configure --prefix="$DEPS" --disable-shared --enable-static --enable-pic \
  --disable-examples --disable-tools --disable-docs --disable-unit-tests > /dev/null \
  && make -j"$JOBS" > /dev/null && make install > /dev/null)

echo "Building ffmpeg (LGPL, shared) …"
PATENTED_DECODERS=h264,hevc,aac,aac_fixed,aac_latm,mpeg4,msmpeg4v1,msmpeg4v2,msmpeg4v3,vc1,vc1image,wmv1,wmv2,wmv3,wmv3image
(cd ffmpeg-8.1.3 && ./configure \
  --prefix="$WORK/ffmpeg" \
  --enable-shared --disable-static \
  --disable-gpl --disable-nonfree \
  --disable-doc --disable-ffplay --disable-debug \
  --disable-videotoolbox --disable-audiotoolbox --disable-avfoundation \
  --enable-libvpx --enable-libopus --enable-libmp3lame \
  --disable-encoder=aac \
  --disable-decoder="$PATENTED_DECODERS" \
  --install-name-dir='@rpath' \
  --extra-cflags="-I$DEPS/include" \
  --extra-ldflags="-L$DEPS/lib -Wl,-rpath,@loader_path/../lib" > "$WORK/configure.log" 2>&1 \
  || { tail -30 "$WORK/configure.log"; exit 1; })
(cd ffmpeg-8.1.3 && make -j"$JOBS" > "$WORK/make.log" 2>&1 || { tail -30 "$WORK/make.log"; exit 1; })
(cd ffmpeg-8.1.3 && make install > /dev/null)

rm -rf "$OUT"
mkdir -p "$OUT/bin" "$OUT/lib"
cp "$WORK/ffmpeg/bin/ffmpeg" "$WORK/ffmpeg/bin/ffprobe" "$OUT/bin/"
# The libraries by the names the programs ask for (libavcodec.62.dylib), links followed.
for lib in "$WORK"/ffmpeg/lib/*.dylib; do
  name=$(basename "$lib")
  if [[ "$name" =~ ^lib[a-z]+\.[0-9]+\.dylib$ ]]; then cp -L "$lib" "$OUT/lib/$name"; fi
done
cp ffmpeg-8.1.3/COPYING.LGPLv2.1 "$OUT/LICENSE.txt"
{
  echo "ffmpeg 8.1.3, built from source by scripts/build-ffmpeg-macos.sh ($(uname -m), macOS $(sw_vers -productVersion))"
  echo "LGPL 2.1 or later (LICENSE.txt). Libraries: libvpx 1.15.2 (BSD), Opus 1.5.2 (BSD), LAME 3.100 (LGPL)."
  echo "No H.264, H.265 or AAC; the system's codecs are not used."
  echo "Sources:"
  for entry in "${SOURCES[@]}"; do read -r file url sum <<< "$entry"; echo "  $url  SHA-256 $sum"; done
} > "$OUT/SOURCE.txt"

# The build must run, and make what courses use.
"$OUT/bin/ffmpeg" -hide_banner -loglevel error -f lavfi -i testsrc=size=160x90:rate=10:duration=1 \
  -f lavfi -i sine=frequency=440:duration=1 -c:v libvpx-vp9 -c:a libopus -shortest "$WORK/check.webm"
"$OUT/bin/ffmpeg" -hide_banner -loglevel error -f lavfi -i sine=frequency=440:duration=1 -c:a libmp3lame "$WORK/check.mp3"
"$OUT/bin/ffprobe" -v error -show_entries stream=codec_name -of csv=p=0 "$WORK/check.webm"
echo "ffmpeg for macOS is in $OUT."
