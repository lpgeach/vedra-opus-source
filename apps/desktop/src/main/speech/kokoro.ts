import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker } from 'node:worker_threads';
import { KOKORO_VOICES, wavFile } from './kokoro-text';
import type { KokoroJob, KokoroReply } from './kokoro-worker';
import type { SpeechProvider, SpeechVoice } from './providers';

/** Natural voices are saved as `kokoro:<voice file>`, as `kokoro:bf_emma`. */
export const KOKORO_PREFIX = 'kokoro:';

/**
 * Whether `dir` holds the natural voices: the model (npm run fetch:kokoro) and our eSpeak NG
 * (scripts/build-espeak.sh). vendor/kokoro in development, the app's resources/voices packaged.
 */
export function hasKokoro(dir: string): boolean {
  return [
    'model.onnx',
    'tokenizer.json',
    'espeak/espeak.wasm',
    'espeak/espeak-ng-data/en_dict',
  ].every((file) => existsSync(join(dir, file)));
}

/**
 * The natural voices (docs/briefs/B50-natural-voices.md): Kokoro, run in a worker thread
 * (`workerPath`, built from kokoro-worker.ts) started the first time it speaks and kept, so
 * the model is loaded once. Only the voices whose files are in `dir` are offered.
 */
export function kokoroProvider(dir: string, workerPath: string): SpeechProvider {
  let worker: Worker | null = null;
  let next = 0;
  const waiting = new Map<number, (reply: KokoroReply) => void>();
  const start = () => {
    if (worker) return worker;
    // Leave a core for the rest of the app; four is as fast as more (measured: 4.8 s vs 4.6 s).
    const threads = Math.max(1, Math.min(4, availableParallelism() - 1));
    const started = new Worker(workerPath, { workerData: { dir, threads } });
    started.on('message', (reply: KokoroReply) => {
      waiting.get(reply.id)?.(reply);
      waiting.delete(reply.id);
    });
    started.on('error', (error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      for (const reply of waiting.values()) reply({ id: -1, error: message });
      waiting.clear();
      worker = null;
    });
    // The app may quit with it idle.
    started.unref();
    worker = started;
    return started;
  };
  const voices = (): SpeechVoice[] =>
    KOKORO_VOICES.filter((voice) => existsSync(join(dir, 'voices', `${voice.id}.bin`))).map(
      (voice) => ({
        id: `${KOKORO_PREFIX}${voice.id}`,
        name: voice.name,
        language: voice.language,
      }),
    );
  return {
    id: 'kokoro',
    name: 'Natural voices',
    voices: async () => voices(),
    async speak(text, voice, rate, wavPath) {
      const known = KOKORO_VOICES.find((each) => `${KOKORO_PREFIX}${each.id}` === voice);
      if (!known) throw new Error('That voice is not one of the natural voices.');
      const job: KokoroJob = {
        id: (next += 1),
        text,
        voice: known.id,
        language: known.language,
        speed: Math.max(0.5, Math.min(2, rate)),
      };
      const reply = await new Promise<KokoroReply>((resolve) => {
        waiting.set(job.id, resolve);
        start().postMessage(job);
      });
      if ('error' in reply) throw new Error(`The natural voice could not speak: ${reply.error}`);
      if (reply.samples.length === 0) throw new Error('There is nothing to say.');
      await writeFile(wavPath, wavFile(reply.samples));
    },
  };
}
