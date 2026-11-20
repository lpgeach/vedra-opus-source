# Third-party files we ship, and what their licences ask of us

This is a working record for the project. It is not legal advice; check anything important with a lawyer before a public release.

Libraries installed from npm are not listed here; their licences travel in `node_modules` and `package-lock.json`. electron-builder puts Electron's and Chromium's licence notices (`LICENSE.electron.txt`, `LICENSES.chromium.html`) in every package.

## ffmpeg (the media pipeline, P6.3)

- **What:** `ffmpeg` and `ffprobe` with their shared libraries (`libavcodec`, `libavformat`, `libavfilter`, `libavutil`, `libswresample`, `libswscale`, `libavdevice`).
  - They run as separate programs; nothing is linked into Vedra Opus.
  - Used to convert imported and recorded media to WebM (VP9, Opus) and MP3, and to make poster frames.
- **Build:** BtbN's FFmpeg-Builds, release `autobuild-2026-11-13-12-43`, ffmpeg `n8.1.3-35-gf1acb0a266`, the "lgpl-shared" variant, for Linux x64 and Windows x64.
  - The archives and their SHA-256 are pinned in `scripts/fetch-ffmpeg.mjs`.
  - The script stores the details again in `SOURCE.txt` beside the binaries.
  - There is no macOS build yet, so the pipeline is off on macOS.
- **Where it goes:**
  - development: `vendor/ffmpeg/<os>-<arch>/`, which git ignores and `npm run fetch:ffmpeg` fills;
  - installers: `resources/ffmpeg/` (electron-builder `extraResources`, Linux and Windows).
- **Licence: LGPL version 3.** The build uses `--enable-version3`, and `LICENSE.txt` in that folder holds the text. Its parts are under LGPL-compatible licences: libvpx, Opus, libaom and dav1d (BSD); LAME (LGPL); OpenH264 (BSD-2); and others.

### What the LGPL asks, and how we meet it

| Obligation                               | How                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ship the licence text with the binaries  | `LICENSE.txt` is copied next to them, and installers carry the folder whole.                                                                                                                                                                                                                                |
| Make the corresponding source available  | `SOURCE.txt` names the exact ffmpeg revision and BtbN's build scripts. Before a public release, keep a copy of that source (ffmpeg at `n8.1.3-35-gf1acb0a266`, and the libraries the build pulls in) where users can get it for at least three years, and say where in the app's notices. **Not done yet.** |
| Let users replace the library            | ffmpeg is a separate program with shared libraries in its own folder; a user can swap them. Nothing in Vedra Opus checks their hashes at run time.                                                                                                                                                          |
| Do not say ffmpeg is ours, and credit it | To do before release: an "About / third-party notices" page in the app (not built yet).                                                                                                                                                                                                                     |

### Patents, and why the build should change before a public release

