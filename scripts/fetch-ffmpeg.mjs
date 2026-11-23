#!/usr/bin/env node
/**
 * Build the media pipeline's ffmpeg for this machine into
 * vendor/ffmpeg/<os>-<arch>/ (docs/briefs/R1-own-ffmpeg-builds.md): our own
 * minimal LGPL build from pinned, checksummed sources (scripts/build-ffmpeg.sh),
 * the same on every system, with no H.264 or AAC code (Luke, 2026-11-23).
 *
 * - macOS and Linux build natively (about ten minutes; the Xcode Command Line
 *   Tools, or build-essential).
 * - Windows builds through WSL, cross-compiled with mingw-w64 there.
 *
 * Does nothing when the folder is already there.
 *
 *   node scripts/fetch-ffmpeg.mjs [--force]
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const os = { linux: 'linux', win32: 'win', darwin: 'mac' }[process.platform] ?? process.platform;
const target = `${os}-${process.arch}`;
const root = join(import.meta.dirname, '..');
const out = join(root, 'vendor', 'ffmpeg', target);
const script = join(root, 'scripts', 'build-ffmpeg.sh');
const force = process.argv.includes('--force');

// macOS and Linux build natively for this machine; Windows is cross-compiled for x64.
const supported = os === 'mac' || os === 'linux' || (os === 'win' && process.arch === 'x64');
if (!supported) {
  console.log(`No ffmpeg build for ${target}; the media pipeline stays off here.`);
  process.exit(0);
}
const program = join(out, 'bin', os === 'win' ? 'ffmpeg.exe' : 'ffmpeg');
if (existsSync(program) && !force) {
  console.log(`ffmpeg is already in ${out}.`);
  process.exit(0);
}

console.log(`Building ffmpeg for ${target} from its pinned sources (about ten minutes) …`);
let built;
if (os === 'win') {
  // Through WSL: the Windows paths are handed over as WSL paths.
  const toWsl = (path) => {
    const result = spawnSync('wsl.exe', ['-e', 'wslpath', '-a', path.replace(/\\/g, '/')], {
      encoding: 'utf8',
    });
    if (result.status !== 0) {
      console.error(
        'Building ffmpeg on Windows needs WSL with build-essential and mingw-w64:\n' +
          '  wsl --install, then in WSL: sudo apt install build-essential mingw-w64',
      );
      process.exit(1);
    }
    return result.stdout.trim();
  };
  const sources = process.env['VEDRAOPUS_FFMPEG_SOURCES'];
  built = spawnSync(
    'wsl.exe',
    [
      '-e',
      'env',
      ...(sources ? [`VEDRAOPUS_FFMPEG_SOURCES=${toWsl(sources)}`] : []),
      'bash',
      toWsl(script),
      'win',
      toWsl(out),
    ],
    { stdio: 'inherit' },
  );
} else {
  if (os === 'mac' && spawnSync('xcode-select', ['-p']).status !== 0) {
    console.error(
      'Building ffmpeg on macOS needs the Xcode Command Line Tools: xcode-select --install',
    );
    process.exit(1);
  }
  built = spawnSync('bash', [script, os, out], { stdio: 'inherit' });
}
process.exit(built.status ?? 1);
