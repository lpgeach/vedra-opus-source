# Project Eloquent - Specific Skill
**Last Updated**: 2026-11-15
**Status**: Active

Project-specific knowledge that is not obvious from the code. Update it whenever something surprises you.

## Current State
- **Product**: Electron desktop app (Linux, macOS, Windows). The earlier web/Express/Postgres/Vercel direction was dropped on 2026-11-14.
- **Plan**: `docs/PLAN.md` is the source of truth for what to build next and tracks progress with checkboxes.
- **Stage**: Phases 0 and 1 complete; P2.1 (application shell) and P2.3 (object renderers) done. The app opens projects into an editor layout whose panels mostly hold placeholder text. `packages/render` can draw shapes, images, buttons and groups, but the editor stage does not use it yet, so nothing can be drawn on a slide in the app. Next: P2.2 (stage and direct manipulation), which puts the renderers on the stage.
- **Repository**: https://github.com/lpgeach/project-eloquent.git, main branch `master`.

## Known Issues & Solutions

### 1. `ELECTRON_RUN_AS_NODE` breaks Electron in editor terminals
**Issue**: Terminals inside VS Code (and other Electron-based editors, and agents launched from them) export `ELECTRON_RUN_AS_NODE=1`. With it set, the `electron` binary behaves as plain Node: `electron --version` prints a Node version, and the app fails to start with errors like `app` being undefined.
**Solution**: Unset it for the command: `env -u ELECTRON_RUN_AS_NODE npm run dev`. `e2e/launch.ts` already strips it, so `npm run e2e` works anywhere.

### 2. TypeScript is held at 6.x
**Issue**: `typescript-eslint` declares `typescript <6.1`; TypeScript 7 is the npm `latest`.
**Solution**: Root `package.json` pins `typescript@6`. Upgrade both together when `typescript-eslint` supports 7.

### 3. electron-builder needs an exact Electron version
**Issue**: Packaging fails with "Electron version is a range" if `apps/desktop/package.json` has `"electron": "^x.y.z"`.
**Solution**: Keep Electron pinned to an exact version (no caret). `npm install -D electron@latest -w eloquent-desktop` re-adds a caret — remove it.

### 4. The desktop app's package name must not be scoped
**Issue**: electron-builder derives the Linux executable name and the `.deb` file path from the package name. With `@eloquent/desktop` the AppImage build rejected the executable name and the deb build tried to write into a non-existent `release/@eloquent/` folder.
**Solution**: The app package is named `eloquent-desktop` (the library packages stay `@eloquent/*`). `executableName` and `artifactName` are also set explicitly in `electron-builder.yml`.

### 5. Sandboxed preload must be one CommonJS file
**Issue**: With `sandbox: true`, a preload script cannot be ESM and cannot `require` anything but `electron`.
**Solution**: The preload build in `electron.vite.config.ts` outputs `index.cjs` with everything inlined. Do not import heavy libraries (including Zod schemas at runtime) into preload; import types only.