- **Formats:** Luke chose WebM (VP9, Opus) and MP3 as the formats we produce. These are royalty-free, and MP3's patents have expired. We do not produce H.264 or AAC.
- **But this prebuilt build contains more than we use:**
  - an H.264 encoder (OpenH264, compiled in, so Cisco's patent licence for its own binaries does not apply);
  - an AAC encoder;
  - decoders for H.264, AAC and many other formats.

  Distributing those may raise patent-licence questions even though Vedra Opus never asks for them. The build is also large: about 170 MB of libraries.

- **Recommendation:** before public release, ship a minimal LGPL build of our own, made in CI for Linux, Windows and macOS. It should hold encoders for VP9, Opus, MP3 (LAME) and PNG, and decoders for the royalty-free formats authors import. It should hold **no H.264 or AAC code**. This needs CI (December).

### Reading H.264 and AAC (decided by Luke, 2026-11-17)

Patent licences cover decoding as well as encoding. Converting a camera's H.264/AAC file into WebM means reading it first, so whatever reads it is what needs the licence. Courses never contain H.264 or AAC either way: the pipeline's output is WebM and MP3.

- **Linux: only royalty-free formats.** No licensed system decoder exists there, so, as the free DaVinci Resolve does, Vedra Opus refuses **anything that needs a patent licence to decode** (Luke: "anything that requires a patent on linux should be refused").
  - **How:** an allow-list (`ROYALTY_FREE` in `main/media/normalise.ts`), so a format nobody listed is refused rather than let through.
  - **Video allowed:** VP8, VP9, AV1, Theora.
  - **Sound allowed:** Opus, Vorbis, FLAC, MP3 (its patents expired in 2017), PCM (WAV).
  - **Refused, among others:** H.264, H.265/HEVC, H.266, MPEG-2, MPEG-4 Part 2, ProRes, VC-1/WMV, AAC, Dolby Digital (AC-3, E-AC-3), DTS, Apple Lossless, AMR.
  - **What the author sees:** the import names the format and asks for the file to be converted first.
  - Set on Linux in `main/index.ts`, and tested.
  - **Caveat:** a patent pool (Sisvel) claims patents on VP9 and AV1, although Google and AOMedia publish them as royalty-free. VP9 is also our output format, so it stays allowed. Ask a lawyer about this along with the rest.
- **Windows and macOS: the operating system's decoders.** Media Foundation and AVFoundation come with licences from Microsoft and Apple. A small platform helper will read the file through them and hand the decoded picture and sound to our ffmpeg, which only encodes. That is to come with the minimal build. **Until then,** the prebuilt ffmpeg reads H.264/AAC on Windows (macOS has no pipeline yet).
- **Still open:**
  - Electron's own bundled codecs. Chromium in Electron includes H.264/AAC decoding for playback in the editor and Preview. Have a lawyer confirm how that is covered before release.
  - On Windows and macOS, which formats to read through the system decoders: the same allow-list plus what the OS licenses (H.264, H.265, AAC and the like).

## Icons and illustrations (P9.8)

Luke chose both sets (session 71). `scripts/build-library.mjs` downloads the pinned npm tarballs, checks their SHA-512, and turns the drawings into data in `apps/desktop/src/renderer/library/`. None of the packages' code is run or shipped. The notices are in `apps/desktop/resources/licences/`, which installers carry as `resources/licences/`.

- **Lucide** icons, `lucide-static` 1.77.0 (2,098 icons), https://lucide.dev.
  - **Licence: ISC.** It asks that the copyright notice and the permission notice go with copies. `lucide.txt` holds them; the app ships it, and the Insert dialog and Format panel name Lucide.
  - **Published courses (Luke, session 76):** a course that uses Lucide icons carries Lucide's whole notice, the Feather icons' MIT notice included, in `THIRD-PARTY-NOTICES.txt` beside `index.html`. SCORM manifests list it. Main reads the notices from `resources/licences/`, and `publishWeb` refuses to publish without one a course needs.
- **Open Doodles** by Pablo Stanley (33 drawings), https://www.opendoodles.com.
  - **Licence: CC0 1.0**, public domain; no notice is required, but we credit it in the dialog, in `open-doodles.txt`, and in a course's `THIRD-PARTY-NOTICES.txt` when it uses one.
  - They come from `react-open-doodles` 1.0.5, whose own code (MIT) is not shipped; its licence is kept in the same file.

## SCORM schema files (P5.2, P5.3)

- **What:** the SCORM 1.2 and SCORM 2004 (2nd and 4th edition) XML schema files written into LMS packages.
  - They are kept in `packages/publish/src/scorm12-schemas.ts` and `scorm2004-schemas.ts`, with their sources and SHA-256 hashes.
- **Source:** Rustici Software's schema bundles (scorm.com), licensed **CC BY 3.0**; the schemas are ADL's and IMS Global's, with their copyright notices kept inside them.
- **Asks:** credit (the header of each file, and the notices inside the schemas).
- **Not shipped:** the SCORM 2004 3rd edition's sequencing schemas. Their IMS notice requires anyone distributing them to register with IMS, and Luke decided not to (2026-11-17).

## Text-to-speech engines (P6.8): used, not shipped

- **espeak-ng** (Linux): GPL-3.0-or-later. Vedra Opus does not ship it. If the system has it installed, Vedra Opus runs it as a separate program, giving it text on standard input and reading back a WAV file. Nothing of espeak-ng is linked into or distributed with Vedra Opus, so its licence asks nothing of us. The sounds it makes belong to the author.
- **macOS `say`** and **Windows SAPI** are parts of the operating systems, used through their own command-line tools (not tested until December).
- Cloud voices and bundled engines (such as Piper) are not used; adding one is Luke's decision (docs/briefs/P6.8-text-to-speech.md).
