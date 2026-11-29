import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B23 (docs/briefs/B23-title-bar-saved-and-steps.md): the title bar says whether the project is
 * saved, and lists the recent steps beside Undo; choosing one undoes back to it.
 */
test('the saved label follows edits and saves; choosing a recent step undoes back to it', async () => {
  const saved = join(mkdtempSync(join(tmpdir(), 'vedraopus-steps-')), 'steps.vedraopus');
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1], save: [saved] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const bar = page.getByTestId('title-bar');
    const label = bar.getByTestId('save-state');
    const title = bar.getByTestId('project-title');
    const steps = bar.getByRole('button', { name: 'Recent steps' });

    // A new project: nothing to undo, and never saved.
    await expect(steps).toBeDisabled();
    await expect(label).toHaveText('Not saved yet');

    // Three steps: a rename, a new slide, another rename.
    await title.fill('First');
    await expect(label).toHaveText('Not saved yet');
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Home', exact: true }).click();
    await page.getByRole('button', { name: 'New Slide', exact: true }).click();
    await expect(page.getByTestId('slide-list').locator('.slide-item')).toHaveCount(2);
    await title.fill('Second');

    // Saved, then changed again.
    await bar.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(label).toHaveText('Saved');
    await title.fill('Third');
    await expect(label).toHaveText('Unsaved changes');

    // The list, newest first, in words.
    await steps.click();
    const menu = page.getByRole('menu', { name: 'Undo back to' });
    const items = menu.getByRole('menuitem');
    const words = await items.allTextContents();
    expect(words.slice(0, 2)).toEqual(['Rename the course', 'Rename the course']);
    expect(words).toContain('Add a slide');
    const addSlide = words.indexOf('Add a slide');

    // Choosing "Add a slide" undoes it and everything after: one slide, the first title.
    await items.nth(addSlide).click();
    await expect(menu).toBeHidden();
    await expect(page.getByTestId('slide-list').locator('.slide-item')).toHaveCount(1);
    await expect(title).toHaveValue('First');

    // Redo brings them back, one at a time.
    await bar.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(page.getByTestId('slide-list').locator('.slide-item')).toHaveCount(2);
    await expect(title).toHaveValue('First');
    await bar.getByRole('button', { name: 'Redo', exact: true }).click();
    await expect(title).toHaveValue('Second');
  } finally {
    await app.close();
  }
});
