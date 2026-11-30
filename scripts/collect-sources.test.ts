import { mkdtempSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  espeakSource,
  fetchChecked,
  ffmpegSources,
  LIBREOFFICE_SOURCE,
  libreOfficeVersion,
  readme,
} from './collect-sources.mjs';

/** The source offer's collection (docs/briefs/R2-notices-and-sources.md). */

const script = (name: string) => readFileSync(join(import.meta.dirname, name), 'utf8');

describe('collecting the sources for a release', () => {
  it('takes ffmpeg’s sources from the build script itself, each with its checksum', () => {
    const sources = ffmpegSources(script('build-ffmpeg.sh'));
    expect(sources.map((each) => each.file)).toEqual([
      'ffmpeg-8.1.3.tar.xz',
      'libvpx-1.15.2.tar.gz',
      'opus-1.5.2.tar.gz',
      'lame-3.100.tar.gz',
      'zlib-1.3.1.tar.gz',
      'nasm-2.16.03.tar.xz',
      'pkgconf-2.3.0.tar.xz',
    ]);
    for (const each of sources) {
      expect(each.url).toMatch(/^https:\/\//);
      expect(each.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('offers the source of the LibreOffice version the app fetches', () => {
    expect(libreOfficeVersion(script('fetch-libreoffice.mjs'))).toBe(LIBREOFFICE_SOURCE.version);
    expect(LIBREOFFICE_SOURCE.url).toContain(`/src/${LIBREOFFICE_SOURCE.version}/`);
    expect(LIBREOFFICE_SOURCE.url.endsWith(LIBREOFFICE_SOURCE.file)).toBe(true);
  });

  it('offers eSpeak NG’s source as the build script pins it (B50)', () => {
    const espeak = espeakSource(script('build-espeak.sh'))!;
    expect(espeak).toEqual({
      version: '1.52.0',
      file: 'espeak-ng-1.52.0.tar.gz',
      url: 'https://github.com/espeak-ng/espeak-ng/archive/refs/tags/1.52.0.tar.gz',
      sha256: 'bb4338102ff3b49a81423da8a1a158b420124b055b60fa76cfb4b18677130a23',
    });
    expect(espeakSource('no pins here')).toBeNull();
  });

  it('says in the README what each file is', () => {
    const text = readme(
      '1.2.3',
      ffmpegSources(script('build-ffmpeg.sh')),
      LIBREOFFICE_SOURCE,
      espeakSource(script('build-espeak.sh'))!,
    );
    expect(text).toContain('eSpeak NG 1.52.0 (GPL 3.0 or later)');
    expect(text).toContain('espeak-ng/vo-espeak.c');
    expect(text).toContain('Vedra Opus 1.2.3');
    expect(text).toContain('ffmpeg-8.1.3.tar.xz  SHA-256 7138d28c');
    expect(text).toContain(LIBREOFFICE_SOURCE.file);
    expect(text).toContain('build-ffmpeg.sh <mac|linux|win>');
  });
});

/** A server that sends a bad copy for the first `bad` requests, then the good one. */
async function mirror(good: Buffer, bad: number) {
  let served = 0;
  const server = createServer((_request, response) => {
    served++;
    response.end(served <= bad ? Buffer.from('<html>not the file</html>') : good);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}/file`,
    served: () => served,
    close: () => server.close(),
  };
}

describe('downloading a source whose mirror serves a bad copy (alpha 8)', () => {
  const good = Buffer.from('the real archive');
  const sha256 = createHash('sha256').update(good).digest('hex');

  it('downloads it again until the checksum is right', async () => {
    const server = await mirror(good, 2);
    try {
      const folder = mkdtempSync(join(tmpdir(), 'vedraopus-sources-'));
      await fetchChecked({ file: 'a.tar.xz', url: server.url, sha256 }, folder);
      expect(readFileSync(join(folder, 'a.tar.xz'))).toEqual(good);
      expect(server.served()).toBe(3);
    } finally {
      server.close();
    }
  });

  it('gives up after three bad copies, saying so', async () => {
    const server = await mirror(good, 5);
    try {
      const folder = mkdtempSync(join(tmpdir(), 'vedraopus-sources-'));
      await expect(
        fetchChecked({ file: 'a.tar.xz', url: server.url, sha256 }, folder),
      ).rejects.toThrow(/Checksum mismatch for a\.tar\.xz.*\(3 downloads\)/);
      expect(server.served()).toBe(3);
    } finally {
      server.close();
    }
  });
});
