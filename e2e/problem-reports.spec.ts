import { expect, test } from '@playwright/test';
import type { ElectronApplication } from '@playwright/test';
import { mkdtempSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { packTwoSlides } from './fixture';
import { launchApp } from './launch';

/**
 * Crash and error reports (docs/briefs/B59-problem-reports.md): each problem offers Send Report,
 * and a report goes to the feedback site only when the author sends it. A server here stands in
 * for the site (VEDRAOPUS_REPORT_URL).
 */

type Received = Record<string, unknown>;

/** The stand-in for the feedback site's /api/report: keeps what it is sent, answers as the site does. */
async function standInSite(): Promise<{ url: string; received: Received[]; server: Server }> {
  const received: Received[] = [];
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', (chunk: Buffer) => (body += chunk.toString()));
    request.on('end', () => {
      if (request.method !== 'POST' || request.url !== '/api/report') {
        response.writeHead(404).end();
        return;
      }
      received.push(JSON.parse(body) as Received);
      response.writeHead(201, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ ok: true, id: `20261203-090000-test0${received.length}` }));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}/api/report`, received, server };
}

let site: Awaited<ReturnType<typeof standInSite>>;
test.beforeEach(async () => {
  site = await standInSite();
});
test.afterEach(async () => {
  await new Promise((resolve) => site.server.close(resolve));
});

const launch = (options: { userDataDir?: string; args?: string[] } = {}) =>
  launchApp({ ...options, env: { VEDRAOPUS_REPORT_URL: site.url } });

async function clickMenuItem(app: ElectronApplication, id: string): Promise<void> {
  await app.evaluate(({ Menu }, menuId) => {
    Menu.getApplicationMenu()!.getMenuItemById(menuId)!.click();
  }, id);
}

/** Crash the editor's window's page, as a real crash would. */
async function crashWindow(app: ElectronApplication): Promise<void> {
  await app.evaluate(({ BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]!.webContents.forcefullyCrashRenderer();
  });
}

/**
 * Runs in the editor's window, through main. Playwright keeps a crashed page as it was and does
 * not attach to the reloaded one, so after a crash the window is read and clicked this way.
 */
const inWindow = (app: ElectronApplication, script: string): Promise<unknown> =>
  app.evaluate(
    ({ BrowserWindow }, js) =>
      BrowserWindow.getAllWindows()[0]!.webContents.executeJavaScript(js) as Promise<unknown>,
    script,
  );

/** The text of the first element matching, in the reloaded window, or null. */
const textIn = (app: ElectronApplication, selector: string) =>
  inWindow(app, `document.querySelector(${JSON.stringify(selector)})?.textContent ?? null`).catch(
    () => null,
  );

/** Click the report dialog's button of that name, in the reloaded window. */
const clickInDialog = (app: ElectronApplication, name: string) =>
  inWindow(
    app,
    `[...document.querySelectorAll('[data-testid="report-dialog"] button')].find((b) => b.textContent === ${JSON.stringify(name)}).click()`,
  );

test('an error in the editor offers a report, sent with what the author adds', async () => {
  const { app, page } = await launch();
  try {
    await page.evaluate(() => {
      setTimeout(() => {
        throw new TypeError('A test problem in the editor');
      });
    });
    const banner = page.getByTestId('problem');
    await expect(banner).toContainText(
      'Something went wrong: TypeError: A test problem in the editor',
    );
    await banner.getByRole('button', { name: 'Send Report…' }).click();
    await expect(banner).toBeHidden();

    const dialog = page.getByRole('dialog', { name: 'Send a Report' });
    await expect(dialog.getByRole('heading')).toHaveText('Something went wrong');
    // What is sent, before it is sent: the versions and the error, with no folder of the user's.
    await dialog.getByText('What is sent').click();
    const report = dialog.getByTestId('report-text');
    await expect(report).toContainText('What happened: an error in the editor');
    await expect(report).toContainText('TypeError: A test problem in the editor');
    const version = await app.evaluate(({ app: electronApp }) => electronApp.getVersion());
    await expect(report).toContainText(`Vedra Opus ${version}`);
    expect(await report.textContent()).not.toContain(homedir());

    await dialog
      .getByLabel('What were you doing? (optional)')
      .fill('Nothing much: the test threw it.');
    await dialog.getByLabel('Name (optional)').fill('Sam');
    // No address yet: there is no one to email.
    await expect(dialog.getByLabel('You may email me about this')).toBeDisabled();
    // Not an address (a tester's first report sent "test", and the site refused it): said here,
    // and the report cannot go until it is corrected or cleared.
    await dialog.getByLabel('Email (optional)').fill('test');
    await expect(dialog.getByText("That email address doesn't look right.")).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Send Report' })).toBeDisabled();
    await expect(dialog.getByLabel('You may email me about this')).toBeDisabled();
    await dialog.getByLabel('Email (optional)').fill('sam@example.com');
    await expect(dialog.getByText("That email address doesn't look right.")).toBeHidden();
    await dialog.getByLabel('You may email me about this').check();
    expect(site.received).toEqual([]);
    await dialog.getByRole('button', { name: 'Send Report' }).click();
    await expect(dialog.getByTestId('report-sent')).toContainText(
      'Sent. Thank you. Its reference is 20261203-090000-test01.',
    );

    expect(site.received).toHaveLength(1);
    expect(site.received[0]).toMatchObject({
      problem: 'error',
      what: 'TypeError: A test problem in the editor',
      note: 'Nothing much: the test threw it.',
      appVersion: version,
      name: 'Sam',
      email: 'sam@example.com',
      contactOk: true,
      showNameOnDiscord: false,
    });
    expect(String(site.received[0]!.report)).toContain('TypeError: A test problem in the editor');
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(dialog).toBeHidden();

    // The same error again is not offered again.
    await page.evaluate(() => {
      setTimeout(() => {
        throw new TypeError('A test problem in the editor');
      });
    });
    await page.waitForTimeout(500);
    await expect(page.getByTestId('problem')).toBeHidden();

    // An error in main, offered the same way; the name and email are remembered.
    await app.evaluate(() => {
      setTimeout(() => {
        throw new RangeError('A test problem in main');
      });
    });
    await expect(page.getByTestId('problem')).toContainText(
      'Something went wrong: RangeError: A test problem in main',
    );
    await page.getByTestId('problem').getByRole('button', { name: 'Send Report…' }).click();
    await expect(dialog.getByLabel('Name (optional)')).toHaveValue('Sam');
    await expect(dialog.getByLabel('Email (optional)')).toHaveValue('sam@example.com');
    await dialog.getByText('What is sent').click();
    await expect(dialog.getByTestId('report-text')).toContainText(
      "What happened: an error in the app's main process",
    );
    // The editor's error came first this session.
    await expect(dialog.getByTestId('report-text')).toContainText('Earlier this session:');
    await dialog.getByRole('button', { name: "Don't Send" }).click();
    await expect(dialog).toBeHidden();
    expect(site.received).toHaveLength(1);
  } finally {
    await app.close();
  }
});

test('an error the app shows has Send Report beside it', async () => {
  const work = mkdtempSync(join(tmpdir(), 'vo-e2e-report-'));
  const { app, page } = await launch();
  try {
    // A project file the system asks to open that is not there: the banner says so.
    await app.evaluate(
      ({ BrowserWindow }, path) => {
        BrowserWindow.getAllWindows()[0]!.webContents.send('event:openRequest', path);
      },
      join(work, 'missing.vedraopus'),
    );
    const banner = page.getByTestId('error');
    await expect(banner).toBeVisible();
    const message = (await banner.locator('span').first().textContent()) ?? '';
    await banner.getByRole('button', { name: 'Send Report…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Send a Report' });
    await expect(dialog.locator('.report-what')).toHaveText(message);
    await dialog.getByRole('button', { name: 'Send Report' }).click();
    await expect(dialog.getByTestId('report-sent')).toBeVisible();
    expect(site.received).toHaveLength(1);
    expect(site.received[0]).toMatchObject({
      problem: 'error',
      what: message,
      note: '',
      name: '',
      email: '',
      contactOk: false,
    });
  } finally {
    await app.close();
  }
});

test('a crashed window comes back with the project, and offers a report it sends only if asked', async () => {
  test.setTimeout(90_000);
  const work = mkdtempSync(join(tmpdir(), 'vo-e2e-report-'));
  const projectFile = await packTwoSlides(work);
  const { app, page, userDataDir } = await launch({ args: [projectFile] });
  try {
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    await crashWindow(app);
    // Nothing was unsaved, so the project opens again, and the report is offered.
    await expect
      .poll(() => textIn(app, '[data-testid="stage-canvas"]'), { timeout: 20_000 })
      .not.toBeNull();
    await expect
      .poll(() => textIn(app, '[data-testid="report-dialog"] h2'), { timeout: 20_000 })
      .toBe('Vedra Opus stopped unexpectedly');
    expect(await textIn(app, '[data-testid="report-dialog"] .report-what')).toMatch(
      /^The editor's window stopped: /,
    );
    await clickInDialog(app, "Don't Send");
    await expect.poll(() => textIn(app, '[data-testid="report-dialog"]')).toBeNull();
    expect(site.received).toEqual([]);
    expect(readdirSync(join(userDataDir, 'reports'))).toEqual([]);
  } finally {
    await app.close();
  }
});

test('a crash with unsaved work offers it back, and a report not answered waits for the next start', async () => {
  test.setTimeout(120_000);
  const work = mkdtempSync(join(tmpdir(), 'vo-e2e-report-'));
  const projectFile = await packTwoSlides(work);
  let launched = await launch({ args: [projectFile] });
  const { userDataDir } = launched;
  try {
    const texts = launched.page.getByTestId('stage-canvas').locator('[data-object-type="text"]');
    await expect(launched.page.getByTestId('stage-canvas')).toBeVisible();
    const before = await texts.count();
    await clickMenuItem(launched.app, 'insert.textBox');
    await expect(texts).toHaveCount(before + 1);
    await crashWindow(launched.app);
    // Unsaved: offered on the Welcome screen, as after any crash, with the report.
    await expect
      .poll(() => textIn(launched.app, '[data-testid="recovery"]'), { timeout: 20_000 })
      .not.toBeNull();
    await expect
      .poll(() => textIn(launched.app, '[data-testid="report-dialog"] h2'), { timeout: 20_000 })
      .toBe('Vedra Opus stopped unexpectedly');
    // Neither button: the app is closed with the report still offered.
  } finally {
    await launched.app.close();
  }
  expect(site.received).toEqual([]);
  expect(readdirSync(join(userDataDir, 'reports'))).toHaveLength(1);

  launched = await launch({ userDataDir });
  try {
    const dialog = launched.page.getByRole('dialog', { name: 'Send a Report' });
    await expect(dialog.getByRole('heading')).toHaveText('Vedra Opus stopped unexpectedly');
    await dialog.getByRole('button', { name: 'Send Report' }).click();
    await expect(dialog.getByTestId('report-sent')).toBeVisible();
    expect(site.received).toHaveLength(1);
    expect(site.received[0]).toMatchObject({ problem: 'crash' });
    expect(String(site.received[0]!.what)).toMatch(/^The editor's window stopped: /);
    expect(String(site.received[0]!.report)).toContain(
      "What happened: a crash in the editor's window",
    );
    await dialog.getByRole('button', { name: 'Close' }).click();
    expect(readdirSync(join(userDataDir, 'reports'))).toEqual([]);
    // The work is still offered.
    await expect(launched.page.getByTestId('recovery')).toBeVisible();
  } finally {
    await launched.app.close();
  }
});

test('an editor that cannot draw shows a page with Send Report and Reload', async () => {
  const { app, page } = await launch();
  try {
    await expect(page.locator('main.welcome')).toBeVisible();
    // A fault planted for the test: the Welcome screen's list of recovered projects (its third
    // state) set to null, so drawing it throws, as a bug in the editor would.
    await page.evaluate(() => {
      const element = document.querySelector('main.welcome')!;
      const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$'))!;
      type Hook = { next: Hook; queue: { dispatch: (value: unknown) => void } };
      const fiber = (element as unknown as Record<string, { return: { memoizedState: Hook } }>)[
        key
      ]!;
      fiber.return.memoizedState.next.next.queue.dispatch(null);
    });
    const problemPage = page.getByTestId('problem-page');
    await expect(problemPage.getByRole('heading')).toHaveText('Something went wrong');
    await expect(problemPage).toContainText(
      "TypeError: Cannot read properties of null (reading 'length')",
    );
    await problemPage.getByRole('button', { name: 'Send Report…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Send a Report' });
    await dialog.getByText('What is sent').click();
    await expect(dialog.getByTestId('report-text')).toContainText(
      'What happened: a crash in the editor',
    );
    await expect(dialog.getByTestId('report-text')).toContainText('In the editor:');
    await dialog.getByRole('button', { name: 'Send Report' }).click();
    await expect(dialog.getByTestId('report-sent')).toBeVisible();
    expect(site.received).toHaveLength(1);
    expect(site.received[0]).toMatchObject({ problem: 'crash' });
    await dialog.getByRole('button', { name: 'Close' }).click();

    // Reload: the editor again, and the report already sent is not offered again.
    await problemPage.getByRole('button', { name: 'Reload' }).click();
    await expect(page.locator('main.welcome')).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page.getByRole('dialog', { name: 'Send a Report' })).toBeHidden();
  } finally {
    await app.close();
  }
});

test('F5 sends a test report, from its dialog like any other', async () => {
  const { app, page } = await launch();
  try {
    await expect(page.locator('main.welcome')).toBeVisible();
    const { accelerator, mac } = await app.evaluate(({ Menu }) => ({
      accelerator: Menu.getApplicationMenu()!.getMenuItemById('help.testReport')!.accelerator,
      mac: process.platform === 'darwin',
    }));
    expect(accelerator).toBe('F5');
    // The key itself on Windows and Linux, through Electron's own input path, as title-bar.spec
    // does: Playwright's key presses never reach the menu. On a Mac the system's menu takes real
    // keys, which an injected one never reaches, so the item is chosen.
    if (mac) {
      await clickMenuItem(app, 'help.testReport');
    } else {
      await app.evaluate(({ BrowserWindow }) => {
        const contents = BrowserWindow.getAllWindows()[0]!.webContents;
        contents.sendInputEvent({ type: 'keyDown', keyCode: 'F5' });
        contents.sendInputEvent({ type: 'keyUp', keyCode: 'F5' });
      });
    }

    const dialog = page.getByRole('dialog', { name: 'Send a Report' });
    await expect(dialog.locator('.report-what')).toHaveText(
      'Test report: nothing went wrong. Sent from Help → Send a Test Report (F5).',
    );
    expect(site.received).toEqual([]);
    await dialog.getByRole('button', { name: 'Send Report' }).click();
    await expect(dialog.getByTestId('report-sent')).toBeVisible();
    expect(site.received).toHaveLength(1);
    expect(site.received[0]).toMatchObject({
      problem: 'error',
      what: 'Test report: nothing went wrong. Sent from Help → Send a Test Report (F5).',
    });
  } finally {
    await app.close();
  }
});
