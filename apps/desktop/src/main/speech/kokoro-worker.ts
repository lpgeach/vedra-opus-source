/**
 * The natural voices' worker thread (docs/briefs/B50-natural-voices.md): loads Kokoro once and
 * makes speech, so the app's main thread never waits on the model. ONNX Runtime runs as
 * WebAssembly (no native module); eSpeak NG (in `phonemizer`, also WebAssembly) gives the
 * phonemes. Nothing here reaches the network: the model, the voices and ONNX Runtime's files
 * are read from `dir`.
 *
 * Messages in: `{ id, text, voice, language, speed }`. Out: `{ id, samples }` or `{ id, error }`.
 */
import { readFile } from 'node:fs/promises';
import { join, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parentPort, workerData } from 'node:worker_threads';
import * as ort from 'onnxruntime-web';
import { phonemize } from 'phonemizer';
import {
  KOKORO_SAMPLE_RATE,
  PAUSES,
  PIECE_GAP,
  fixPhonemes,
  speechPieces,
  styleFor,
  tokenIds,
  tidyForSpeech,
} from './kokoro-text';
import type { KokoroVoice } from './kokoro-text';

export interface KokoroJob {
  id: number;
  text: string;
  /** The voice's file name, `bf_emma`. */
  voice: string;
  language: KokoroVoice['language'];
  /** 0.5 to 2; 1 is normal. */
  speed: number;
}

export type KokoroReply = { id: number; samples: Float32Array } | { id: number; error: string };

const { dir, threads } = workerData as { dir: string; threads: number };

// Offline by construction: anything in this thread that tried to fetch (a model, a voice,
// ONNX Runtime's files from a CDN) fails, and so does the speech, rather than reach out.
globalThis.fetch = () =>
  Promise.reject(new Error('The natural voices work offline: nothing is fetched.'));

ort.env.wasm.wasmPaths = pathToFileURL(join(dir, 'ort') + sep).href;
ort.env.wasm.numThreads = threads;

interface Model {
  session: ort.InferenceSession;
  vocabulary: Record<string, number>;
}

let model: Promise<Model> | null = null;
const voices = new Map<string, Float32Array>();

function loadModel(): Promise<Model> {
  model ??= (async () => {
    const [bytes, tokenizer] = await Promise.all([
      readFile(join(dir, 'model.onnx')),
      readFile(join(dir, 'tokenizer.json'), 'utf8'),
    ]);
    const vocabulary = (JSON.parse(tokenizer) as { model: { vocab: Record<string, number> } }).model
      .vocab;
    return { session: await ort.InferenceSession.create(bytes), vocabulary };
  })();
  return model;
}

async function loadVoice(name: string): Promise<Float32Array> {
  const known = voices.get(name);
  if (known) return known;
  if (!/^[a-z]{2}_[a-z]+$/.test(name))
    throw new Error('That voice is not one of the natural voices.');
  const bytes = await readFile(join(dir, 'voices', `${name}.bin`));
  const voice = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 4).slice();
  voices.set(name, voice);
  return voice;
}

/** A piece's phonemes: the words through eSpeak NG, the punctuation kept as it is. */
async function phonemesOf(piece: string, language: KokoroVoice['language']): Promise<string> {
  const parts: string[] = [];
  let at = 0;
  for (const match of piece.matchAll(PAUSES)) {
    if (match.index > at) parts.push(piece.slice(at, match.index));
    parts.push(match[0]);
    at = match.index + match[0].length;
  }
  if (at < piece.length) parts.push(piece.slice(at));
  const espeak = language === 'en-GB' ? 'en' : 'en-us';
  // Only `replace` with the global pattern: `test` would carry its position between calls.
  const said = await Promise.all(
    parts.map(async (part) =>
      part.replace(PAUSES, '') === '' ? part : (await phonemize(part, espeak)).join(' '),
    ),
  );
  return fixPhonemes(said.join(''), language);
}

async function speak(job: KokoroJob): Promise<Float32Array> {
  const { session, vocabulary } = await loadModel();
  const voice = await loadVoice(job.voice);
  const gap = new Float32Array(Math.round(PIECE_GAP * KOKORO_SAMPLE_RATE));
  const sounds: Float32Array[] = [];
  for (const piece of speechPieces(tidyForSpeech(job.text))) {
    const ids = tokenIds(await phonemesOf(piece, job.language), vocabulary);
    if (ids.length <= 2) continue;
    const output = await session.run({
      input_ids: new ort.Tensor('int64', BigInt64Array.from(ids, BigInt), [1, ids.length]),
      style: new ort.Tensor('float32', styleFor(voice, ids.length), [1, 256]),
      speed: new ort.Tensor('float32', Float32Array.of(job.speed), [1]),
    });
    if (sounds.length > 0) sounds.push(gap);
    sounds.push(output['waveform']!.data as Float32Array);
  }
  const samples = new Float32Array(sounds.reduce((sum, sound) => sum + sound.length, 0));
  let offset = 0;
  for (const sound of sounds) {
    samples.set(sound, offset);
    offset += sound.length;
  }
  return samples;
}

parentPort?.on('message', (job: KokoroJob) => {
  speak(job).then(
    (samples) =>
      // Handed over, not copied: a minute of speech is millions of samples.
      parentPort?.postMessage({ id: job.id, samples } satisfies KokoroReply, [
        samples.buffer as ArrayBuffer,
      ]),
    (error: unknown) =>
      parentPort?.postMessage({
        id: job.id,
        error: error instanceof Error ? error.message : String(error),
      } satisfies KokoroReply),
  );
});
