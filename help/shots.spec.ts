import { expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { answerDialogs, launchApp } from '../e2e/launch';

/**
 * The help pages' screenshots, and the downloads page's (docs/briefs/B26-help-wiki.md).
 * `npm run help:shots` builds the app and retakes them all into help/images/. Each test
 * drives the app as an author would, so a renamed control fails here instead of leaving a
 * picture that no longer matches the app.
 */

const images = join(import.meta.dirname, 'images');
mkdirSync(images, { recursive: true });

const DONT_SAVE = 1;

/** The window at a size that reads well on a web page. */
async function windowSize(app: ElectronApplication, width = 1600, height = 1000): Promise<void> {
  await app.evaluate(
    ({ BrowserWindow }, [w, h]) => BrowserWindow.getAllWindows()[0]!.setSize(w!, h!),
    [width, height],
  );
}

async function theme(page: Page, name: 'Light' | 'Dark'): Promise<void> {
  await ribbonTab(page, 'View');
  await page.getByRole('radio', { name, exact: true }).click();
}

async function ribbonTab(page: Page, name: string): Promise<void> {
  await page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
}

/** Open the demo course, as the Welcome screen's button does. */
async function openDemo(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Explore the Demo Course', exact: true }).click();
  await expect(page.getByTestId('project-title')).toHaveValue('The UK Space Industry in 2026', {
    timeout: 60_000,
  });
}

/** The slide in the Slides panel at this position (0 is the first). */
async function slide(page: Page, index: number): Promise<void> {
  await page.getByTestId('slide-list').locator('.slide-item').nth(index).click();
}

/** Let fonts, pictures and layout settle before a picture is taken. */
async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  });
  await page.waitForTimeout(300);
}

async function shot(page: Page, name: string): Promise<void> {
  await settle(page);
  await page.screenshot({ path: join(images, `${name}.png`) });
}

/** A picture of one part of the window, by its test id. */
async function part(page: Page, testId: string, name: string): Promise<void> {
  await settle(page);
  await page
    .getByTestId(testId)
    .first()
    .screenshot({ path: join(images, `${name}.png`) });
}

const TABS = ['Home', 'Insert', 'Slides', 'Design', 'Transitions', 'Animations', 'View'];

test('the Welcome screen', async () => {
  const { app, page } = await launchApp();
  try {
    await windowSize(app);
    await expect(
      page.getByRole('button', { name: 'Explore the Demo Course', exact: true }),
    ).toBeVisible();
    await shot(page, 'welcome');
  } finally {
    await app.close();
  }
});

test('the editor, the ribbon tab by tab, and the Overview', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [DONT_SAVE] });
    await windowSize(app);
    await openDemo(page);
    await theme(page, 'Light');
    await slide(page, 0);
    await shot(page, 'editor');
    // With the title's text box selected, so text tools are live on Home.
    await page.getByTestId('stage-canvas').locator('[data-object-type="text"]').nth(1).click();
    for (const tab of TABS) {
      await ribbonTab(page, tab);
      await part(page, 'ribbon', `ribbon-${tab.toLowerCase()}`);
    }
    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await shot(page, 'overview');
  } finally {
    await app.close();
  }
});

test('the Transitions tab, light and dark', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [DONT_SAVE] });
    await windowSize(app);
    await openDemo(page);
    await slide(page, 2);
    for (const name of ['Light', 'Dark'] as const) {
      await theme(page, name);
      await ribbonTab(page, 'Transitions');
      await page.mouse.move(0, 0);
      await part(page, 'ribbon', `transitions-${name.toLowerCase()}`);
    }
  } finally {
    await app.close();
  }
});

test('the downloads page: the editor with the demo course, light and dark', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [DONT_SAVE] });
    await windowSize(app);
    await openDemo(page);
    await theme(page, 'Light');
    await ribbonTab(page, 'Home');
    await slide(page, 0);
    await shot(page, 'readme-editor-light');

    await theme(page, 'Dark');
    await ribbonTab(page, 'Home');
    await slide(page, 3);
    await shot(page, 'readme-editor-dark');
  } finally {
    await app.close();
  }
});