### 6. Window-size tests on tiling window managers
**Issue**: On tiling compositors (Luke's machine runs Hyprland), the window manager ignores `setSize`, so exact-size assertions are meaningless and racy.
**Solution**: The e2e test detects this and skips the exact round-trip check. It runs for real in CI. Apply the same pattern to any future test that depends on window geometry.

### 6a. Local e2e runs are windowless on Linux
**Why**: Luke does not want test windows appearing on his desktop.
**How**: `e2e/launch.ts` passes `--ozone-platform=headless` on Linux outside CI. The window-size test is skipped in that mode (the off-screen surface has no real screen) and still runs in CI on all three systems. Use `ELOQUENT_E2E_SHOW=1 npm run e2e` to see the windows. If you ever need to launch the app visibly for a manual check, tell Luke first or open it on another workspace (`hyprctl dispatch exec "[workspace 9 silent] <command>"`).

### 7. CI displays are small
**Issue**: The Windows CI runner's screen is 1024×768. A window created larger than the screen is clamped, so a test that saved 1111×777 got 1024×720 back on relaunch.
**Solution**: Keep window sizes in tests within 1000×650 (the app's minimum is 960×600).

### 8. npm install-script warnings
**Issue**: npm 11 reports `electron-winstaller` has an install script not covered by `allowScripts`.
**Status**: Harmless on Linux/macOS. If Windows packaging fails in CI on a missing 7z binary, approve it with `npm install-scripts approve electron-winstaller`.

### 9. Never add Claude/AI co-author or attribution lines
**Rule (Luke, 2026-11-14)**: No `Co-Authored-By` trailers and no "generated with" lines in commits, pull requests, files or the app. Four commits had to be rewritten to remove them.

### 10. Long shell commands can be killed
**Issue**: A single command chaining push, PR creation, branch creation and `npm install` was killed part-way (exit 137), leaving the install undone.
**Solution**: Keep installs and network operations in separate commands and check state (`git status`, `git branch --show-current`) after any interruption before continuing.

### 11. TypeScript interfaces cannot have a method called `new`
**Issue**: `new(): Promise<…>` in an interface is a constructor signature, not a method, so `window.eloquent.project.new` could not be typed.
**Solution**: The bridge method is `project.create()` (the IPC channel is still `project:new`).

### 12. Tests that close a dirty project must answer the prompt
**Issue**: Closing the app with unsaved changes shows a Save / Don't Save / Cancel box. In an e2e test with no answer queued, `answerDialogs` makes that throw rather than hang, but a test that never called `answerDialogs` would hang on a real dialog.
**Solution**: Any e2e test that ends with unsaved changes calls `answerDialogs(app, { message: [1] })` (Don't Save) before closing.

### 13. macOS keeps running with no windows
**Issue**: On macOS closing the last window does not quit the app, so a test waiting for the app to exit after closing its window waits forever.
**Solution**: Wait for the effect you care about (a file on disk, window count), then call `app.close()`.

### 14. Killing the app on Windows leaves the profile locked
**Issue**: After `process.kill()` on the main process, Electron's helper processes stay alive on Windows and keep the single-instance lock. Every new launch then exits at once with code 0 (it believes it is a second instance); Playwright reports `electron.launch: WebSocket error: read ECONNRESET`. Waiting 20 seconds did not clear it in CI.
**Solution**: To simulate a crash in a test, kill the whole process tree on Windows (`taskkill /pid <pid> /T /F`) — see `crash()` in `e2e/project-files.spec.ts`. When the lock is refused the app now prints "Eloquent is already running" to stderr, which shows up in Playwright's launch log.

### 15. `prefers-color-scheme` does not follow `nativeTheme` in headless runs
**Issue**: Setting `nativeTheme.themeSource = 'dark'` in main did not change the page's `prefers-color-scheme` under `--ozone-platform=headless` (how e2e runs locally), so a dark-theme test failed.
**Solution**: The page applies the theme itself: `ui-store.ts` sets `data-theme` on `<html>`, CSS switches `color-scheme`, and every colour is `light-dark(light, dark)`. Main still sets `nativeTheme` for native menus and dialogs.

### 16. No counters mutated during render
**Issue**: `let n = 0` incremented inside a `.map()` in JSX fails lint (`react-hooks/immutability`, part of the React Compiler rules in this version of the plugin).
**Solution**: Compute the values first (see `slideNumbers` in `project-store.ts`).

### 17. Playwright matches accessible names by substring
**Issue**: `getByRole('button', { name: 'Left Panel' })` also matches a button labelled "Hide left panel" (case-insensitive substring), and the test fails as ambiguous. The same control appearing in two visible places (ribbon and panel) fails the same way.
**Solution**: Pass `exact: true`, or use a `data-testid` for controls whose names overlap. Keep each command in one visible place.

### 18. Keep names away from "Storyline"
**Rule (Luke, 2026-11-15)**: Nothing in the app may be named so that it echoes the product we are matching. The all-slides view was first called "Story View" and was renamed **Overview**. Do not use "Story…" for any feature, file, test id or menu item. `docs/PLAN.md` was updated to match (P2.6, P4.5, the feature map).

### 19. WebKit visual tests cannot run on Arch
**Issue**: Playwright's WebKit needs Ubuntu/Debian system libraries (`libicu74`, `libmanette`, …). On Luke's machine it fails to launch with "Host system is missing dependencies". Docker is installed but this user is not allowed to use it.
**Solution**: Locally run `npm run test:visual -- --project=chromium --project=firefox`. CI's `Visual` job runs all three. Say in the log that WebKit was verified in CI only.

### 20. Engines disagree about SVG pictures inside SVG
**Issue**: `<image preserveAspectRatio="xMidYMid slice">` covering a shape works for bitmaps everywhere, but when the picture is itself an SVG, Chromium letterboxes it while Firefox covers. The cross-engine visual test caught this.
**Solution**: When the picture's size is known, the renderer computes the placement itself (`coverPlacement`) so no engine has to interpret `preserveAspectRatio`. Prefer explicit geometry over browser fitting rules in renderers.

### 21. An SVG with a zero side draws nothing
**Issue**: `<svg height="0">` disables rendering even with `overflow: visible`, so a perfectly horizontal line (frame height 0) vanished.
**Solution**: The renderer's `canvas()` makes each side at least 1 px. Lines are drawn along the vertical middle of their frame.

### 22. The undo property test needs more than the default time limit
**Issue**: `undo/redo invariant` in `packages/model/src/history.test.ts` runs 300 random edit sequences and takes about five seconds alone. Once more test files ran in parallel it hit Vitest's 5-second default and failed with "Test timed out", not with a counterexample.
**Solution**: That one test has an explicit 60-second limit. Its assertions and run count are unchanged. A timeout there is about load, a counterexample is about a bug — read the message.

## Ways of Working

### Git
- Main branch is `master`.
- One work package per branch, named `wp/<id>-<slug>`.
- Descriptive commit messages, one logical change per commit.

### Session logs
- `logs/YYYY-MM-DD-session-N.md`: objectives, decisions, deliverables, verification results, next steps.

### Where things go
```
apps/desktop/  → Electron app (main, preload, renderer, shared IPC contract)
packages/      → model, engine, render, player, publish
e2e/           → Playwright tests
fixtures/      → sample projects for tests
docs/          → PLAN.md, development.md, adr/
skills/        → these notes
logs/          → session logs
```

### Commands
See the table in `README.md`.

## Technical Decisions
Recorded in `docs/PLAN.md` section 3 (architecture and stack) and section 10 (open decisions and their defaults). Decisions made later go in `docs/adr/`.

## Lessons Learned

### 2026-11-14
1. **Check installed versions, not memory.** The ecosystem had moved several major versions (Vite 8, ESLint 10, TypeScript 7, electron-vite 6). Read the installed package's types or docs before writing config.
2. **Test the packaged build, not only the dev build.** The first packaging attempt surfaced three config problems the dev build never would have.

### 2026-09-13
1. Session logs are worth the time for tracking progress.
2. Plan the distribution model early; it shapes the architecture. (It was later changed from hosted web app to desktop app.)

## Evolution Log

### 2026-11-15 - Phase 1 and the editor shell
- Commands and undo (P1.2), project files (P1.3), editor layout with persisted panels and themes (P2.1), object renderers with three-browser visual tests (P2.3).

### 2026-11-14 - Desktop pivot and Phase 0
- Wrote `docs/PLAN.md`.
- Restructured to `apps/` + `packages/`; removed the Express backend, cert scripts and LMS-style shared types.
- Added the Electron shell (sandboxed renderer, typed and validated IPC, menu skeleton, window-state persistence).
- Added ESLint with package-boundary rules, Prettier, Vitest, Playwright, a three-OS CI workflow and electron-builder config.

### 2026-09-13 - Initial creation and monorepo setup
- Created the original web scaffold, npm workspaces and skill documents.
