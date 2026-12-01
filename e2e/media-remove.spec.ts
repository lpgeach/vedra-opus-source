import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { answerDialogs, launchApp } from './launch';

/**
 * Media nothing uses can be taken out of the project (B52, a tester's report: "After media is
 * added, but not used, unable to remove from the project").
 */
const fixtureAssets = join(import.meta.dirname, '../fixtures/projects/two-slides/assets');
const picture = join(
  fixtureAssets,
  readdirSync(fixtureAssets).find((f) => f.endsWith('.png'))!,
);

const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });

test('a picture taken off its slide can be removed from Media, and Undo brings it back', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[picture]], message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await tab(page, 'Media').click();
    await page.getByRole('button', { name: 'Import Media…', exact: true }).click();
    const media = page.getByTestId('assets');
    await expect(media.locator('li')).toHaveCount(1);
    const name = (await media.locator('.media-name > span').first().innerText()).trim();

    // Not used yet: it can be removed. On the slide, it cannot.
    const remove = media.getByRole('button', { name: `Remove ${name}`, exact: true });
    await expect(remove).toBeVisible();
    await media.getByRole('button', { name: `Insert ${name}`, exact: true }).click();
    await expect(page.locator('.stage-slide > [data-object-type="image"]')).toHaveCount(1);
    await expect(remove).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Remove unused/ })).toHaveCount(0);

    // As the tester did: delete it from the slide, then remove it from Media.
    await page.locator('.stage-slide > [data-object-type="image"]').click();
    await page.keyboard.press('Delete');
    await expect(page.locator('.stage-slide > [data-object-type="image"]')).toHaveCount(0);
    await expect(
      page.getByRole('button', { name: 'Remove unused (1)', exact: true }),
    ).toBeVisible();
    await remove.click();
    await expect(media.locator('li')).toHaveCount(0);
    await expect(
      page.getByTestId('empty-state').filter({ hasText: 'Nothing imported yet.' }),
    ).toBeVisible();

    // One undo puts it back.
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(media.locator('li')).toHaveCount(1);

    // Remove unused takes out every one at once.
    await page.getByRole('button', { name: 'Remove unused (1)', exact: true }).click();
    await expect(media.locator('li')).toHaveCount(0);
  } finally {
    await app.close();
  }
});
