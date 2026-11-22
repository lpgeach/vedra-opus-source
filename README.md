# Project Vedra Opus

A desktop eLearning authoring tool for Linux, macOS and Windows. Authors build slide-based interactive courses — objects, states, triggers, variables, timelines, quizzes — and publish self-contained HTML5 packages that report to an LMS over SCORM, xAPI or cmi5.

Vedra Opus is local-first: no server, no account. A project is a single `.vedraopus` file on your disk.

**Status:** early development. The application shell runs; the editor does not exist yet. See [docs/PLAN.md](docs/PLAN.md) for the full build plan and current progress.

## Quick start

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

## Commands

| Command                     | What it does                                                                            |
| --------------------------- | --------------------------------------------------------------------------------------- |
| `npm run dev`               | Run the app with hot reload                                                             |
| `npm run build`             | Build main, preload and renderer into `apps/desktop/out`                                |
| `npm run typecheck`         | Type-check every workspace                                                              |
| `npm run lint`              | ESLint, including the package-boundary rules                                            |
| `npm test`                  | Unit tests (Vitest)                                                                     |
| `npm run e2e`               | Build, then run end-to-end tests against the real app (Playwright)                      |
| `npm run test:visual`       | Compare how objects are drawn in Chromium, Firefox and WebKit                           |
| `npm run test:player`       | The course player in Chromium, Firefox and WebKit                                       |
| `npm run test:lms`          | Published SCORM, xAPI and cmi5 packages against in-repo mock LMSs                       |
| `npm run fetch:ffmpeg`      | Download the pinned LGPL ffmpeg the media pipeline uses (once)                          |
| `npm run fetch:libreoffice` | Download and trim the pinned LibreOffice PowerPoint import draws charts with (once)     |
| `npm run package`           | Build installers for the current OS into `apps/desktop/release`                         |
| `npm run check:signing`     | Package signed with a throwaway certificate and check it (Windows; `docs/releasing.md`) |
| `npm run format`            | Format with Prettier                                                                    |

## Layout

```
apps/desktop/        Electron app
  src/main/          Main process: windows, menus, file I/O
  src/preload/       The typed bridge exposed to the renderer as window.vedraopus
  src/renderer/      React editor UI (sandboxed; no Node access)
  src/shared/        IPC contract shared by all three
packages/
  model/             Project schema, validation, migrations, commands
  engine/            Headless course runtime (timelines, states, triggers, variables)
  render/            Object renderers shared by the editor and the player
  player/            The player that ships inside published courses, and its LMS drivers
  publish/           Packaging: web, SCORM, xAPI and cmi5 packages, manifests
e2e/                 End-to-end tests
fixtures/            Sample projects used by tests
docs/                Build plan, development guide, decision records
skills/              Notes for agents and contributors
logs/                Session logs
```

Packages depend on each other in one direction only: `model ← engine ← render ← player ← publish ← apps/desktop`. Lint enforces it.

## Documentation

- [AGENTS.md](AGENTS.md) — start here if you are an AI agent picking up work
- [docs/PLAN.md](docs/PLAN.md) — architecture, runtime rules, and the ordered list of work packages
- [docs/development.md](docs/development.md) — day-to-day development guide
- [skills/project-specific.md](skills/project-specific.md) — known issues and conventions

## Privacy

Vedra Opus has no telemetry and sends nothing about you or your work anywhere. A test (`e2e/privacy.spec.ts`) goes through editing, previewing and publishing and checks that no request leaves the machine.

Crash reports are off unless you turn on Help → Keep Crash Reports. They are then kept on this computer, never sent; Help → Show Crash Reports opens their folder, so you can choose to share one.

## License

MIT
