#!/usr/bin/env node
/**
 * Fetch the pinned LGPL ffmpeg build for this machine into
 * vendor/ffmpeg/<os>-<arch>/ (docs/briefs/P6.3-media-pipeline.md).
 *
 * The download is checked against its SHA-256 before anything is unpacked,
 * and only what the app runs is kept: ffmpeg, ffprobe, their shared
 * libraries and the licence. Does nothing when that folder is already there.
 * On a Mac it builds ffmpeg from pinned sources instead (scripts/build-ffmpeg-macos.sh,
 * about ten minutes; needs the Xcode Command Line Tools), as there is no prebuilt LGPL
 * build for macOS from the same source (Luke, 2026-11-23).
 *
 *   node scripts/fetch-ffmpeg.mjs [--force]
 */
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const RELEASE =
  'https://github.com/BtbN/FFmpeg-Builds/releases/download/autobuild-2026-11-13-12-43';
const BUILDS = {
  'linux-x64': {
    file: 'ffmpeg-n8.1.3-35-gf1acb0a266-linux64-lgpl-shared-8.1.tar.xz',
    sha256: '67b307fb2b07d2510a8d61cda583695560af1c76e355969e37133e66f98db7c4',
  },
  'win-x64': {
    file: 'ffmpeg-n8.1.3-35-gf1acb0a266-win64-lgpl-shared-8.1.zip',
    sha256: '57cb10e4703b88edf55aa49e94dee19fd12f555f82ed3493a8cd70c847699996',
  },
};

const os = { linux: 'linux', win32: 'win', darwin: 'mac' }[process.platform] ?? process.platform;
const target = `${os}-${process.arch}`;
const root = join(import.meta.dirname, '..');
const out = join(root, 'vendor', 'ffmpeg', target);
const force = process.argv.includes('--force');

if (os === 'mac') {
  if (existsSync(join(out, 'bin', 'ffmpeg')) && !force) {
    console.log(`ffmpeg is already in ${out}.`);
    process.exit(0);
  }
  if (spawnSync('xcode-select', ['-p']).status !== 0) {
    console.error(
      'Building ffmpeg on macOS needs the Xcode Command Line Tools: xcode-select --install',
    );
    process.exit(1);
  }
  console.log('Building ffmpeg for macOS from its pinned sources (about ten minutes) …');
  const built = spawnSync('bash', [join(root, 'scripts', 'build-ffmpeg-macos.sh'), out], {
    stdio: 'inherit',
  });
  process.exit(built.status ?? 1);
}

const build = BUILDS[target];
if (!build) {
  console.log(`No pinned ffmpeg build for ${target}; the media pipeline stays off here.`);
  process.exit(0);
}
if (existsSync(join(out, 'bin')) && !force) {
  console.log(`ffmpeg is already in ${out}.`);
  process.exit(0);
}

const work = mkdtempSync(join(tmpdir(), 'vedraopus-ffmpeg-'));
try {
  const archive = join(work, build.file);
  console.log(`Downloading ${build.file} …`);
  const response = await fetch(`${RELEASE}/${build.file}`);
  if (!response.ok) throw new Error(`Download failed: ${response.status} ${response.statusText}`);
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
  const sha256 = createHash('sha256').update(readFileSync(archive)).digest('hex');
  if (sha256 !== build.sha256) {
    throw new Error(
      `Checksum mismatch for ${build.file}: expected ${build.sha256}, got ${sha256}. Nothing was unpacked.`,
    );
  }
  const unpacked = join(work, 'unpacked');
  mkdirSync(unpacked);
  // bsdtar (macOS, Windows 10+) and GNU tar (Linux) both read these archives.
  const tar = spawnSync('tar', ['-xf', archive, '-C', unpacked], { stdio: 'inherit' });
  if (tar.status !== 0) throw new Error('Unpacking failed.');
  const top = join(unpacked, readdirSync(unpacked)[0]);

  rmSync(out, { recursive: true, force: true });
  mkdirSync(join(out, 'bin'), { recursive: true });
  const exe = os === 'win' ? '.exe' : '';
  for (const tool of ['ffmpeg', 'ffprobe'])
    cpSync(join(top, 'bin', tool + exe), join(out, 'bin', tool + exe));
  if (os === 'win') {
    for (const name of readdirSync(join(top, 'bin'))) {
      if (name.endsWith('.dll')) cpSync(join(top, 'bin', name), join(out, 'bin', name));
    }
  } else {
    // The binaries look for their libraries in ../lib ($ORIGIN/../lib).
    mkdirSync(join(out, 'lib'));
    for (const name of readdirSync(join(top, 'lib'))) {
      // The versioned names are symlinks; copyFileSync follows them, so real files land here.
      if (/\.so\.\d+$/.test(name)) copyFileSync(join(top, 'lib', name), join(out, 'lib', name));
    }
  }
  cpSync(join(top, 'LICENSE.txt'), join(out, 'LICENSE.txt'));
  writeFileSync(
    join(out, 'SOURCE.txt'),
    `ffmpeg ${build.file}\nfrom ${RELEASE}/${build.file}\nSHA-256 ${build.sha256}\nSource: https://github.com/BtbN/FFmpeg-Builds (build scripts) and https://git.ffmpeg.org/ffmpeg.git (n8.1.3-35-gf1acb0a266)\n`,
  );
  console.log(`ffmpeg is in ${out}.`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
