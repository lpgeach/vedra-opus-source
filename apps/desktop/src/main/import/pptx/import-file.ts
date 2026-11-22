/**
 * Importing a `.pptx` file into a workspace (docs/briefs/P11.1-pptx-import.md):
 * its parts read from the zip, within limits, and its pictures stored as the
 * project's media.
 */
import type { AssetMeta } from '@vedraopus/model';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname } from 'node:path';
import yauzl from 'yauzl';
import type { Entry } from 'yauzl';
import { readImageSize } from '../../project/assets';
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
  return result;
}
