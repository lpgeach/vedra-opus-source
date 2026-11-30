#!/usr/bin/env node
/**
 * Fetch the natural voices (docs/briefs/B50-natural-voices.md) into vendor/kokoro/:
 *
 * - Kokoro-82M's 8-bit ONNX model, its tokenizer and the voices we ship, from
 *   Hugging Face at a pinned revision, each checked against its SHA-256 below;
 * - ONNX Runtime's WebAssembly files, copied from node_modules/onnxruntime-web, which
 *   the app loads from beside the model (they cannot be bundled).
 *
 * Kokoro-82M and its voices are Apache 2.0 (docs/licences.md). Nothing here runs
 * a program. Does nothing for files already there with the right hash.
 *
 *   node scripts/fetch-kokoro.mjs [--force]
 */
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const REPOSITORY = 'onnx-community/Kokoro-82M-v1.0-ONNX';
const REVISION = '1939ad2a8e416c0acfeecc08a694d14ef25f2231';

/** Each file, where it goes in vendor/kokoro, and its SHA-256. */
export const KOKORO_FILES = [
  [
    'onnx/model_quantized.onnx',
    'model.onnx',
    'fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478',
  ],
  [
    'tokenizer.json',
    'tokenizer.json',
    '77a02c8e164413299b4b4c403b14f8e0e1c1b727db4d46a09d6327b861060a34',
  ],
  [
    'voices/bf_emma.bin',
    'voices/bf_emma.bin',
    '669fe0647f9dd04fcab92f1439a40eeb4c8b4ab1f82e4996fe3d918ce4a63b73',
  ],
  [
    'voices/bf_isabella.bin',
    'voices/bf_isabella.bin',
    '3754352c4aaa46d17f27654ab7518d65b62ad6163a0f55a5f4330c2da2c4e94f',
  ],
  [
    'voices/bm_george.bin',
    'voices/bm_george.bin',
    'c4b235a4c1f2cd3b939fed08b899ce9385638b763f7b73a59616c4fc9bd6c9bc',
  ],
  [
    'voices/bm_fable.bin',
    'voices/bm_fable.bin',
    'f889083196807b4adb15e9204252165f503b8d33d3982e681c52443c49d798f1',
  ],
  [
    'voices/af_heart.bin',
    'voices/af_heart.bin',
    'd583ccff3cdca2f7fae535cb998ac07e9fcb90f09737b9a41fa2734ec44a8f0b',
  ],
  [
    'voices/af_bella.bin',
    'voices/af_bella.bin',
    'f69d836209b78eb8c66e75e3cda491e26ea838a3674257e9d4e5703cbaf55c8b',
  ],
  [
    'voices/af_nicole.bin',
    'voices/af_nicole.bin',
    'cd2191ab31b914ed7b318416b0e4440fdf392ddad9106a060819aa600a64f59a',
  ],
  [
    'voices/af_sarah.bin',
    'voices/af_sarah.bin',
    '4409fbc125afabacc615d94db5398d847006a737b0247d6892b7a9a0007a2f0a',
  ],
  [
    'voices/am_michael.bin',
    'voices/am_michael.bin',
    '1d1f21dd8da39c30705cd4c75d039d265e9bc4a2a93ed09bc9e1b1225eb95ba1',
  ],
  [
    'voices/am_fenrir.bin',
    'voices/am_fenrir.bin',
    'c27989f741f7ee34d273a39d8a595cc0837d35f5ced9a29b7cc162614616df43',
  ],
];

/** ONNX Runtime's files the app loads at run time, from its package. */
const ORT_FILES = ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'];

const root = join(import.meta.dirname, '..');
const target = join(root, 'vendor', 'kokoro');
const force = process.argv.includes('--force');

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function fetchFile(from, to, hash) {
  const path = join(target, to);
  if (!force && existsSync(path) && sha256(readFileSync(path)) === hash) return false;
  const url = `https://huggingface.co/${REPOSITORY}/resolve/${REVISION}/${from}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status} ${response.statusText}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const got = sha256(bytes);
  if (got !== hash) throw new Error(`${from}: SHA-256 ${got}, expected ${hash}. Nothing kept.`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.part`, bytes);
  renameSync(`${path}.part`, path);
  return true;
}

async function main() {
  mkdirSync(target, { recursive: true });
  let fetched = 0;
  for (const [from, to, hash] of KOKORO_FILES) {
    if (await fetchFile(from, to, hash)) fetched += 1;
  }
  const require = createRequire(join(root, 'apps', 'desktop', 'package.json'));
  // Its Node entry is in dist/, beside the WebAssembly files.
  const ortDist = dirname(require.resolve('onnxruntime-web'));
  mkdirSync(join(target, 'ort'), { recursive: true });
  for (const file of ORT_FILES) copyFileSync(join(ortDist, file), join(target, 'ort', file));
  console.log(
    fetched === 0
      ? `The natural voices are already in ${target}.`
      : `Fetched ${fetched} natural-voice file(s) into ${target}.`,
  );
}

await main();
