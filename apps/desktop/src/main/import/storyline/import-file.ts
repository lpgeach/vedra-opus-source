/**
 * Importing a `.story` file into a workspace (docs/briefs/B5-storyline-import.md):
 * its media found and stored (sound and video through the media pipeline), then
 * the course converted, and checked as any project is.
 */
import { parseCaptions, parseProject, serializeProject } from '@vedraopus/model';
import type { AssetMeta, ParsedCaptions } from '@vedraopus/model';
import {
  closeSync,
  mkdtempSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { IMPORTABLE_EXTENSIONS, importAsset, readImageSize } from '../../project/assets';
import { runFfmpeg } from '../../media/ffmpeg';
import type { MediaOptions } from '../../project/assets';
import type { ImportStep } from '../progress';
import { PatentedFormatError } from '../../media/normalise';
import { convertStoryline } from './convert';
import type { ConvertResult, PlacedMedia } from './convert';
import { resolveMedia } from './media';
import { readStorylinePackage } from './package';

/** The extension a stored part is imported as: Storyline keeps MP4 video as `.mpeg`. */
const importExtension = (kind: string, part: string) => {
  const ext = part.slice(part.lastIndexOf('.') + 1).toLowerCase();
  if (kind === 'video' && (ext === 'mpeg' || ext === 'mpg')) return 'mp4';
  return ext === 'jpeg' ? 'jpg' : ext;
};

/** The course at `path` as a project in `workspaceDir`, its media stored there. */
export async function importStorylineFile(
  path: string,
  workspaceDir: string,
  fileName: string,
  /** The media pipeline (P6.3); without it, sound and video are reported and left out. */
  media?: MediaOptions,
  /** Each stage as it starts, and each media file as it is brought in (B7). */
  onProgress?: (step: ImportStep) => void,
): Promise<ConvertResult> {
  onProgress?.({ stage: 'reading', done: 0, total: 0 });
  const pkg = await readStorylinePackage(path);
  const resolved = resolveMedia(pkg);
  // Closed captions are files too (`.vtt`), each named by its video's or sound's `ccG`
  // (B5 part C): they are read here, and go onto their media as it is converted.
  const captionParts = new Map(
    [...resolved.files].filter(([g]) => resolved.items.get(g)?.type === 'vtt'),
  );
  for (const g of captionParts.keys()) resolved.files.delete(g);
  const captions = new Map<string, ParsedCaptions>();
  const placed = new Map<string, PlacedMedia>();
  const assets = new Map<string, AssetMeta>();
  const problems: string[] = [];
  const work = mkdtempSync(join(tmpdir(), 'vedraopus-storyline-'));
  try {
    // A guessed picture whose course recorded its pixel size is settled by the candidates' own:
    // they come out of the zip with the rest, and the one of that size is it.
    const sized = resolved.guesses.filter((g) => resolved.items.get(g)?.size);
    const extracted = await pkg.extractAll(
      new Set([
        ...resolved.files.values(),
        ...captionParts.values(),
        ...sized.flatMap((g) => resolved.candidates.get(g) ?? []),
      ]),
      work,
    );
    for (const [g, part] of captionParts) {
      const file = extracted.get(part);
      if (file) captions.set(g, parseCaptions(readFileSync(file, 'utf8')));
    }
    for (const g of sized) {
      const want = resolved.items.get(g)!.size!;
      const matching = (resolved.candidates.get(g) ?? []).filter((part) => {
        const file = extracted.get(part);
        if (!file) return false;
        const header = Buffer.alloc(64 * 1024);
        const fd = openSync(file, 'r');
        try {
          const size = readImageSize(header.subarray(0, readSync(fd, header, 0, header.length, 0)));
          return size?.width === want.width && size.height === want.height;
        } finally {
          closeSync(fd);
        }
      });
      if (matching.length === 1) {
        resolved.files.set(g, matching[0]!);
        resolved.guesses = resolved.guesses.filter((each) => each !== g);
        resolved.guessed = resolved.guesses.length;
      }
    }
    // One stored asset for each file, however many items share it.
    const byPart = new Map<string, PlacedMedia | null>();
    const total = new Set(resolved.files.values()).size;
    onProgress?.({ stage: 'media', done: 0, total });
    for (const [g, part] of resolved.files) {
      const item = resolved.items.get(g)!;
      if (!byPart.has(part)) {
        const done = byPart.size;
        const shown = item.name || part.slice(part.lastIndexOf('/') + 1);
        onProgress?.({ stage: 'media', done, total, file: shown, fraction: 0 });
        // The pipeline's own progress through this file, passed on to the cover too.
        const tracked: MediaOptions | undefined = media && {
          ...media,
          onProgress: (converting, fraction) => {
            media.onProgress?.(converting, fraction);
            onProgress?.({ stage: 'media', done, total, file: shown, fraction });
          },
        };
        const file = extracted.get(part);
        let result: PlacedMedia | null = null;
        if (file) {
          const named = `${file}.${importExtension(item.kind, part)}`;
          renameSync(file, named);
          try {
            if (item.kind !== 'picture' && !media) {
              problems.push(
                `“${item.name}” could not be imported: the media tools are not installed`,
              );
            } else {
              // A picture of a type the app does not take (TIFF, BMP) comes in as a PNG,
              // converted by ffmpeg (B5 part C).
              let source = named;
              const ext = named.slice(named.lastIndexOf('.') + 1).toLowerCase();
              if (item.kind === 'picture' && !IMPORTABLE_EXTENSIONS.includes(ext)) {
                if (!media) throw new Error(`${ext.toUpperCase()} pictures need the media tools`);
                source = `${file}.png`;
                await runFfmpeg(media.tools, named, ['-frames:v', '1'], source);
              }
              const asset = await importAsset(
                workspaceDir,
                source,
                item.kind === 'picture' ? undefined : tracked,
              );
              result = {
                hash: asset.hash,
                kind:
                  asset.meta.kind === 'video'
                    ? 'video'
                    : asset.meta.kind === 'audio'
                      ? 'audio'
                      : 'image',
                ...(asset.meta.duration !== undefined ? { duration: asset.meta.duration } : {}),
              };
              assets.set(asset.hash, asset.meta);
            }
          } catch (error) {
            problems.push(
              error instanceof PatentedFormatError
                ? `“${item.name}” could not be imported: it ${error.message}, which this system cannot convert`
                : `“${item.name}” could not be imported: ${error instanceof Error ? error.message : String(error)}`,
            );
          }
        }
        byPart.set(part, result);
      }
      const result = byPart.get(part);
      if (result) placed.set(g, result);
    }
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  onProgress?.({ stage: 'slides', done: 0, total: 0 });
  const result = convertStoryline(pkg, {
    fileName,
    media: (g) => placed.get(g) ?? null,
    captions: (g) => captions.get(g) ?? null,
  });
  result.project.assets = Object.fromEntries(assets);
  for (const problem of problems)
    result.report.unshift({ slide: null, outcome: 'skipped', what: problem });
  if (resolved.guessed > 0) {
    result.report.unshift({
      slide: null,
      outcome: 'approximated',
      what: `${resolved.guessed} media item${resolved.guessed > 1 ? 's were' : ' was'} matched to one of several identical-looking files`,
    });
  }
  // As any project: whatever the converter made must be valid, or the import fails here.
  onProgress?.({ stage: 'checking', done: 0, total: 0 });
  result.project = parseProject(JSON.parse(serializeProject(result.project)));
  return result;
}
