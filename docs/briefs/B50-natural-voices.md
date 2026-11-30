# B50: natural voices on every system

**Luke, 2026-11-29:** asked for a better voice than the system ones for narration, one that "runs on all devices". Offered Kokoro; chose to have its model **built into the installer** (rather than downloaded when first used).

## What

- **Kokoro** (Kokoro-82M, Apache 2.0) becomes a text-to-speech provider beside the system voices (P6.8), the same on Windows, macOS and Linux, offline.
  - Its voices are listed as `kokoro:<voice>`: British (Emma, Isabella, Alice, Lily, George, Lewis, Daniel, Fable) and American, each named with its accent.
  - Insert → Text to Speech… and Edit speech… list **Natural voices** first, then the system's. A natural voice is chosen by default when nothing was used before.
- The system voices stay as they are (P6.8). A project made with a Kokoro voice makes the same sound on any system.

## How

- **Where it runs: a worker thread of the app's main process** (`src/main/speech/kokoro-worker.ts`, its own file in the build), started the first time a natural voice speaks and kept, so the model loads once and the app never waits on it. It uses **ONNX Runtime Web** (its WebAssembly build, MIT) and **eSpeak NG 1.52.0, built by us to WebAssembly** (`scripts/build-espeak.sh`, with our wrapper `scripts/espeak/vo-espeak.c`; Luke, 2026-11-30: "do the build", rather than the `phonemizer` package, which does not say which eSpeak NG it holds): no native module, no separate program.
  - Not `kokoro-js`: its helper library (transformers.js) would install native modules (`onnxruntime-node`, `sharp`). Its text tidying and phoneme fixes (Apache 2.0) are followed in `kokoro-text.ts`.
  - Not the editor's page, as first planned: main already makes the system voices' speech (P6.8), and reads the model from disk without a protocol or CSP change.
  - Up to four threads (one core left for the app): measured on an M-series Mac, 8.7 s of speech in 4.8 s (13.3 s on one thread).
- **Offline by construction:** the worker replaces `fetch` with one that fails, so anything trying the network would fail the speech (and the e2e test).
- **eSpeak NG's build** goes to `vendor/kokoro/espeak/` (`espeak.mjs`, `espeak.wasm`, English data). CI builds it once in its own job (cached by the script's hash) and the checks and packages take it, as the Windows ffmpeg is. Its source, the script and the wrapper go with each release's sources (`collect-sources.mjs`).
- **The files** (`npm run fetch:kokoro`, pinned to a Hugging Face revision, each checked against its SHA-256) go to `vendor/kokoro/` (`model.onnx`, `tokenizer.json`, `voices/*.bin`, and ONNX Runtime's `ort/*.mjs|wasm` copied from npm), about 108 MB, and ship in the installers' `resources/voices/`. CI fetches them (cached) for the tests and packages.
- **Voices:** ten, the best graded by Kokoro's authors: British Emma, George, Isabella, Fable; American Heart, Bella, Nicole, Sarah, Michael, Fenrir. Listed first, under "Natural voices", then the system's under their own heading. The dialog's choice by language picks a natural one.
- **Making a sound:** the text is tidied (years, money, decimals, titles), split into pieces of at most 300 characters after sentences, each phonemised by eSpeak NG (`en` for British, `en-us` for American) and run through the model; the pieces are joined with a 0.12 s pause and written as a WAV, which the media pipeline makes an MP3, as for any speech.
- **`VEDRAOPUS_SPEECH=system`** leaves the natural voices out (for the system-voice tests); `none` leaves out all.
- **The saved format does not change:** `props.speech.voice` already holds `<provider>:<voice>` (`kokoro:bf_emma`).

## Not in this package

- Other languages' voices (Kokoro's non-English voices need other pronunciation data).
- Cloud voices.
- Remaking the demo course's narration: that is B51.

## Done when

- [x] A natural voice makes narration offline, inserted and edited as a system voice's is (e2e `natural-voices.spec.ts` on the Mac; CI on all three systems at the next release).
- [x] Nothing is fetched from outside the machine while it does: the worker cannot fetch (e2e passes with that in place).
- [ ] The installers carry the model (CI Package, at the next release), and the licences are recorded (`docs/licences.md`, Third-Party Notices). eSpeak NG's source offer: settled by building it ourselves.
