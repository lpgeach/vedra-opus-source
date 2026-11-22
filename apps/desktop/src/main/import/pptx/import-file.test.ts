import type { AudioObject, VideoObject } from '@vedraopus/model';
import { spawnSync } from 'node:child_process';
import { createWriteStream, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { afterAll, describe, expect, it } from 'vitest';
import { ZipFile } from 'yazl';
import { findMediaTools, vendorFolder } from '../../media/ffmpeg';
import { importPowerPointFile } from './import-file';
import { buildDeck, PIXEL_PNG } from './test-deck';

/** Sound and video from a deck, through the media pipeline (docs/briefs/P11.1-pptx-import.md, part C). */

const EMU = 9525;
const temp = mkdtempSync(join(tmpdir(), 'vo-pptx-media-test-'));
afterAll(() => rmSync(temp, { recursive: true, force: true }));

const tools = findMediaTools([
  process.env['VEDRAOPUS_FFMPEG_DIR'],
  vendorFolder(resolve(import.meta.dirname, '../../../../../..')),
]);

/** A picture-frame media object, as PowerPoint 2010 and later write one. */
const mediaPic = (id: number, name: string, kind: 'videoFile' | 'audioFile', x: number) =>
  `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}"/><p:cNvPicPr/><p:nvPr><a:${kind} r:link="rId${id}1"/><p:extLst><p:ext uri="{DAA4B4D4-6D71-4841-9C94-3DA1C1D0FE3B}"><p14:media xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main" r:embed="rId${id}2"/></p:ext></p:extLst></p:nvPr></p:nvPicPr><p:blipFill><a:blip r:embed="rIdPoster"/><a:stretch/></p:blipFill><p:spPr><a:xfrm><a:off x="${x * EMU}" y="0"/><a:ext cx="${320 * EMU}" cy="${180 * EMU}"/></a:xfrm></p:spPr></p:pic>`;

async function writeDeck(path: string, media: Record<string, Uint8Array>): Promise<void> {
  const parts = buildDeck({
    slides: [
      {
        shapes: mediaPic(4, 'Clip', 'videoFile', 0) + mediaPic(5, 'Narration', 'audioFile', 400),
        rels: {
          rId41: '../media/media1.webm',
          rId42: '../media/media1.webm',
          rId51: '../media/media2.wav',
          rId52: '../media/media2.wav',
          rIdPoster: '../media/image1.png',
        },
      },
    ],
    media: { ...media, 'ppt/media/image1.png': PIXEL_PNG },
  });
  const zip = new ZipFile();
  for (const [name, bytes] of parts) zip.addBuffer(Buffer.from(bytes), name);
  zip.end();
  await pipeline(zip.outputStream, createWriteStream(path));
}

describe('sound and video in a deck', () => {
  it('stay as reported placeholders when the media tools are not there', async () => {
    const deck = join(temp, 'no-tools.pptx');
    await writeDeck(deck, {
      'ppt/media/media1.webm': new Uint8Array([1, 2, 3]),
      'ppt/media/media2.wav': new Uint8Array([4, 5, 6]),
    });
    const { project, report } = await importPowerPointFile(deck, join(temp, 'ws-none'));
    const objects = project.scenes[0]!.slides[0]!.baseLayer.objects;
    expect(objects.map((object) => object.type)).toEqual(['shape', 'shape']);
    expect(JSON.stringify(objects[0])).toContain('[Video]');
    expect(report).toEqual([
      {
        slide: 1,
        outcome: 'placeholder',
        what: '“Clip” could not be imported: the media tools are not installed',
      },
      {
        slide: 1,
        outcome: 'placeholder',
        what: '“Narration” could not be imported: the media tools are not installed',
      },
    ]);
  });

  it.skipIf(!tools)('come through the media pipeline into the stand-ins’ places', async () => {
    const make = (name: string, args: string[]) => {
      const out = join(temp, name);
      const run = spawnSync(
        tools!.ffmpeg,
        ['-hide_banner', '-loglevel', 'error', '-y', ...args, out],
        {
          stdio: 'inherit',
        },
      );
      expect(run.status).toBe(0);
      return new Uint8Array(readFileSync(out));
    };
    const webm = make('clip.webm', [
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=320x180:rate=25:duration=2',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=2',
      '-c:v',
      'libvpx-vp9',
      '-c:a',
      'libopus',
      '-shortest',
    ]);
    const wav = make('voice.wav', ['-f', 'lavfi', '-i', 'sine=frequency=330:duration=1']);
    const deck = join(temp, 'with-media.pptx');
    await writeDeck(deck, { 'ppt/media/media1.webm': webm, 'ppt/media/media2.wav': wav });
    const { project, report } = await importPowerPointFile(deck, join(temp, 'ws-media'), {
      tools: tools!,
    });
    const [video, audio] = project.scenes[0]!.slides[0]!.baseLayer.objects as [
      VideoObject,
      AudioObject,
    ];
    expect(video.type).toBe('video');
    expect(video.name).toBe('Clip');
    expect(video.frame).toMatchObject({ x: 0, y: 0, width: 320, height: 180 });
    expect(video.props.length).toBeCloseTo(2, 0);
    expect(project.assets[video.props.asset]).toMatchObject({ kind: 'video', ext: 'webm' });
    expect(audio.type).toBe('audio');
    expect(project.assets[audio.props.asset]).toMatchObject({ kind: 'audio', ext: 'mp3' });
    expect(report).toEqual([]);
  });
});
