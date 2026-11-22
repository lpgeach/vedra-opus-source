/**
 * Importing a `.pptx` file into a workspace (docs/briefs/P11.1-pptx-import.md):
 * its parts read from the zip, within limits, and its pictures stored as the
 * project's media.
 */
import { createAudioObject, createVideoObject, findObject } from '@vedraopus/model';
import type { AssetMeta } from '@vedraopus/model';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join } from 'node:path';
import yauzl from 'yauzl';
import type { Entry } from 'yauzl';
import { importAsset, readImageSize } from '../../project/assets';
import type { MediaOptions } from '../../project/assets';
import { PatentedFormatError } from '../../media/normalise';
import { assetPath } from '../../project/paths';
import { convertPptx } from './convert';
import type { ConvertResult } from './convert';
import { PptxError } from './xml';

/** Limits on what a deck may hold, so a damaged or hostile file cannot fill the memory. */
const MAX_PART_BYTES = 200 * 1024 * 1024;
const MAX_TOTAL_BYTES = 1024 * 1024 * 1024;
const MAX_PARTS = 20_000;

const MIME: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

/** Every part of the zip, by name. */
export function readZipParts(path: string): Promise<Map<string, Uint8Array>> {
  return new Promise((resolve, reject) => {
    yauzl.open(path, { lazyEntries: true }, (error, zip) => {
      if (error || !zip) {
        reject(new PptxError('This is not a PowerPoint presentation (.pptx), or it is damaged.'));
        return;
      }
      const parts = new Map<string, Uint8Array>();
      let total = 0;
      zip.on('entry', (entry: Entry) => {
        if (entry.fileName.endsWith('/')) {
          zip.readEntry();
          return;
        }
        total += entry.uncompressedSize;
        if (
          parts.size >= MAX_PARTS ||
          entry.uncompressedSize > MAX_PART_BYTES ||
          total > MAX_TOTAL_BYTES
        ) {
          zip.close();
          reject(new PptxError('This presentation is too large to import.'));
          return;
        }
        zip.openReadStream(entry, (err, stream) => {
          if (err || !stream) {
            reject(new PptxError('This presentation is damaged: a part of it cannot be read.'));
            return;
          }
          const chunks: Buffer[] = [];
          stream.on('data', (chunk: Buffer) => chunks.push(chunk));
          stream.on('end', () => {
            parts.set(entry.fileName, new Uint8Array(Buffer.concat(chunks)));
            zip.readEntry();
          });
          stream.on('error', () =>
            reject(new PptxError('This presentation is damaged: a part of it cannot be read.')),
          );
        });
      });
      zip.on('end', () => resolve(parts));
      zip.on('error', () => reject(new PptxError('This presentation is damaged.')));
      zip.readEntry();
    });
  });
}

/** The deck at `path` as a project in `workspaceDir`, its pictures stored there. */
export async function importPowerPointFile(
  path: string,
  workspaceDir: string,
  /** The media pipeline (P6.3); without it, sound and video stay as reported placeholders. */
  media?: MediaOptions,
): Promise<ConvertResult> {
  const parts = await readZipParts(path);
  const assets: Record<string, AssetMeta> = {};
  const result = convertPptx(parts, {
    fileName: basename(path, extname(path)),
    storePicture: ({ name, ext, bytes }) => {
      const buffer = Buffer.from(bytes);
      const hash = createHash('sha256').update(buffer).digest('hex');
      if (!assets[hash]) {
        const target = assetPath(workspaceDir, hash, ext);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, buffer);
        assets[hash] = {
          kind: 'image',
          fileName: name,
          ext,
          mimeType: MIME[ext] ?? 'application/octet-stream',
          byteLength: buffer.length,
          ...(readImageSize(buffer.subarray(0, 64 * 1024)) ?? {}),
        };
      }
      return { hash };
    },
  });
  result.project.assets = { ...result.project.assets, ...assets };
  await importMedia(result, parts, workspaceDir, media);
  return result;
}

/**
 * Each sound and video through the media pipeline, into the stand-in's place
 * (part C). One that cannot be imported stays a placeholder, reported with why.
 */
async function importMedia(
  result: ConvertResult,
  parts: ReadonlyMap<string, Uint8Array>,
  workspaceDir: string,
  media: MediaOptions | undefined,
): Promise<void> {
  if (result.media.length === 0) return;
  const work = mkdtempSync(join(tmpdir(), 'vedraopus-pptx-media-'));
  try {
    for (const pending of result.media) {
      const place = findObject(result.project, pending.objectId);
      const bytes = parts.get(pending.partName);
      if (!place || !bytes) continue;
      const name = place.object.name;
      const fail = (why: string) =>
        result.report.push({
          slide: pending.slide,
          outcome: 'placeholder',
          what: `“${name}” ${why}`,
        });
      if (!media) {
        fail('could not be imported: the media tools are not installed');
        continue;
      }
      const file = join(work, basename(pending.partName));
      writeFileSync(file, bytes);
      try {
        const { hash, meta } = await importAsset(workspaceDir, file, media);
        const length = Math.max(0.1, meta.duration ?? 1);
        const made =
          meta.kind === 'video'
            ? createVideoObject(hash, length, place.object.frame, name)
            : createAudioObject(hash, length, place.object.frame, name);
        made.timing = { ...made.timing, start: place.object.timing.start };
        made.a11y = place.object.a11y;
        place.siblings[place.index] = made;
        result.project.assets[hash] = meta;
      } catch (error) {
        fail(
          error instanceof PatentedFormatError
            ? `could not be imported: it ${error.message}, which courses do not use (convert it to WebM or MP3)`
            : `could not be imported: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
