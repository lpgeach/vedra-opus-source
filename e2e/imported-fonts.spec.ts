import { chromium, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { copyFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { answerDialogs, launchApp } from './launch';

/**
 * Imported fonts (docs/briefs/B47-imported-fonts.md), from feedback: a font the author brings in
 * travels with the course, in the editor, Preview and the published course. The test font is
 * Inter (SIL Open Font License, already a dependency), copied under another name so it is not
 * the Inter the editor ships with.
 */
const FAMILY = 'Imported Sample';

/** Whether this page has the imported font loaded and ready to draw with. */
const fontReady = (page: Page) =>
  page.evaluate(async (family) => {
    await document.fonts.ready;
    const faces = [...document.fonts].filter((face) => face.family.replace(/"/g, '') === family);
    await Promise.all(faces.map((face) => face.load().catch(() => undefined)));
    return faces.some((face) => face.status === 'loaded');
  }, FAMILY);

test('an imported font is listed, draws text in the editor, Preview and the published course', async () => {
  test.setTimeout(120_000);
  const work = mkdtempSync(join(tmpdir(), 'vedraopus-e2e-fonts-'));
  const fontFile = join(work, `${FAMILY}.woff2`);
  copyFileSync(
    join(
      import.meta.dirname,
      '../node_modules/@fontsource/inter/files/inter-latin-400-normal.woff2',
    ),
    fontFile,
  );
  const out = join(work, 'published');
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[fontFile], [out]], message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();

    // Design → Import Font…: the licence reminder, then the file.
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Design', exact: true }).click();
    await page.getByRole('button', { name: 'Import Font…', exact: true }).click();
    const dialog = page.getByTestId('font-import-dialog');
    await expect(dialog.getByTestId('font-licence')).toContainText('licence lets you embed them');
    await dialog.getByRole('button', { name: 'Choose Font Files…', exact: true }).click();
    await expect(dialog.getByTestId('imported-fonts')).toHaveText(FAMILY);
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect.poll(() => fontReady(page)).toBe(true);

    // In the Font list, and drawing a text box.
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.getByTestId('stage-canvas').locator('[data-object-type="text"]').first();
    await box.dblclick();
    await page.keyboard.press('ControlOrMeta+A');
    await page.keyboard.type('Hello');
    await page.keyboard.press('Escape');
    await expect(box).toContainText('Hello');
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Home', exact: true }).click();
    const font = page.getByTestId('ribbon').getByRole('combobox', { name: 'Font', exact: true });
    await expect(font.locator(`optgroup[label="Imported with this course"] option`)).toHaveText([
      FAMILY,
    ]);
    await font.selectOption(FAMILY);
    const text = page.getByTestId('stage-canvas').locator('[data-object-type="text"]').first();
    await expect(text.locator(`[style*="${FAMILY}"]`).first()).toBeVisible();

    // The Media panel names it.
    await page.getByRole('tab', { name: 'Media', exact: true }).click();
    await expect(page.getByTestId('assets')).toContainText(`Font: ${FAMILY}`);

    // In Preview.
    const preview = app.waitForEvent('window');
    await page.getByRole('button', { name: 'Preview choices', exact: true }).click();
    await page.getByRole('menuitem', { name: 'This Slide', exact: true }).click();
    const course = await preview;
    await expect(course.getByText('Hello')).toBeVisible();
    await expect.poll(() => fontReady(course)).toBe(true);
    await expect(
      course.locator(`[style*="${FAMILY}"]`).filter({ hasText: 'Hello' }).first(),
    ).toBeVisible();
    await course.close();

    // Published.
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const publish = page.getByTestId('publish-dialog');
    await publish.getByRole('button', { name: 'Choose folder…' }).click();
    await publish.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByTestId('publish-result')).toBeVisible();
  } finally {
    await app.close();
  }

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(join(out, 'untitled-project', 'index.html')).href);
    await expect(page.getByText('Hello')).toBeVisible();
    await expect.poll(() => fontReady(page)).toBe(true);
    // And the text is set in it.
    await expect(
      page.locator(`[style*="${FAMILY}"]`).filter({ hasText: 'Hello' }).first(),
    ).toBeVisible();
  } finally {
    await browser.close();
  }
});
