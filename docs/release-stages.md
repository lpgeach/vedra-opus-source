# Release stages

Luke, 2026-11-23: what is built now is **our first alpha**. Icons, branding and the like come in the beta.

## Alpha 1 (now)

**What it is:** everything in `docs/PLAN.md`, Phases 0 to 11, each phase reviewed, plus the release work done since:

- **R1:** our own LGPL ffmpeg on every system;
- **R2:** Help → Third-Party Notices…, and the source offer (`npm run collect:sources`);
- **R3:** Windows and macOS read H.264 and the like through their own decoders.

**How it is checked:**

- the full suites on Windows and Linux;
- the macOS VM;
- the unpacked, unsigned app built on each system, with the key end-to-end tests run against it (`logs/2026-11-23-session-108.md`).

**What it is not:**

- signed or notarised;
- tried by anyone but us;
- given its own icon or branding.

The app's version stayed `0.1.0` for alpha 1, which was not published.

## Alpha 2 (published 2026-11-24)

**What it is:** alpha 1, plus what Luke asked for while testing it:

- one title bar (B1);
- video playing in Preview and with the editor's timeline;
- Space to play;
- objects past the slide dimmed (B2).

**Where:**

- `v0.1.0-alpha.2`, a pre-release on GitHub, holding the unsigned Windows installer alone;
- `sources-0.1.0-alpha.2`, the third-party sources, beside it.

See `logs/2026-11-24-session-111.md`. No macOS or Linux package.

## Alpha 3 (published 2026-11-24)

**What it is:** alpha 2, plus:

- the 360° view fixed in a course opened from the disk (B3);
- the demo course, _The UK Space Industry in 2026_ (B4);
- importing Articulate Storyline courses, part A (B5).

**Where:**

- `v0.1.0-alpha.3`, a pre-release on GitHub at `81986ab`, holding the unsigned Windows installer alone;
- `sources-0.1.0-alpha.3`, the third-party sources (unchanged since alpha 2), beside it;
- both also in the **public** downloads repository, https://github.com/lpgeach/vedra-opus-releases (2026-11-24, `logs/2026-11-24-session-115.md`), the one to send people.

See `logs/2026-11-24-session-114.md`. No macOS or Linux package.

## Alpha 4 (published 2026-11-25)

The first macOS version, for Intel and Apple Silicon, alongside Windows, built by hand (Windows here, both Macs in the macOS VM). See `logs/2026-11-25-session-116.md`, "Alpha 4".

## Alpha 5 (published 2026-11-27)

**What it is:** alpha 4, plus:

- the brand: the logo, the app icon and Outfit as the typeface (B18);
- the ribbon in seven tabs, its new commands, the two panels on the right and the stage toolbar (B17);
- closing on Windows straight after an edit no longer hangs;
- TipTap 3 and Electron 45.5.0;
- **the first Linux version** (AppImage and `.deb`).

**Built by CI**, the first release to be: run 45999894618 on the public `vedra-opus-source`, at `eb008a8`, tagged `v0.1.0-alpha.5`. Every installer passed its smoke test on its own system, the Apple Silicon one on an Apple Silicon Mac. Both Mac apps are signed ad hoc; none is signed or notarised.

