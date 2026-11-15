# Development Guide

Read [PLAN.md](PLAN.md) first: it explains what is being built, in what order, and the rules every change follows. This guide covers the mechanics.

## Prerequisites

- Node.js 22.12 or newer (CI uses 24)
- Git

No database, no services, no environment variables.

## Setup

```bash
git clone https://github.com/lpgeach/project-eloquent.git
cd project-eloquent
npm install
npm run dev
```

`npm install` at the root installs every workspace. Add a dependency to a specific workspace with `npm install -D <pkg> -w @eloquent/<name>`.

## Everyday commands

```bash
npm run dev          # app with hot reload (renderer) and restart-on-change (main)
npm run typecheck
npm run lint
npm test             # unit tests
npm run e2e          # builds, then drives the real Electron app
npm run format
```

Run all four checks (typecheck, lint, test, e2e) before calling a work package done. CI runs them on Linux, macOS and Windows.

## How the app is put together

Three processes, three build targets (configured in `apps/desktop/electron.vite.config.ts`):

| Part           | Runs in              | Can use                             | Notes                                              |
| -------------- | -------------------- | ----------------------------------- | -------------------------------------------------- |
| `src/main`     | Node (Electron main) | Node, Electron                      | Owns windows, menus, disk and OS access            |
| `src/preload`  | Sandboxed preload    | `contextBridge`, `ipcRenderer` only | Built as one CommonJS file — a sandbox requirement |
| `src/renderer` | Chromium, sandboxed  | Browser APIs, React                 | No `require`, no `process`, no Node                |

The renderer talks to main only through `window.eloquent`.

### Adding an IPC call

1. In `apps/desktop/src/shared/ipc.ts`: add the channel to `ipcChannels` with a Zod schema for its arguments, add its result type to `IpcResults`, and add the method to `EloquentApi`.
2. In `src/main/ipc.ts`: add the handler. The compiler errors until you do. Arguments are validated against the schema before your handler runs.
3. In `src/preload/index.ts`: expose the method.
4. Cover it with an e2e test.

### Dependencies are bundled

Everything except Electron and Node built-ins is bundled into the build output, so the packaged app ships no `node_modules`. Keep all dependencies in `devDependencies`. Avoid native Node modules; they complicate packaging on three platforms.

## Packages

`packages/*` are consumed as TypeScript source (each `package.json` exports `./src/index.ts`); there is no per-package build step.

Dependency direction is `model ← engine ← render ← player ← publish ← apps/desktop`, and `model` and `engine` must not import React, Node or Electron. Two things enforce this:

- ESLint `no-restricted-imports` rules generated in `eslint.config.js`
- `model`, `engine` and `publish` compile without DOM types, so using `document` there is a type error

## Testing

| Kind       | Where                                                    | Tool                        |
| ---------- | -------------------------------------------------------- | --------------------------- |
| Unit       | `packages/*/src/**/*.test.ts`, `apps/*/src/**/*.test.ts` | Vitest                      |
| End-to-end | `e2e/*.spec.ts`                                          | Playwright driving Electron |

E2E tests launch the app through `e2e/launch.ts`, which gives each run a throwaway user-data directory. On a Linux desktop the tests run without showing any window; set `ELOQUENT_E2E_SHOW=1` to watch them. To run the same tests against a packaged build:

```bash
npm run package
ELOQUENT_E2E_EXECUTABLE=apps/desktop/release/linux-unpacked/eloquent npx playwright test
```

## Packaging

```bash
npm run package      # installers for the OS you are on → apps/desktop/release
```

Linux produces an AppImage and a deb, macOS a dmg, Windows an NSIS installer. Builds are unsigned for now. macOS and Windows installers are built by CI on their own runners.

## Workflow

- One work package per branch: `wp/<id>-<slug>`.
- Tick the package's box in `docs/PLAN.md` when its "Done when" checks pass.
- Record anything surprising in `skills/project-specific.md`.
- Write a session log in `logs/YYYY-MM-DD-session-N.md`.
- A decision the plan does not cover goes in `docs/adr/NNNN-title.md`.
