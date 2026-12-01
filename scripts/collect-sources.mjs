#!/usr/bin/env node
/**
 * The source offer (docs/briefs/R2-notices-and-sources.md): gather the complete
 * source of the ffmpeg and LibreOffice that Vedra Opus ships, for attaching to a
 * release, where it is kept for at least three years (docs/releasing.md).
 *
 * - ffmpeg: the archives `scripts/build-ffmpeg.sh` pins (its list is the only
 *   list), and the script itself.
 * - LibreOffice: The Document Foundation's source archive for the version
 *   `scripts/fetch-libreoffice.mjs` fetches.
 * - eSpeak NG: the release archive `scripts/build-espeak.sh` pins (its version and SHA-256 are
 *   read from the script), the script, and our wrapper linked with it (scripts/espeak/).
 *
 * Each archive is checked against its SHA-256; an archive already in the folder
 * and matching is kept. Writes `release-sources/` (git ignores it), with a README.
 *
 *   node scripts/collect-sources.mjs [--out=<folder>]
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { downloadAddresses } from './mirrors.mjs';

const root = join(import.meta.dirname, '..');

/** The sources `build-ffmpeg.sh` pins: file, URL and SHA-256, in its own order. */
export function ffmpegSources(script) {
  const sources = [];
  for (const match of script.matchAll(
    /"([\w.+-]+\.tar\.(?:xz|gz)) (https:\/\/\S+) ([0-9a-f]{64})"/g,
  )) {
    sources.push({ file: match[1], url: match[2], sha256: match[3] });
  }
  return sources;
}

/** The LibreOffice version `fetch-libreoffice.mjs` fetches. */
export function libreOfficeVersion(script) {
  return /const VERSION = '([\d.]+)';/.exec(script)?.[1] ?? null;
}

/**
 * LibreOffice's source for the version we ship, as The Document Foundation publishes it.
 * Change it with VERSION in fetch-libreoffice.mjs (a test holds the two together).
 */
export const LIBREOFFICE_SOURCE = {
  version: '26.8.3',
  file: 'libreoffice-26.8.3.1.tar.xz',
  url: 'https://download.documentfoundation.org/libreoffice/src/26.8.3/libreoffice-26.8.3.1.tar.xz',
  sha256: '83006a81376988d04a73eaa4dcf44f6f12774a81fd763726406a831905a9de28',
};

/** The eSpeak NG source `build-espeak.sh` builds the natural voices' pronunciation from (B50). */
export function espeakSource(script) {
  const version = /^ESPEAK_VERSION=([\d.]+)$/m.exec(script)?.[1];
  const sha256 = /^ESPEAK_SHA256=([0-9a-f]{64})$/m.exec(script)?.[1];
  if (!version || !sha256) return null;
  return {
    version,
    file: `espeak-ng-${version}.tar.gz`,
    url: `https://github.com/espeak-ng/espeak-ng/archive/refs/tags/${version}.tar.gz`,
    sha256,
  };
}

const sha256Of = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');

/** Download `url` to `path` unless a file with the right SHA-256 is there; then check it. */
export async function fetchChecked({ file, url, sha256 }, folder) {
  const path = join(folder, file);
  if (existsSync(path) && sha256Of(path) === sha256) {
    console.log(`${file}: already here.`);
    return;
  }
  // A mirror can serve a bad copy: a wrong checksum is fetched again from the file's next mirror
  // (`mirrors.mjs`; other servers are tried again as they are), up to three places in all.
  const addresses = await downloadAddresses(url, 3);
  const places = addresses.length > 1 ? addresses : [url, url, url];
  for (const [index, address] of places.entries()) {
    console.log(index === 0 ? `Downloading ${file} …` : `Downloading ${file} again …`);
    const response = await fetch(address);
    if (!response.ok)
      throw new Error(`Download failed for ${file}: ${response.status} ${response.statusText}`);
    writeFileSync(path, Buffer.from(await response.arrayBuffer()));
    const got = sha256Of(path);
    if (got === sha256) return;
    if (index === places.length - 1)
      throw new Error(
        `Checksum mismatch for ${file}: expected ${sha256}, got ${got} (${places.length} downloads).`,
      );
    console.log(`Checksum mismatch for ${file} (try ${index + 1} of ${places.length}).`);
  }
}

