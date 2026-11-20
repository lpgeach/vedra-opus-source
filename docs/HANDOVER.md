# Handover: picking the work up on another computer

**Written:** 2026-11-18, at the end of session 47; updated at the end of session 50 with the WSL Linux test bed, at the end of sessions 51 to 55 (P7.3 to P7.7), and at the end of sessions 65 (P9.1) and 66 (the Vedra Opus rename), so Luke can carry on from another computer with the same Claude account.

Claude's memory files stay on the computer they were made on. Everything a new machine needs is therefore here, in the repository: the standing instructions, the setup, and where the work stopped.

## 1. Where the work is

- **`master`:** all of Phase 8 and its review (PRs #62 to #68), plus P9.1 (hotspots and markers, format 26, PR #69).
- **In progress:** the full technical rename to Vedra Opus on `fix/vedraopus-rename`, from `master` at `c26e496`. It is committed and pushed, with no PR opened. It changes the display name, package names, executable, project-file extension, protocols, renderer bridge, environment variables and CSS prefix. `.eloquent` project files still open; new Save/Save As writes `.vedraopus`. The GitHub repository URL and clone directory stay unchanged.
  - **Rename design and acceptance:** `docs/briefs/vedraopus-rename.md`.
  - **Handover back to Claude:** `logs/2026-11-20-session-66.md`.
  - **P9.1 close-out and verification:** `logs/2026-11-20-session-65.md`.
  - **Design and acceptance for P9.1:** `docs/briefs/P9.1-hotspots-markers.md`.
  - The WSL player suite still has the known WebKit `video.spec.ts:234` media-timing failure; every P9.1 browser case passed in Chromium, Firefox and WebKit.
- **Not started:** P9.2 (data-entry fields), only when Luke says go on.
- **Luke's instruction for Phase 9:** stop after each work package and report, then wait for him to say go on.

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
3. Run `npm run fetch:ffmpeg` once. It downloads the pinned LGPL ffmpeg into `vendor/ffmpeg/`, for Linux and Windows; there is no macOS build yet. The media-pipeline tests need it.
4. **On Linux,** install espeak-ng for text-to-speech (`sudo pacman -S espeak-ng`, or `sudo apt install espeak-ng`). Without it, the real-speech tests are skipped.
5. **Playwright's browsers:** `npx playwright install chromium firefox`. WebKit cannot run on Arch (pitfall #19).
6. **The GitHub CLI** logged in to the account that owns `lpgeach/project-eloquent`, so `gh pr create` and `gh pr merge` work.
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
- **No CI until December 2026.** Put `[skip ci]` in every commit subject and every merge subject:

  ```bash
  gh pr merge N --merge --subject "Merge pull request #N from lpgeach/<branch> [skip ci]"
  ```

  Never run `gh workflow run` or `gh run rerun`. Say in logs and PRs that CI was not run.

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
6. Commit, PR and merge, all with `[skip ci]`.

Delete or rewrite this file once the work is back on one computer, or when it falls out of date.
