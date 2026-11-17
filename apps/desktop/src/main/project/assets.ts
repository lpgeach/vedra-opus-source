import type { AssetMeta } from '@eloquent/model';
import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { copyFile, mkdir, open, stat, writeFile } from 'node:fs/promises';
import { basename, dirname, extname } from 'node:path';
import { assetPath } from './paths';

/** File types an author may import, by extension. Anything else is refused. */
const ASSET_TYPES: Record<string, { kind: AssetMeta['kind']; mimeType: string }> = {
  png: { kind: 'image', mimeType: 'image/png' },
  jpg: { kind: 'image', mimeType: 'image/jpeg' },
  jpeg: { kind: 'image', mimeType: 'image/jpeg' },
  gif: { kind: 'image', mimeType: 'image/gif' },
  webp: { kind: 'image', mimeType: 'image/webp' },
  svg: { kind: 'image', mimeType: 'image/svg+xml' },
  mp3: { kind: 'audio', mimeType: 'audio/mpeg' },
  m4a: { kind: 'audio', mimeType: 'audio/mp4' },
  wav: { kind: 'audio', mimeType: 'audio/wav' },
  ogg: { kind: 'audio', mimeType: 'audio/ogg' },
  mp4: { kind: 'video', mimeType: 'video/mp4' },
  webm: { kind: 'video', mimeType: 'video/webm' },
  woff2: { kind: 'font', mimeType: 'font/woff2' },
  ttf: { kind: 'font', mimeType: 'font/ttf' },
  otf: { kind: 'font', mimeType: 'font/otf' },
};

export const IMPORTABLE_EXTENSIONS = Object.keys(ASSET_TYPES);

export function mimeTypeForExtension(ext: string): string | undefined {
  return ASSET_TYPES[ext]?.mimeType;
}

/** The file is not a type Eloquent can import. `message` is safe to show the author. */
export class UnsupportedAssetError extends Error {
  constructor(fileName: string) {
    super(`"${fileName}" is not a supported file type.`);
    this.name = 'UnsupportedAssetError';
  }
}

export interface ImportedAsset {
  hash: string;
  meta: AssetMeta;
}

function sha256(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(filePath)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(hash.digest('hex')));
  });
}

/**
 * Pixel size from the file header, for the formats where that is a few fixed
 * bytes. Returns undefined when the format is not handled or the header is
 * not what it should be; dimensions are optional metadata.
 */
export function readImageSize(header: Buffer): { width: number; height: number } | undefined {
  // PNG: signature, then the IHDR chunk with big-endian width and height.
  if (
    header.length >= 24 &&
    header.readUInt32BE(0) === 0x89504e47 &&
    header.toString('latin1', 12, 16) === 'IHDR'
  ) {
    return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
  }
  // GIF: "GIF87a"/"GIF89a", then little-endian logical screen size.
  if (header.length >= 10 && header.toString('latin1', 0, 3) === 'GIF') {
    return { width: header.readUInt16LE(6), height: header.readUInt16LE(8) };
  }
  // JPEG: walk the segments to the first start-of-frame marker.
  if (header.length >= 4 && header[0] === 0xff && header[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < header.length && header[offset] === 0xff) {
      const marker = header[offset + 1]!;
      const isStartOfFrame =
        marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isStartOfFrame) {
        return { width: header.readUInt16BE(offset + 7), height: header.readUInt16BE(offset + 5) };
      }
      offset += 2 + header.readUInt16BE(offset + 2);
    }
  }
  return undefined;
}

async function readHeader(filePath: string, bytes: number): Promise<Buffer> {
  const handle = await open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(bytes);
    const { bytesRead } = await handle.read(buffer, 0, bytes, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

/** The longest narration kept: about three hours of WebM/Opus. */
export const MAX_RECORDING_BYTES = 256 * 1024 * 1024;

/**
 * Store a narration recorded in the editor (WebM with Opus sound, as
 * Chromium records) in the workspace's asset store, named by its SHA-256 like
 * any import. `takenAt` names it for the author ("Recording 14:05:09").
 */
export async function storeRecording(
  workspaceDir: string,
  bytes: Uint8Array,
  takenAt: Date,
): Promise<ImportedAsset> {
  if (bytes.byteLength === 0) throw new Error('The recording is empty.');
  if (bytes.byteLength > MAX_RECORDING_BYTES) throw new Error('The recording is too long to keep.');
  const hash = createHash('sha256').update(bytes).digest('hex');
  const target = assetPath(workspaceDir, hash, 'webm');
  await mkdir(dirname(target), { recursive: true });
  try {
    await writeFile(target, bytes, { flag: 'wx' });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
  const time = takenAt.toTimeString().slice(0, 8);
  return {
    hash,
    meta: {
      kind: 'audio',
      fileName: `Recording ${time}.webm`,
      ext: 'webm',
      mimeType: 'audio/webm',
      byteLength: bytes.byteLength,
    },
  };
}

/**
 * Copy a file into the workspace's asset store, named by the SHA-256 of its
 * contents, and describe it. Importing identical bytes again stores nothing new.
 */
export async function importAsset(
  workspaceDir: string,
  sourcePath: string,
): Promise<ImportedAsset> {
  const fileName = basename(sourcePath);
  const ext = extname(fileName).slice(1).toLowerCase();
  const type = ASSET_TYPES[ext];
  if (!type) throw new UnsupportedAssetError(fileName);

  const [hash, { size }] = await Promise.all([sha256(sourcePath), stat(sourcePath)]);
  const target = assetPath(workspaceDir, hash, ext);
  await mkdir(dirname(target), { recursive: true });
  try {
    // Fails if the file is already there, which is exactly the "already imported" case.
    await copyFile(sourcePath, target, 1 /* COPYFILE_EXCL */);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }

  const meta: AssetMeta = {
    kind: type.kind,
    fileName,
    ext,
    mimeType: type.mimeType,
    byteLength: size,
  };
  if (type.kind === 'image') {
    // 64 KiB covers JPEGs that carry large metadata blocks before the frame header.
    const imageSize = readImageSize(await readHeader(sourcePath, 64 * 1024));
    if (imageSize) Object.assign(meta, imageSize);
  }
  return { hash, meta };
}
