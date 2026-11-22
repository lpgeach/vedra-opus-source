import { expect, test } from '@playwright/test';
import type { ElectronApplication } from '@playwright/test';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { packTwoSlides } from './fixture';
import { answerDialogs, launchApp } from './launch';

/**
 * The handout as PDF (docs/briefs/P11.3-video-and-handout.md, part A): File →
 * Export Handout… prints the project's slides and notes to a PDF, one a page
 * or three a page with lines.
 */

async function chooseMenuItem(app: ElectronApplication, id: string): Promise<void> {
  await app.evaluate(({ Menu }, menuId) => {
    Menu.getApplicationMenu()!.getMenuItemById(menuId)!.click();
  }, id);
}

/** The pages a PDF says it has: each page object is `/Type /Page`, the tree `/Type /Pages`. */
const pageCount = (file: string) =>
  (
    readFileSync(file)
      .toString('latin1')
      .match(/\/Type\s*\/Page(?!s)/g) ?? []
  ).length;

test('a handout of each slide and its notes is printed to a PDF', async () => {
  test.setTimeout(120_000);
  const dir = mkdtempSync(join(tmpdir(), 'vo-e2e-handout-'));
  const project = await packTwoSlides(dir);
  const notesPdf = join(dir, 'notes.pdf');
  const linesPdf = join(dir, 'lines.pdf');
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[project]], save: [notesPdf, linesPdf] });
    await page.getByRole('button', { name: 'Open…', exact: true }).click();
    await expect(page.getByTestId('slide-list').locator('.slide-item')).toHaveCount(2);

    await chooseMenuItem(app, 'file.exportHandout');
    const dialog = page.getByTestId('handout-dialog');
    // The handout is drawn in the page, hidden until printed.
    const handout = page.getByTestId('handout');
    await expect(handout).toBeHidden();
    await expect(handout.getByTestId('handout-slide')).toHaveCount(2);
    await expect(handout.locator('.handout-slide-title')).toHaveText(['1. Welcome', '2. The End']);
    await expect(handout.getByTestId('handout-notes')).toHaveCount(2);

    await dialog.getByRole('button', { name: 'Export PDF…' }).click();
    await expect(dialog.getByRole('status')).toHaveText(`Saved to ${notesPdf}`);
    expect(readFileSync(notesPdf).subarray(0, 5).toString('latin1')).toBe('%PDF-');
    expect(pageCount(notesPdf)).toBe(2);

    // Three a page, with lines: one page.
    await dialog.getByRole('radio', { name: 'Three slides a page, with lines for notes' }).check();
    await expect(handout).toHaveAttribute('data-layout', 'lines');
    await dialog.getByRole('button', { name: 'Export PDF…' }).click();
    await expect(dialog.getByRole('status')).toHaveText(`Saved to ${linesPdf}`);
    expect(pageCount(linesPdf)).toBe(1);

    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(handout).toHaveCount(0);
  } finally {
    await app.close();
  }
});
