# Handover: picking the work up on another computer

**Written:** 2026-11-18, at the end of session 47; updated at the end of session 50 with the WSL Linux test bed, at the end of sessions 51 to 55 (P7.3 to P7.7), and at the end of sessions 65 (P9.1) and 66 (the Vedra Opus rename), and since at the end of each session, so Luke can carry on from another computer with the same Claude account.

Claude's memory files stay on the computer they were made on. Everything a new machine needs is therefore here, in the repository: the standing instructions, the setup, and where the work stopped.

## 0. Start here: alpha 10 is building; finish publishing it (session 127, 2026-12-03)

**Handed to another agent (opencode) to wait for CI and finish the release.** Luke, 2026-12-03: "write a handover so opencode can take over waiting". Read `AGENTS.md` first; its rules apply (no AI attribution anywhere, never weaken a check, push to `public` only for this release). Everything for alpha 10 is merged on `master`; the source is on `public` and tagged. What is left is waiting for CI, then publishing. Session 127's log, `logs/2026-12-03-session-127.md`, says how it got here.

### Where it stands

- **Source:** `master` (`ba3b2d4` and later records) = `public/master` `bf48e6c` "Vedra Opus 0.1.0-alpha.10", tagged `v0.1.0-alpha.10` on `public` (the tag was moved twice; no release was made from the earlier commits).
- **CI run:** **47121909588** on `lpgeach/vedra-opus-source`, started 14:01 UTC. Watch it: `gh run watch 47121909588 --repo lpgeach/vedra-opus-source --exit-status`. The run before (47082580288) failed in four places, all fixed in this one (session 127's log): LibreOffice's republished macOS installers (new SHA-256s, checked), the dialog's dim under Reduce transparency, and the F5 test.
- **Third-party sources:** collected and checked in `release-sources/` (ignored by git). Rerunning `npm run collect:sources` downloads nothing and checks them again.
- **Ko-fi:** `apps/desktop/release/0.1.0-alpha.10/kofi/kofi-post.txt` and `vedra-opus-alpha-10.png`, ready for Luke to post by hand (Ko-fi has no posting API).
- **Downloads repository** (`~/Repositories/vedra-opus-releases`): branch `alpha-10-help` holds the help's words and pictures for alpha 10, pushed, **not merged**: merge it only once the release is published.
- **Feedback site:** every alpha 9 entry is done and off Discord; Luke's own test report is left for him. Nothing to do there.

### If CI fails

- A job GitHub could not start (no runner, especially macOS): `gh run rerun 47121909588 --repo lpgeach/vedra-opus-source --failed`.
- A real failure: read it (`gh api --allow-escape-sequences repos/lpgeach/vedra-opus-source/actions/jobs/<job id>/logs`; the failing tests' reports are the run's `playwright-report-*` artifacts). Fix it on a `wp/` branch in this repository (`origin`), merge it, then publish the tree again and move the tag:

  ```bash
  git fetch public
  C=$(git commit-tree 'master^{tree}' -p public/master -m "Vedra Opus 0.1.0-alpha.10")
  git push public "${C}:refs/heads/master"
  git push --force public "${C}:refs/tags/v0.1.0-alpha.10"
  ```

  In zsh write `"${C}:…"` with braces (`$C:r` is a zsh modifier). Before pushing, the privacy check in `docs/releasing.md` ("Publishing the source", step 1).

- Never skip or loosen a test to get green. If unsure, stop and tell Luke.

### When CI passes: publish (as alpha 9.1 was, session 125)

1. **Download** the four installer artifacts (`vedraopus-windows-latest`, `vedraopus-ubuntu-latest`, `vedraopus-macos-latest`, `vedraopus-macos-15-intel`; not the ffmpeg, eSpeak or report ones):

   ```bash
   for a in windows-latest ubuntu-latest macos-latest macos-15-intel; do
     gh run download 47121909588 --repo lpgeach/vedra-opus-source -n vedraopus-$a -D apps/desktop/release/0.1.0-alpha.10/$a
   done
   ```

2. **Check each installer** against its feed file before anything else: `latest.yml` (Windows), `latest-linux.yml` (Linux) and `latest-mac.yml` (each Mac) list every file's `url`, `sha512` (base64) and `size`. Compute each file's SHA-512 (base64) and size and compare; all five must match (`.exe`, both `.dmg`s, `.AppImage`, `.deb`). Then **rename** each from `Vedra Opus-…` to `Vedra-Opus-…`, the names the feed files give: `Vedra-Opus-0.1.0-alpha.10-x64.exe` (and its `.blockmap`), `-arm64.dmg`, `-x64.dmg`, `-x86_64.AppImage`, `-amd64.deb`.
3. **Linux's glibc:** the Package (ubuntu-latest) job's log says what the packaged app's ffmpeg needs; it must be 2.28 or lower (alpha 9.1's fix). `bash scripts/check-glibc.sh 2.28 <files>` checks binaries where `objdump` is available.
4. **SHA-256s into the notes:** `docs/release-notes/0.1.0-alpha.10.md` has five `<sha256>` placeholders (Windows; Apple Silicon and Intel; AppImage and .deb). `shasum -a 256 <file>` on macOS. Commit that on a `wp/` branch with the rest of the records (step 10).
5. **Draft the sources release** on `lpgeach/vedra-opus-releases`: tag `sources-0.1.0-alpha.10`, target `main`, **prerelease**, title "Third-party source for Vedra Opus alpha-10-public", every file in `release-sources/` (`ffmpeg/*`, `libreoffice/*`, `espeak-ng/*`, `README.txt`), and alpha 9.1's body with 9.1 changed to 10 (`gh release view sources-0.1.0-alpha.9.1 --repo lpgeach/vedra-opus-releases --json body --jq .body`). Use `--draft`.
6. **Draft the app's release:** tag `v0.1.0-alpha.10`, target `main`, **prerelease**, title "Vedra Opus alpha-10-public" (Luke, 2026-12-01), body = the release notes file with the SHA-256s filled in. Upload the `.exe`, its `.blockmap` and `latest.yml`; both `.dmg`s; the AppImage, the `.deb` and `latest-linux.yml`. Not `latest-mac.yml` and not the `.dmg` blockmaps (macOS cannot update in place). `--draft`.
7. **Check every upload:** `gh release view <tag> --repo lpgeach/vedra-opus-releases --json assets --jq '.assets[] | "\(.name) \(.digest)"'`; each `sha256:` digest must equal the local file's SHA-256.
8. **Publish the sources first, then the app** (`gh release edit <tag> --repo lpgeach/vedra-opus-releases --draft=false`). Publishing the app runs `announce-release.yml` there, which posts to the testers' Discord: check that run passed (`gh run list --repo lpgeach/vedra-opus-releases --limit 3`). It fails if its secret is missing; then tell Luke, don't guess.
9. **Downloads page:** in `~/Repositories/vedra-opus-releases`, merge `alpha-10-help` into `main`, then update `README.md` from 9.1 to 10: the "Latest" line, every download link and size (MB, as GitHub lists them), the SHA-256 block, the PowerShell/Terminal/Linux examples, and the compatibility line: projects saved in alpha 10 do not open in 9.1 or earlier (format 51; new: paragraph timing, named theme colours, linked styles and their states, custom triggers). Check every link answers 200. Commit with a plain message (no attribution) and push.
10. **Records here** (one `wp/` branch, a PR, merged with the subject "Merge pull request #N from lpgeach/<branch> [skip ci]"; commits end in `[skip ci]`): the notes' SHA-256s; `docs/release-stages.md`'s Alpha 10 entry (published, with the date, CI run and what was checked); this section (alpha 10 published; next: wait for Luke and the testers' feedback); `skills/project-specific.md` "Current State"; a session log `logs/2026-12-03-session-128.md` (or the date you finish) saying what ran and what was **not** checked.
11. **Tell Luke:** the release link, that the Discord announcement posted, and that the Ko-fi post and screenshot are in `apps/desktop/release/0.1.0-alpha.10/kofi/`.

**Don't:** start private-repo CI by hand (commits carry `[skip ci]`); push to `public` except as above; store any password or webhook address in a file; name testers or their details in records; open the app on Luke's desktop.

**An Apple Silicon Mac is now set up** (`~/Repositories/project-eloquent`, with `vedra-opus-releases` and `vedra-opus-feedback` beside it):

- Node 24.22.3 and `gh` 2.106.0 are unpacked in `~/.local/opt`, not on the `PATH`:

  ```bash
  export PATH="$HOME/.local/opt/node-v24.22.3-darwin-arm64/bin:$HOME/.local/opt/gh_2.106.0_macOS_arm64/bin:$PATH"
  ```

- `gh` is logged in as `lpgeach`; the `public` remote is added.
- ffmpeg, LibreOffice and Playwright's browsers are fetched.
- **Git identity:** set globally to `lpgeach-mac` with the GitHub noreply address.
- **No `samples/` folder.**
- **e2e runs here silently** (session 120, pitfall #181). Luke allows it as long as it stays silent.

### Still open for Luke

- **The `.deb`'s maintainer:** the placeholder `maintainers@vedraopus.invalid` (`apps/desktop/electron-builder.yml`) stays, as Luke decided on 2026-11-28. Don't ask again.
- **Next, after alpha 10 is published:** wait for Luke's and the testers' feedback. Open in the plan: B43's later parts (tablet and more), B44 (Luke: not now). No builds until he asks.
- **New on this Mac (session 124):** `vendor/kokoro/` (the natural voices, `npm run fetch:kokoro`) and `vendor/kokoro/espeak/` (`npm run build:espeak`; its work folder `vendor/.espeak-build/` holds the Emscripten SDK and can be deleted). The GitHub sign-in now has the `workflow` scope, needed to push changes to `.github/workflows/`.

## 1. Where the work is

- **`master`:** all of Phase 8 and its review (PRs #62 to #68), P9.1 (PR #69), the Vedra Opus rename (PR #70), P9.2 (PR #71), P9.3 (PR #72), P9.4 (PR #73), P9.5 (PR #74), P9.6 (PR #75), P9.7 (PR #76), P9.8 (PR #77), P9.9 (PR #78), P9.10 (PR #79) and P9.11 (PR #80).
- **The Phase 9 review** (PR #81): `logs/2026-11-20-session-76.md`.
- **Phase 9 follow-ups** (Luke's decisions on icon notices and drop targets, PR #82): `logs/2026-11-20-session-77.md`.
- **P10.1 accessibility**, in three parts (`docs/briefs/P10.1-accessibility.md`):
  - part A (PR #83): `logs/2026-11-20-session-78.md`;
  - part B (keyboard dragging, the Tab order, format 35, PR #84): `logs/2026-11-21-session-79.md`;
  - part C (the text view, remembered settings, contrast, PR #85): `logs/2026-11-21-session-80.md`.
  - P10.1 is ticked. Outstanding: the NVDA and VoiceOver pass (Luke's), and axe-core in CI from December.
- **P10.2, the accessibility checker** (PR #86): `logs/2026-11-21-session-81.md`. It has a question for Luke about default text colours on fills.
- **P10.3, translation,** in three parts (`docs/briefs/P10.3-translation.md`):
  - part A (units and XLIFF, PR #87): `logs/2026-11-21-session-82.md`;
  - part B (the two-column Word document, PR #88): `logs/2026-11-21-session-83.md`;
  - part C (right to left, the player's words by language, PR #89): `logs/2026-11-21-session-84.md`. P10.3 is ticked.
- **P10.4, the editor's string catalogue** (PR #90): `logs/2026-11-21-session-85.md`. Phase 10 is built.
- **The Phase 10 review** (PR #91): `logs/2026-11-22-session-86.md`. It also covers the machine crash of 21 November and the logging since (pitfall #139).
- **P11.1, PowerPoint import,** in four parts (`docs/briefs/P11.1-pptx-import.md`). Luke chose to bundle only the part of LibreOffice the import needs.
  - part A (the reader, PR #92): `logs/2026-11-22-session-87.md`;
  - part B (masters, layouts, backgrounds, PR #93): `logs/2026-11-22-session-88.md`;
  - part C (transitions, animations, media, PR #94): `logs/2026-11-22-session-89.md`;
  - part D (LibreOffice, trimmed, draws charts and SmartArt as pictures, PR #95): `logs/2026-11-22-session-90.md`. P11.1 is ticked.
  - LibreOffice for macOS (session 102) on `wp/p11.1e-libreoffice-mac`, once its PR is merged: `logs/2026-11-23-session-102.md`.
- **P11.2, templates,** in three parts (`docs/briefs/P11.2-templates.md`):
  - part A (Save as Template, New from Template, PR #96): `logs/2026-11-22-session-91.md`;
  - part B (File → Import Slides, PR #97): `logs/2026-11-22-session-92.md`;
  - part C (built-in starter templates, PR #98): `logs/2026-11-22-session-93.md`. P11.2 is ticked.
- **P11.3, handout and video,** in three parts (`docs/briefs/P11.3-video-and-handout.md`):
  - part A (the handout as PDF, PR #99): `logs/2026-11-22-session-94.md`;
  - part B (the handout as Word, PR #100): `logs/2026-11-22-session-95.md`;
  - part C (the video, **WebM only** as Luke chose, PR #104): `logs/2026-11-22-session-99.md`. P11.3 is ticked.
- **P11.4, signing and updates,** in two parts (`docs/briefs/P11.4-signing-and-updates.md`), signing-ready as Luke chose:
  - part A (signing): `logs/2026-11-22-session-100.md`;
  - part B (opt-in updates) on `wp/p11.4b-updates`, once its PR is merged: `logs/2026-11-23-session-101.md`. P11.4 is ticked.
  - `docs/releasing.md` says what certificates and accounts a real release needs.
- **P11.5, hardening,** in three parts (`docs/briefs/P11.5-hardening.md`):
  - part A (the performance budget as a test, PR #101): `logs/2026-11-22-session-96.md`;
  - part B (large media, PR #102): `logs/2026-11-22-session-97.md`;
  - part C (local crash reports; proof of no telemetry) on `wp/p11.5c-crash-reports`, once its PR is merged: `logs/2026-11-22-session-98.md`. P11.5 is ticked.
  - Sending crash reports anywhere is Luke's decision.
- **Luke decided (session 98):**
  - P11.3 C (the video, **WebM only**), P11.4 (**signing-ready**, tested with test certificates) and LibreOffice for macOS come before the Phase 11 review;
  - the order is: P11.3 C, P11.4, LibreOffice for macOS, then the review.
- **LibreOffice for macOS** is done (session 102): the fetch makes, checks, re-signs and smoke-tests the trim on a Mac.
- **Luke (2026-11-23): every system must be feature-ready before the Phase 11 review.** macOS was made so in session 103 (PR #108, `logs/2026-11-23-session-103.md`). Luke approved:
  - **building our own LGPL ffmpeg for macOS from source** in the VM (VP9, Opus, MP3, royalty-free decoders; no H.264/AAC), shipped like the Windows and Linux one;
  - **logging in the VM's hidden desktop session** (`wsm gui prewarm`) so the Electron e2e, WebKit and text-to-speech run on macOS. The session also needed its first-login setup finished (pitfall #155).
- **The Phase 11 review** (PR #109): `logs/2026-11-23-session-104.md`. It found and fixed four things (pitfall #156). **With it, every work package in the plan is built and every phase reviewed.**
- **Release work Luke asked for after the plan** (the parts that need neither CI nor accounts):
  - **R1, our own ffmpeg on every system** (PR #110, `logs/2026-11-23-session-105.md`). Luke decided to build our own on Linux and Windows too, instead of collecting BtbN's ~80 libraries' source, and that Windows refuses H.264/AAC as the others do, until a Media Foundation helper exists.
  - **R2, the third-party notices page and the source offer** (PR #111): `logs/2026-11-23-session-106.md`.
  - **R3, H.264 and the like on Windows and macOS** through the systems' own decoders (PR #112): `logs/2026-11-23-session-107.md`. Luke asked for it when R1 had made Windows refuse them.
- **Alpha 1** (Luke, 2026-11-23): what is built now is our first alpha; icons and branding come in the beta. `docs/release-stages.md` says what each stage holds. The packaged app was checked on all three systems (`logs/2026-11-23-session-108.md`).
- **Beta work as Luke tests:** B1, one title bar (`wp/title-bar`): `logs/2026-11-23-session-109.md`. B2, objects past the slide dimmed, shown or hidden (`wp/b2-off-slide`, from `wp/title-bar`): `logs/2026-11-23-session-110.md`. **Alpha 2**, the first published build: the Windows installer as the GitHub pre-release `v0.1.0-alpha.2`, and the new README (`wp/alpha-2`): `logs/2026-11-24-session-111.md`. A sample course on the UK space industry (in Luke's Documents, not the repository) and B3, a black 360° view from `file://` fixed (`wp/b3-panorama-flat`): `logs/2026-11-24-session-112.md`. That course checked through and shipped with the app as the demo course (B4, `wp/b4-demo-course`), version `0.1.0-alpha.3`: `logs/2026-11-24-session-113.md`. B5 part A, importing Articulate Storyline `.story` courses (`wp/b5-story-import`; the one exception to the Articulate rules, `AGENTS.md`): `logs/2026-11-24-session-114.md`. Part B (questions, sliders, motion paths, captions) is next if Luke wants it.
- **Two new repositories** (session 115, `logs/2026-11-24-session-115.md`):
  - **`lpgeach/vedra-opus-releases`, public:** the downloads to send people. Alpha 3's installer and its third-party sources are copied there, with a README.
  - **`lpgeach/vedra-opus-feedback`, private:** the feedback website (Next.js, Vercel Hobby, private Blob store, password-protected inbox). **Deployed on Vercel** at https://vedra-opus-feedback.vercel.app/ (answering, checked 2026-11-26), which is `FEEDBACK_URL`.
  - **B6** (`wp/b6-feedback-link`): Help → Send Feedback… opens that site with the version and computer filled in.
- **B5 part B, first slice** (`wp/b5b-story-motion-paths`, session 115): motion paths, sliders, dials and tables from `.story` courses, and better media matching. Sample A now reports only one group it splits up. Brief: `docs/briefs/B5b-storyline-motion-paths.md`.
- **B7, a cover while importing** (`wp/b7-import-progress`, session 115): Luke asked for a full-window overlay with progress, as nothing showed during a 3–4 minute import and the Welcome screen stayed usable. Brief: `docs/briefs/B7-import-progress.md`.
- **B8, group members with their own timing and animations** (`wp/b8-group-member-animations`, session 115, format 36): Luke chose it so imported groups play exactly. Sample A now imports with an empty report. Brief: `docs/briefs/B8-group-member-animations.md`.
- **B5 part C** (`wp/b5c-story-media-shapes-triggers`, session 116, `logs/2026-11-25-session-116.md`): media, shapes, triggers and captions from Sample B's report.
- **B9, a Donate button** (title bar and Help, and the feedback site's header), and **B10, renames Windows briefly refuses** retried (session 116).
- **B5 part D** (`wp/b5d-story-questions`, session 116): quiz questions, feedback layers and result slides from `.story` courses. Sample B's report is 75 → 34 lines.
- **Alpha 4** (`wp/alpha-4`, session 116): Windows and macOS (Intel and Apple Silicon) installers, published on `vedra-opus-releases`, whose releases are now the update feed. The Apple Silicon build has not run on an Apple Silicon Mac.
- **B16, dial looks and Storyline's path points** (`wp/b16-dial-looks-and-path-shapes`, session 116, format 40): checked against Sample B's published course, which Luke provided.
- **B15, linked files and proportions** (`wp/b15-last-import-lines`, session 116).
- **B14, turn paths** (`wp/b14-turn-paths`, session 116): followed along their own curve.
- **B13, path shapes** (`wp/b13-path-shapes`, session 116, format 39): imported callouts, clouds, cans and frames drawn as they were.
- **B12, the Sample B report's behaviour leftovers** (`wp/b12-story-leftovers`, session 116, format 38): case-insensitive comparisons, "is not" state changes, Storyline's own triggers left out.
- **B11, drag-and-drop and retry options** (`wp/b11-drag-and-retry-options`, session 116, format 37): what part D could not import, which Luke asked for ("if we need to add more features and functions to make it work do it").
- **Session 117 (2026-11-26, `logs/2026-11-26-session-117.md`):**
  - **B18, the brand** (`wp/b18-brand`): Luke's logo as SVGs (`brand/`), on the Welcome screen and as the app icon, and Outfit as the app's typeface.
  - **B17, the ribbon and panels** (`wp/b17-ribbon-and-panels`, format 41): the ribbon in seven tabs with its new commands, Preview and Publish at the tab row's end, a collapsible ribbon, two stacked panels on the right, a toolbar above the stage, and a slide's own background (`docs/briefs/B17-ribbon-and-panels.md`).
  - **Queued after B17** (B19 to B25, and the ideas that waited for Luke): now in `docs/PLAN.md`, section 8, "Alpha 8".
  - **CI (2026-11-27, session 117):**
    - **What it runs** (only on the public `vedra-opus-source`): ffmpeg for Windows, then Verify (all checks and the e2e suite) on Windows, Linux and macOS, then Package on all three.
    - **Luke's choices:** the browser-suite job is removed; the performance test does not run on macOS; packaging runs and keeps its installers even when a check or its smoke test fails ("force an installer build").
    - **Intermittent on Windows CI only:** tests that build a trigger in the wizard and open Preview (`triggers.spec.ts:36`, `javascript.spec.ts:4`, `layers.spec.ts:76`), and the packaged app sometimes taking ~28 s to close in the smoke test. Not yet investigated: `logs/2026-11-26-session-117.md`, "Where this stopped".
    - **The latest run:** 45971025238, started 2026-11-27 09:07 UTC, to build all three installers. To check it and fetch them:

      ```bash
      gh run view 45971025238 --repo lpgeach/vedra-opus-source
      gh run download 45971025238 --repo lpgeach/vedra-opus-source --name vedraopus-windows-latest
      ```

      The macOS and Linux artifacts are `vedraopus-macos-latest` and `vedraopus-ubuntu-latest`. They are unsigned, a CI check, not a release: publishing a release is still only when Luke asks (`docs/releasing.md`).

    - **Publishing for CI:** to run CI again, publish the private master's tree to `vedra-opus-source` as `docs/releasing.md` says, titled as a CI check, with no tag. Ask Luke before publishing, cancelling or re-running CI.
  - **Luke's brand identity:** he pointed to a Dribbble shot ("Glass Brand identity"); the page could not be read, so its colours and effects wait for his screenshots.
- **Session 118 (2026-11-27, `logs/2026-11-27-session-118.md`), on a second Windows computer:**
  - **The Windows slow close fixed** (`wp/windows-close-hang`, PR #153): closing waited on nothing and removed the working copy under an autosave write.
  - **Dependencies up to date** (`wp/dependency-updates`): TipTap 3, Electron 45.5.0, the rest in range. TypeScript 7 waits for typescript-eslint.
  - **This computer:** the clone is at `C:\Users\lukeg\Luke-Repos\project-eloquent`; WSL has no distribution, so ffmpeg and LibreOffice are not fetched and the media tests fail here. `gh` works (added to the user PATH; the system PATH's entry is broken by a stray quote).
  - **Both merged** (PRs #153 and #154). The CI run after them passed everywhere but one Mac test, which was fixed (pitfall #180).
  - **Alpha 5 published** (`0.1.0-alpha.5`, 2026-11-27):
    - the first release built by CI: Windows, Linux (AppImage and `.deb`), the Apple Silicon Mac and the Intel Mac;
    - pre-releases `v0.1.0-alpha.5` and `sources-0.1.0-alpha.5` on `vedra-opus-releases`, and its README updated;
    - the installers kept here in `apps/desktop/release/alpha-5/` (ignored).
    - `docs/release-stages.md` has the details.
  - **Later the same day:**
    - new downloads-page screenshots;
    - B27 (the Transitions gallery), B28 (the Animations galleries) and B26 (the help, 16 pages and 47 pictures from `npm run help:shots`), all merged;
    - **alpha 6 under way** (section 0).
  - **A second computer's quirks** (Windows, `C:\Users\lukeg\Luke-Repos\project-eloquent`):
    - **`gh`** was not on PATH: the system PATH's entry has a stray quote, so `C:\Program Files\GitHub CLI` was added to the user PATH.
    - **The `public` remote** had to be added: `git remote add public https://github.com/lpgeach/vedra-opus-source.git`.
    - **Commits** use the noreply address through an `includeIf` in the global git config.
    - **No ffmpeg or LibreOffice:** WSL has no distribution, so the 7 media e2e tests and the ffmpeg unit check fail there. Everything else passes.
    - **PowerShell 5.1:** commit messages with quotes need `git commit -F <file>`.
- **Luke (2026-11-24): no builds or releases until he says.** He checks the Storyline import himself with `npm run dev`.

- **Questions waiting for Luke:**
  - the default text colour on fills (session 81);
  - the arrow keys in right-to-left courses (session 84);
  - what comes after the plan;
  - Safari and VP9 on a real Mac, and the performance budget on a real Mac (session 103);
  - real PowerPoint decks (charts, SmartArt, animations, media) to try the import on; it has only seen decks its tests build;
  - real signing certificates and accounts for P11.4, when the time comes;
  - whether the next release points the update feed, the notices' source link and Help → Project Repository at the public `vedra-opus-releases` (session 115; `docs/releasing.md`);
- The WSL player suite still has the known WebKit `video.spec.ts:234` media-timing failure.

To pick up:

```bash
git fetch origin
git switch master
git pull --ff-only
gh pr list            # nothing open is expected
```

## 2. Setting up the new computer

1. **Node and npm:** the versions in the root `package.json`.
2. Run `npm install`.
3. Run `npm run fetch:ffmpeg` once. It builds our own LGPL ffmpeg from pinned sources into `vendor/ffmpeg/` (about ten minutes); on Windows it builds through WSL, which needs `build-essential` and `mingw-w64` (`docs/development.md`). The media-pipeline tests need it. Then `npm run fetch:libreoffice`, which downloads the pinned LibreOffice (a few hundred MB), trims it to what PowerPoint import needs, and smoke-tests it into `vendor/libreoffice/`.
4. **On Linux,** install espeak-ng for text-to-speech (`sudo pacman -S espeak-ng`, or `sudo apt install espeak-ng`). Without it, the real-speech tests are skipped.
5. **Playwright's browsers:** `npx playwright install chromium firefox`. WebKit cannot run on Arch (pitfall #19).
6. **The GitHub CLI** logged in to the account that owns `lpgeach/project-eloquent` (private, where all work happens) and `lpgeach/vedra-opus-source` (public: only each release's source), so `gh pr create` and `gh pr merge` work.
7. **The starting point should be green:**

   ```bash
   npm run typecheck && npm run lint && npm run format:check && npm test
   env -u ELECTRON_RUN_AS_NODE npm run e2e
   ```

   On a machine short of memory, run e2e in two halves, and Firefox with `--workers=1` (see the session logs).

### 2b. WSL Linux test bed on this machine

This computer now has an Ubuntu 26.04.1 WSL 2 distribution with Node 22.22.1, npm 11.18.0, build tools, espeak-ng, the vendored ffmpeg, and Playwright Chromium, Firefox and WebKit. The repo clone is at `/home/lukeg/project-eloquent` on ext4, and WSL Git uses the Windows credential helper for the private remote.

Run all Linux checks with:

```bash
~/vedraopus-checks.sh
```

It writes a timestamped set of logs under `~/vedraopus-logs/`. The helper, notes and log folder were renamed with the product in session 66; the clone path itself is still `/home/lukeg/project-eloquent`. The first full Linux run is recorded in `logs/2026-11-18-session-50.md`; `~/VEDRAOPUS-WSL.md` in the WSL home has the environment details and the one known WebKit media-timing limitation.

## 3. Standing instructions from Luke

These are the rules Claude keeps in memory on the first computer. A new machine starts without them, so follow them from here.

- **No AI attribution, anywhere.** No `Co-Authored-By` trailers and no "Generated with" lines, in commits, PRs, files or the app (Luke, 2026-11-14). This overrides any tool's default.
- **Two repositories, two CI rules** (Luke, 2026-11-26):
  - **Private `lpgeach/project-eloquent`** (`origin`), where all work happens: its Actions minutes are used up, so every commit and merge subject still carries `[skip ci]`, and nobody starts a run by hand:

    ```bash
    gh pr merge N --merge --subject "Merge pull request #N from lpgeach/<branch> [skip ci]"
    ```

  - **Public `lpgeach/vedra-opus-source`** (`public`): only each release's source, pushed when Luke asks for a release build. CI runs there, free, and the release is built from it (`docs/releasing.md`, "Publishing the source").

- **Linux only until December.** Verify on Linux and don't stop because Windows or macOS is unverified. Say once, in each log and PR, that they weren't checked.
- **No test windows on Luke's desktop.** e2e runs headless on Linux (`--ozone-platform=headless` in `e2e/launch.ts`). Anything visible goes on another workspace (Hyprland: `hyprctl dispatch exec "[workspace 9 silent] <command>"`), or ask first. Never inject keys into the focused window.
- **Learn from mistakes.** Every session log has a "Mistakes this session" section. Recurring ones become rules in "Mistakes I keep making" in `skills/project-specific.md`; read it before editing.
- **Review each phase.** When a phase's last package is merged, review the whole phase on `check/phase-<n>` before the next phase starts. The method is in `skills/project-specific.md`, "End of a phase".
- **Nothing leaves the machine without Luke.**
  - No uploads to SCORM Cloud or any outside LMS or LRS; test against the in-repo mocks, and Luke checks externally later.
  - Published xAPI courses may talk to the LRS they are launched with (that's the feature).
- **SCORM 2004 3rd edition** ships without its IMS sequencing schemas (Luke chose not to register with IMS). Don't raise it again.
- **Media formats.** Courses use WebM (VP9 and Opus) and MP3, never H.264 or AAC. On Linux, only royalty-free formats are imported (an allow-list); Windows and macOS will decode through the operating system later. Claude may fetch and run the pinned LGPL ffmpeg builds. Licence notes are in `docs/licences.md`.
- **Text-to-speech.** espeak-ng on Linux, only if installed; nothing is bundled. Piper and cloud voices were not chosen. On the first computer, passwordless sudo was turned on only to install espeak-ng; don't use sudo for anything else without asking.
- **Accessibility.** Courses follow the learner's reduced-motion setting (Luke asked, 2026-11-18).

`AGENTS.md` also says to stop and ask Luke before:

- changing the trigger and runtime rules in plan §5;
- changing package boundaries;
- adding native modules;
- bundling third-party binaries;
- anything that sends data off the machine.

It also says not to copy from Articulate, and not to name anything "Story…".

## 4. How each session goes

As `AGENTS.md` says:

1. Read `skills/project-specific.md` and the newest log in `logs/`.
2. Continue the open branch, or take the next unticked package in `docs/PLAN.md` §8.
3. The first two actions of a package are creating its branch (`wp/<id>-<slug>`) and writing its brief (`docs/briefs/`).
4. Write tests for every "Done when" item, and run the full checks:
   - format, typecheck, lint and unit tests;
   - e2e with the built renderer and with the dev renderer;
   - the player, LMS and visual suites in Chromium and Firefox, each browser run on its own.
5. Tick the plan, update the skills file's Current State and pitfalls, and write the session log.
6. Commit, PR and merge on the private repository, all with `[skip ci]`.

Delete or rewrite this file once the work is back on one computer, or when it falls out of date.
