import { _electron as electron } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const appDir = join(import.meta.dirname, '../apps/desktop');

/**
 * On a Linux desktop, the app draws to an off-screen surface so test runs do
 * not pop windows up over whatever the developer is doing. CI already has a
 * virtual display, and ELOQUENT_E2E_SHOW=1 brings the windows back for
 * debugging. Tests about real window geometry cannot run while hidden.
 */
export const windowsHidden =
  process.platform === 'linux' && !process.env['CI'] && !process.env['ELOQUENT_E2E_SHOW'];

export interface LaunchedApp {
  app: ElectronApplication;
  page: Page;
  userDataDir: string;
}

/**
 * Launch the app with an isolated user-data directory. Pass `userDataDir` to
 * relaunch against the same settings, e.g. to test persistence.
 *
 * By default this runs the build in apps/desktop/out (`npm run e2e` builds it
 * first). Set ELOQUENT_E2E_EXECUTABLE to a packaged binary to run the same
 * tests against an installer's output instead.
 */
export async function launchApp(options: { userDataDir?: string } = {}): Promise<LaunchedApp> {
  const userDataDir = options.userDataDir ?? mkdtempSync(join(tmpdir(), 'eloquent-e2e-'));

  // Editors built on Electron (VS Code and friends) export ELECTRON_RUN_AS_NODE
  // into their terminals, which would make our app start as plain Node.
  const env = { ...process.env, ELOQUENT_USER_DATA: userDataDir } as Record<string, string>;
  delete env['ELECTRON_RUN_AS_NODE'];

  const flags = windowsHidden ? ['--ozone-platform=headless'] : [];

  const executablePath = process.env['ELOQUENT_E2E_EXECUTABLE'];
  const app = await electron.launch(
    executablePath ? { executablePath, args: flags, env } : { args: [appDir, ...flags], env },
  );
  const page = await app.firstWindow();
  return { app, page, userDataDir };
}