/** The README that goes with the files. */
export function readme(version, ffmpeg, libreOffice, espeak) {
  const lines = [
    `The source code of the third-party programs Vedra Opus ${version} ships, for its release.`,
    '',
    'ffmpeg (LGPL 2.1 or later), built by ffmpeg/build-ffmpeg.sh from these archives:',
    ...ffmpeg.map((each) => `  ${each.file}  SHA-256 ${each.sha256}  (from ${each.url})`),
    '  The same script builds it for every system: bash build-ffmpeg.sh <mac|linux|win> <output folder>.',
    '  The Linux build is made on AlmaLinux 8 with gcc-toolset-13, so that it runs on glibc 2.28 and later.',
    '  nasm and pkgconf are tools for the build, not part of what is shipped.',
    '',
    `LibreOffice ${libreOffice.version} (MPL 2.0), from The Document Foundation:`,
    `  ${libreOffice.file}  SHA-256 ${libreOffice.sha256}  (from ${libreOffice.url})`,
    "  Vedra Opus ships The Document Foundation's own build, with files it does not need removed",
    '  (scripts/fetch-libreoffice.mjs); none of its files is changed. Its build also downloads',
    '  further third-party archives of its own, listed in download.lst inside the archive.',
    '',
    ...(espeak
      ? [
          `eSpeak NG ${espeak.version} (GPL 3.0 or later), for the natural voices' pronunciation, built`,
          '  to WebAssembly by espeak-ng/build-espeak.sh from:',
          `  ${espeak.file}  SHA-256 ${espeak.sha256}  (from ${espeak.url})`,
          '  linked with espeak-ng/vo-espeak.c (GPL 3.0 or later), which turns text into phonemes.',
          '  The Emscripten SDK the script names is a tool for the build, not part of what is shipped.',
          '',
        ]
      : []),
  ];
  return lines.join('\n');
}

async function main() {
  const outArg = process.argv.find((arg) => arg.startsWith('--out='));
  const out = resolve(outArg ? outArg.slice('--out='.length) : join(root, 'release-sources'));
  const buildScript = join(root, 'scripts', 'build-ffmpeg.sh');
  const ffmpeg = ffmpegSources(readFileSync(buildScript, 'utf8'));
  const shipped = libreOfficeVersion(
    readFileSync(join(root, 'scripts', 'fetch-libreoffice.mjs'), 'utf8'),
  );
  if (shipped !== LIBREOFFICE_SOURCE.version) {
    throw new Error(
      `fetch-libreoffice.mjs fetches LibreOffice ${shipped}, but the source pinned here is for ${LIBREOFFICE_SOURCE.version}.`,
    );
  }
  const { version } = JSON.parse(
    readFileSync(join(root, 'apps', 'desktop', 'package.json'), 'utf8'),
  );
  mkdirSync(join(out, 'ffmpeg'), { recursive: true });
  mkdirSync(join(out, 'libreoffice'), { recursive: true });
  for (const source of ffmpeg) await fetchChecked(source, join(out, 'ffmpeg'));
  copyFileSync(buildScript, join(out, 'ffmpeg', 'build-ffmpeg.sh'));
  await fetchChecked(LIBREOFFICE_SOURCE, join(out, 'libreoffice'));
  const espeakScript = join(root, 'scripts', 'build-espeak.sh');
  const espeak = espeakSource(readFileSync(espeakScript, 'utf8'));
  if (!espeak) throw new Error('build-espeak.sh names no eSpeak NG version and SHA-256.');
  mkdirSync(join(out, 'espeak-ng'), { recursive: true });
  await fetchChecked(espeak, join(out, 'espeak-ng'));
  copyFileSync(espeakScript, join(out, 'espeak-ng', 'build-espeak.sh'));
  copyFileSync(
    join(root, 'scripts', 'espeak', 'vo-espeak.c'),
    join(out, 'espeak-ng', 'vo-espeak.c'),
  );
  writeFileSync(join(out, 'README.txt'), readme(version, ffmpeg, LIBREOFFICE_SOURCE, espeak));
  console.log(`The sources are in ${out}: attach them to the release (docs/releasing.md).`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