**Where** (both on the public downloads repository, https://github.com/lpgeach/vedra-opus-releases, as pre-releases):

- `v0.1.0-alpha.5`:
  - the Windows installer, its `.blockmap` and `latest.yml`;
  - both `.dmg`s;
  - the AppImage, the `.deb` and `latest-linux.yml`.
- `sources-0.1.0-alpha.5`: the ten third-party source files.

**SHA-256:**

```
49a2a8acf7b1f7e5a1a24522ff4950d0d3622c8459141a82c47c9dffb7187a3d  Vedra-Opus-0.1.0-alpha.5-x64.exe
269b30870e5d30688b68acae9d6218e2d4e01142c8234e9e9ace4bdfa22bf52e  Vedra-Opus-0.1.0-alpha.5-arm64.dmg
d2776f644e1c3f32c5a6f2d5609cdb3368c73bcc272fee6c0155ee49b24433f0  Vedra-Opus-0.1.0-alpha.5-x64.dmg
dac1b2248cf9c030da829a771962fadc6b0fe0740317fa514eedb09e2f2398bc  Vedra-Opus-0.1.0-alpha.5-x86_64.AppImage
1235bfddcb1a6519ae59ba8e868e9c4234e35b3cc1123bfac4cee3fc26f77f22  Vedra-Opus-0.1.0-alpha.5-amd64.deb
```

Saved format 41, so projects saved in alpha 5 do not open in alpha 4. The `.deb` still names the placeholder maintainer (`electron-builder.yml`). See `logs/2026-11-27-session-118.md`.

## Alpha 6 (published 2026-11-27)

**What it is:** alpha 5, plus:

- the Transitions tab as a gallery (B27);
- the Animations tab as galleries (B28);
- help for every feature (B26), published in `help/` on the downloads repository.

**Built by CI:** run 46022488234 on the public `vedra-opus-source`, at `9934cc8`, tagged `v0.1.0-alpha.6`. Every job passed, each installer's smoke test included. None is signed with a developer certificate or notarised.

**Where** (both on https://github.com/lpgeach/vedra-opus-releases, as pre-releases):

- `v0.1.0-alpha.6`: the Windows installer, its `.blockmap` and `latest.yml`; both `.dmg`s; the AppImage, the `.deb` and `latest-linux.yml`.
- `sources-0.1.0-alpha.6`: the ten third-party source files.

**SHA-256:**

```
22935c381eed2cc41fd5faa82ec54b33d451e382abbad92ca0dcfa3afba29779  Vedra-Opus-0.1.0-alpha.6-x64.exe
ee09748cd74e05b3541a9b72a996efe09652df8c9d3e6f108471641953e6871f  Vedra-Opus-0.1.0-alpha.6-arm64.dmg
6bd5dec4915676df829d0a2eef1f10e5523b7aef5055255e9862609243225f55  Vedra-Opus-0.1.0-alpha.6-x64.dmg
d790e6aa9cb4d39c853276b4195b62445c2c159764b894483a97a3310a1002c9  Vedra-Opus-0.1.0-alpha.6-x86_64.AppImage
97c1be4925e0591b096928aab9beeb5b547826e6b1f116880a519b14a6d322fe  Vedra-Opus-0.1.0-alpha.6-amd64.deb
```

Saved format 41, as alpha 5, so each opens the other's projects. The `.deb` still names the placeholder maintainer (`electron-builder.yml`). See `logs/2026-11-27-session-119.md`.

## Alpha 7 (published 2026-11-28)

**What it is:** alpha 6, plus:

- a Feedback button in the title bar (B29);
- Help → Vedra Opus Help, opening the published help (B30);
- the help's pictures retaken, and the video settings picture now showing a video.

**Built by CI:** run 46070946912 on the public `vedra-opus-source`, at `4ec0607`, tagged `v0.1.0-alpha.7`. Every job passed, each installer's smoke test included. None is signed with a developer certificate or notarised.

**Where** (both on https://github.com/lpgeach/vedra-opus-releases, as pre-releases):

- `v0.1.0-alpha.7`: the Windows installer, its `.blockmap` and `latest.yml`; both `.dmg`s; the AppImage, the `.deb` and `latest-linux.yml`.
- `sources-0.1.0-alpha.7`: the ten third-party source files.

**SHA-256:**

```
6a10f5af345b1c35d1c76717f4da1358ace850ff4a6ad749c31678c9858dc70e  Vedra-Opus-0.1.0-alpha.7-x64.exe
016ad9bc5bc07d788532911d49a36722140c41deaf06decceae178cb1c77b7eb  Vedra-Opus-0.1.0-alpha.7-arm64.dmg
7e610adc1b8340574b69cd2a526d3316a61d3eb70f546cf7f342cd9f03fc4810  Vedra-Opus-0.1.0-alpha.7-x64.dmg
757ff8c5a3c314ef1ad3f6857f560e9bff4aba25a33a9a0b89fe716c7ded70d1  Vedra-Opus-0.1.0-alpha.7-x86_64.AppImage
ecff5b8e37dc785580fdeefc1c6db69b5cdebfc405f137be2d8bb4d4240b9c2e  Vedra-Opus-0.1.0-alpha.7-amd64.deb
```

Saved format 41, as alpha 5 and 6. The `.deb` still names the placeholder maintainer (`electron-builder.yml`). See `logs/2026-11-28-session-121.md`.

## Alpha 8 (published 2026-11-29)

**What it is:** alpha 7, plus the first part of the alpha 8 plan (`docs/PLAN.md` §8): the views on the View tab (B31), Help in one click, About and the logo left to right (B32, B45), fuller right-click menus (B33), keyboard shortcuts (B34), empty panels that say what to do (B35), counts on panel tabs (B36), Object / Slide / Course on the right (B37), the Object panel organised (B19), the right panels' makeover, the course's title centred with the views under it and Preview and Publish top right, and, from feedback on the feedback site, saved themes, a fuller font list and imported fonts (B46, B47). The help's pages and pictures brought up to date.

**Built by CI:** run 46246779685 on the public `vedra-opus-source`, at `40c233b`, tagged `v0.1.0-alpha.8`. Every job passed. An earlier run (46201285865, at `5db5b1c`) failed on both Macs: a LibreOffice mirror served a bad copy, and the Intel Mac got the same wrong file again when re-run; `fetch-libreoffice.mjs` now tries the next mirror (PR #182), the source was published again and the tag, used by no release, moved to it.

**Where** (on https://github.com/lpgeach/vedra-opus-releases, as pre-releases): `v0.1.0-alpha.8` (the Windows installer, its `.blockmap` and `latest.yml`; both `.dmg`s; the AppImage, the `.deb` and `latest-linux.yml`) and `sources-0.1.0-alpha.8` (ten files).

**SHA-256:**

```
88d48f16b9225c9a3170f1d2943b5c391011789f3749d2ef6968b4fdbb300da9  Vedra-Opus-0.1.0-alpha.8-x64.exe
550fefccb07f7a72d54532da74e63b48eefd4efc01eec08128e696f69c67ab31  Vedra-Opus-0.1.0-alpha.8-arm64.dmg
cb7f992ae22869ddee667d5b1219b670321f79b0e34f39c10e11d68a239b369d  Vedra-Opus-0.1.0-alpha.8-x64.dmg
f1a0498d736edd1e074917bf2faf98924b5431adef470a4d0d8493835c566a89  Vedra-Opus-0.1.0-alpha.8-x86_64.AppImage
84e0dfc4ca7a473ba9698b0aecb313735490203434db0c338eb19b80520821b7  Vedra-Opus-0.1.0-alpha.8-amd64.deb
```

Saved format 41, as alpha 5 to 7. The notes thank the feedback's sender without naming them (Luke). See `logs/2026-11-28-session-122.md`.

## Alpha 9 (published 2026-11-30)

**What it is:** alpha 8, plus the rest of the alpha 8 plan and the next: glass across the app (B48, B49), File as a panel and Settings (B20), Course Settings as a page (B21), the Slides panel and timeline reworked (B22), recent steps and the save state in the title bar (B23), Find a command or slide (B24), the Overview's details, map and list (B25), emphasis animations (B38), named styles (B39), accessibility in one tab (B40), the script and course data exported, and review copies with comments (B41), version history (B42), a phone layout, first part (B43), natural voices on every system with eSpeak NG built by us (B50), and the demo course restyled and narrated by Emma (B51). The ribbon fits a 1024-pixel window (folding what it must); the help's pages and pictures brought up to date.

**Built by CI:** run 46429430774 on the public `vedra-opus-source`, tagged `v0.1.0-alpha.9`. Every job passed: Verify on three systems, the eSpeak NG and Windows ffmpeg builds, Package on four. Earlier runs at the same tag (which no release used, so it was moved each time) found: the ribbon folding on the 1024-pixel CI screens; the title bar's colour behind Windows' and Linux's window buttons; a LibreOffice download failing once; the panels' backdrop blur costing frames without a graphics card (performance test); and, in the packaged Linux app with no system voices, the natural voices' heading assumed by a test and then sorted out of order (a real fault, fixed).

**Where** (on https://github.com/lpgeach/vedra-opus-releases, as pre-releases): `v0.1.0-alpha.9` (the Windows installer, its `.blockmap` and `latest.yml`; both `.dmg`s; the AppImage, the `.deb` and `latest-linux.yml`) and `sources-0.1.0-alpha.9` (thirteen files: ffmpeg's and LibreOffice's as before, and eSpeak NG 1.52.0's archive, `build-espeak.sh` and `vo-espeak.c`).

**SHA-256:**

```
87dbefd740e117a74e558dab538263cf6b2c6e51bbff11d333cf2ffac3fd75f4  Vedra-Opus-0.1.0-alpha.9-x64.exe
9bc039fe52f0120a0367ff5705d7425b923ec7e952e5787c3f7dabaf313857d0  Vedra-Opus-0.1.0-alpha.9-arm64.dmg
1a7b0042aa33611725e2bd6598f94211286ce860f43e1d7ab494601b9c922921  Vedra-Opus-0.1.0-alpha.9-x64.dmg
710d185e3704bd60cb8eec42d1c3ee6e9391c036f5ade0b53099e83d815d2a35  Vedra-Opus-0.1.0-alpha.9-x86_64.AppImage
72c8f51735a04156bdbeaad4b145e5cbad54e29f4212ea90e0b33325ee3f5282  Vedra-Opus-0.1.0-alpha.9-amd64.deb
```

Titled **Vedra Opus alpha-9-public** on its release page (Luke: "this will be a public alpha release"); the tag, files and version keep `0.1.0-alpha.9`, so links and updates work.

Saved format 46 (alpha 8 was 41): projects saved in alpha 9 do not open in alpha 8. The installers are about 110 MB larger, for the natural voices. See `logs/2026-11-30-session-124.md`.

## Alpha 9.1 (published 2026-12-01)

**What it is:** alpha 9 with one fix, for Linux: its ffmpeg is built on AlmaLinux 8 (glibc 2.28) instead of the newest Ubuntu, whose glibc 2.43 alpha 9's ffmpeg needed, so speech and media failed on most distributions (feedback, 2026-12-01; pitfall #193). Windows and macOS take the same ffmpeg as alpha 9 from CI's cache; their installers differ only in the version number. Saved format 46, as alpha 9.

**Built by CI:** run 46615145494 on the public `vedra-opus-source`, tagged `v0.1.0-alpha.9.1`. Every job passed; the Apple Silicon Package job had to be re-run once, because GitHub had no Mac free ("not acquired by Runner"). The Linux Package job's check: the packaged ffmpeg needs glibc 2.28, the app 2.25; the published `.deb` was unpacked and checked again here.

**Where:** `v0.1.0-alpha.9.1` and `sources-0.1.0-alpha.9.1` (the same thirteen files as alpha 9; its README says where the Linux build is made), titled "Vedra Opus alpha-9.1-public". The releases repository's `announce-release.yml` ran on publishing but found no `DISCORD_RELEASES_WEBHOOK` secret and posted nothing, while passing; with the secret set, the run was re-run and posted it (14:03). The workflow now fails when the secret is missing.

**SHA-256:**

```
8d46808e6fd57367641b120198fa95d3b8d9a2dda614ba74dd07ed1e39562f0f  Vedra-Opus-0.1.0-alpha.9.1-x64.exe
a7299b8e2827fd04971d0f9c5e88d93eb9f4de2a62a725df56311a4f9add6a02  Vedra-Opus-0.1.0-alpha.9.1-arm64.dmg
d8e12a6b131032e405891b307aab343f26909271be4974607e3ba07e0302a0ac  Vedra-Opus-0.1.0-alpha.9.1-x64.dmg
83cc9bea6c98b6f113df2aa880a00640fd66409dcc8d807ba815b180cdd6b3fa  Vedra-Opus-0.1.0-alpha.9.1-x86_64.AppImage
b36b262daefd8bd1983532b720b5524460eb8d5cbdcde8b046471d993351a3b5  Vedra-Opus-0.1.0-alpha.9.1-amd64.deb
```

## Alpha 10 (published 2026-12-03)

**What it is:** alpha 9.1, plus the testers' bugs (B52) and suggestions (B53 to B58): custom triggers, linked styles and their states (B60), named theme colours, paragraph timing, bullet colours, "Resize text to fit"; the font size list, the marker's field names, removing unused media, no blur behind dialogs, copyable errors, Resize to Grow, a group's objects' states; and Send Report for crashes and errors (B59, F5 for a test report). Saved format 51 (alpha 9.1 was 46): projects saved in alpha 10 do not open in 9.1.

**Built by CI:** run 47121909588 on the public `vedra-opus-source`, tagged `v0.1.0-alpha.10`. Every job passed (Verify and Package on Windows, Ubuntu, macOS arm64 and macOS Intel; eSpeak NG and ffmpeg builds). The packaged Linux ffmpeg needs glibc 2.28, the app 2.25 (checked in the Package log). The `find-command` e2e was flaky once on macOS-15 Intel packaging but passed on retry in the same job.

**Where** (on https://github.com/lpgeach/vedra-opus-releases, as pre-releases): `v0.1.0-alpha.10` (Windows installer + blockmap + `latest.yml`; both `.dmg`s; AppImage + `.deb` + `latest-linux.yml`) and `sources-0.1.0-alpha.10` (thirteen files, as alpha 9.1).

**SHA-256:**

```
f9f934bbe44158705a3cc0c8fb703244464dc0d3e20d9663ebec780ad70ed5a9  Vedra-Opus-0.1.0-alpha.10-x64.exe
2c2267e6beebed2a9fdd5767782082a0f9d34045efeb208fa621444880c56799  Vedra-Opus-0.1.0-alpha.10-arm64.dmg
6c7335c415adf12d993a3e67d51cccacc035a186e8de3c1979f303cfddc5bd9b  Vedra-Opus-0.1.0-alpha.10-x64.dmg
34acafa1de664a6d8e71adea6578d8367795a7892943f59501434e92455c8e9a  Vedra-Opus-0.1.0-alpha.10-x86_64.AppImage
dc3cb60382af51d9dcc2478eea66168b566be2bc1969c8c8ccccb98c48f32ce1  Vedra-Opus-0.1.0-alpha.10-amd64.deb
```

Titled **Vedra Opus alpha-10-public** (Luke, 2026-12-01); the tag, files and version keep `0.1.0-alpha.10`.

## Beta (to come)

**Look and name:**

- the app's icon, on every system, and in the installers;
- branding: the name's presentation, the Welcome screen, the About and notices pages, the installer art;
- a real maintainer contact in `apps/desktop/electron-builder.yml` (the deb package needs one).

**Release machinery:**

- CI on all three systems (from December 2026), with axe-core;
- the Linux release built on the oldest distribution we support, so its ffmpeg runs there;
- Apple Silicon builds of ffmpeg and `vo-decode`;
- signing and notarisation with real certificates (`docs/releasing.md`); a real update served from GitHub releases;
- each release carrying its third-party source (`npm run collect:sources`).

**Checks with real things (Luke):**

- a real Mac:
  - Safari playing our VP9 video;
  - the 200-slide project opening in under 3 s;
- PowerPoint decks from PowerPoint, phone videos, H.265 on Windows, the handout opened in Word;
- the NVDA and VoiceOver pass;
- SCORM Cloud, a real LRS and a real cmi5 LMS.

**Before a public release:** a lawyer's look at what `docs/licences.md` lists:

- Electron's bundled H.264/AAC playback;
- the claims on VP9;
- the Visual C++ runtime beside LibreOffice.

**Decisions waiting for Luke:**

- the default text colour on fills (session 81);
- the arrow keys in right-to-left courses (session 84);
- the product licence (plan §10, #7).

## Publishing a pre-release

When Luke wants the alpha or a beta in someone's hands:

1. Set the version, for example `0.1.0-alpha.1`. A prerelease version is offered only to the Beta update channel (P11.4).
2. Run `npm run collect:sources`.
3. Publish as `docs/releasing.md` says, marked as a pre-release on GitHub.

Publishing is outward-facing, so it is Luke's step.
