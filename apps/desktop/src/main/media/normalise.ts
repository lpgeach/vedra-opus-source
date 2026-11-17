/**
 * Turning imported and recorded media into files every current browser plays
 * and can seek in: MP3 for sound, WebM (VP9 and Opus) for video. Luke chose
 * these over H.264/AAC (docs/briefs/P6.3-media-pipeline.md).
 */
import { join } from 'node:path';
import { probe, runFfmpeg } from './ffmpeg';
import type { MediaTools, Probe } from './ffmpeg';

export type MediaPlan =
  | { action: 'keep' }
  | {
      action: 'remux' | 'convert';
      kind: 'audio' | 'video';
      ext: 'mp3' | 'webm';
      mimeType: string;
      args: string[];
    };

/**
 * Formats whose decoding is under patent licence. On Linux, where the system
 * has no licensed decoder of its own, Eloquent does not read them at all
 * (Luke, 2026-11-17; docs/licences.md). On Windows and macOS the operating
 * system's decoders are to read them (with our own ffmpeg build, December).
 */
export const PATENTED = { video: { h264: 'H.264' }, audio: { aac: 'AAC' } } as const;

/** A file in a format Eloquent will not read here. `message` is safe to show the author. */
export class PatentedFormatError extends Error {
  constructor(readonly format: string) {
    super(`uses ${format}`);
    this.name = 'PatentedFormatError';
  }
}

export interface PlanOptions {
  /** Refuse H.264 video and AAC sound (Linux). */
  refusePatented?: boolean;
}

const WEBM_VIDEO = new Set(['vp8', 'vp9']);
const WEBM_AUDIO = new Set(['opus', 'vorbis']);

/** What to do with a file ffprobe described. Throws for a file with neither sound nor picture. */
export function planFor(info: Probe, options: PlanOptions = {}): MediaPlan {
  if (options.refusePatented) {
    const video = info.video && PATENTED.video[info.video.codec as keyof typeof PATENTED.video];
    const audio = info.audio && PATENTED.audio[info.audio.codec as keyof typeof PATENTED.audio];
    if (video || audio) throw new PatentedFormatError([video, audio].filter(Boolean).join(' and '));
  }
  if (info.video) {
    const webm = info.container.split(',').includes('webm');
    if (
      webm &&
      WEBM_VIDEO.has(info.video.codec) &&
      (!info.audio || WEBM_AUDIO.has(info.audio.codec))
    ) {
      // Already right; copied into a fresh file so it has a seek index and a duration.
      return {
        action: 'remux',
        kind: 'video',
        ext: 'webm',
        mimeType: 'video/webm',
        args: ['-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy'],
      };
    }
    return {
      action: 'convert',
      kind: 'video',
      ext: 'webm',
      mimeType: 'video/webm',
      args: [
        '-map',
        '0:v:0',
        '-map',
        '0:a:0?',
        '-c:v',
        'libvpx-vp9',
        '-crf',
        '33',
        '-b:v',
        '0',
        '-deadline',
        'good',
        '-cpu-used',
        '5',
        '-row-mt',
        '1',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'libopus',
        '-b:a',
        '96k',
      ],
    };
  }
  if (info.audio) {
    if (info.audio.codec === 'mp3' && info.container.split(',').includes('mp3'))
      return { action: 'keep' };
    return {
      action: 'convert',
      kind: 'audio',
      ext: 'mp3',
      mimeType: 'audio/mpeg',
      args: ['-vn', '-map', '0:a:0', '-c:a', 'libmp3lame', '-q:a', '2'],
    };
  }
  throw new Error('has no sound or picture in it');
}

export interface Normalised {
  /** The file to store: the input itself when it was kept. */
  path: string;
  kind: 'audio' | 'video';
  ext: string;
  mimeType: string;
  info: Probe;
  changed: boolean;
}

/**
 * Probe `input`, and convert or remux it into `workDir` when it needs it.
 * `ext` is the input's own extension, kept when the file is kept.
 */
export async function normalise(
  tools: MediaTools,
  input: string,
  ext: string,
  mimeType: string,
  workDir: string,
  onProgress?: (fraction: number) => void,
  options: PlanOptions = {},
): Promise<Normalised> {
  const before = await probe(tools, input);
  const plan = planFor(before, options);
  if (plan.action === 'keep') {
    return {
      path: input,
      kind: before.video ? 'video' : 'audio',
      ext,
      mimeType,
      info: before,
      changed: false,
    };
  }
  const output = join(workDir, `converted.${plan.ext}`);
  await runFfmpeg(tools, input, plan.args, output, {
    duration: before.duration,
    ...(onProgress ? { onProgress } : {}),
  });
  const after = await probe(tools, output);
  return {
    path: output,
    kind: plan.kind,
    ext: plan.ext,
    mimeType: plan.mimeType,
    info: after,
    changed: true,
  };
}

/** Where a poster frame is taken: a second in, or a tenth of the way through a short video. */
export const posterTime = (duration: number | null) => Math.min(1, (duration ?? 0) / 10);

/** Save the frame at `seconds` as a PNG. */
export async function extractPoster(
  tools: MediaTools,
  video: string,
  seconds: number,
  output: string,
): Promise<void> {
  await runFfmpeg(tools, video, ['-ss', String(seconds), '-frames:v', '1', '-update', '1'], output);
}
