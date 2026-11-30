# B50: natural voices on every system

**Luke, 2026-11-29:** asked for a better voice than the system ones for narration, one that "runs on all devices". Offered Kokoro; chose to have its model **built into the installer** (rather than downloaded when first used).

## What

- **Kokoro** (Kokoro-82M, Apache 2.0) becomes a text-to-speech provider beside the system voices (P6.8), the same on Windows, macOS and Linux, offline.
  - Its voices are listed as `kokoro:<voice>`: British (Emma, Isabella, Alice, Lily, George, Lewis, Daniel, Fable) and American, each named with its accent.
  - Insert → Text to Speech… and Edit speech… list **Natural voices** first, then the system's. A natural voice is chosen by default when nothing was used before.
- The system voices stay as they are (P6.8). A project made with a Kokoro voice makes the same sound on any system.

## How

- **Where it runs: the editor's page, in a Web Worker,** with `kokoro-js` (Apache 2.0) on `@huggingface/transformers`, which uses ONNX Runtime's **WebAssembly** build there. No native module and no separate program (AGENTS.md: a native Node module needs Luke's say-so; this needs none).
  - Pronunciation is `phonemizer`, eSpeak NG compiled to WebAssembly. eSpeak NG is GPL-3.0, compatible with Vedra Opus's GPL-3.0-or-later; recorded in `docs/licences.md` and the third-party notices.
- **The model** (the 8-bit ONNX file, about 90 MB, and the voice files) ships in the app's resources (`resources/voices/kokoro/`), as LibreOffice and ffmpeg do, and is served to the page by the app's own protocol.
  - transformers.js is set to **never** reach the network: no remote models, its WebAssembly files from the app, not a CDN. The e2e "nothing leaves the machine" check covers it.
- **Making a sound:** the worker returns 24 kHz samples; the page encodes a WAV and sends it to main (`speech:importWav`), which puts it through the media pipeline like any other speech (an MP3, its length measured). Text over 5,000 characters is refused, as now; long text is spoken a sentence at a time and joined.
- **The saved format does not change:** `props.speech.voice` already holds `<provider>:<voice>`.

## Not in this package

- Other languages' voices (Kokoro's non-English voices need other pronunciation data).
- Cloud voices.
- Remaking the demo course's narration: that is B51.

## Done when

- [ ] A natural voice makes narration offline, inserted and edited as a system voice's is (e2e on Linux and the Mac, CI on all three systems).
- [ ] Nothing is fetched from outside the machine while it does (e2e).
- [ ] The installers carry the model, and the licences are recorded.
