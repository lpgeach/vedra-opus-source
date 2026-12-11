import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

test('Enter or double-click starts typing in a selected shape (alpha 11 feedback)', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Shape', exact: true }).click();
    await page
      .getByTestId('shape-gallery')
      .getByRole('button', { name: 'Rectangle', exact: true })
      .click();
    const shape = page.locator('.stage-slide > [data-object-type="shape"]');
    await expect(shape).toHaveCount(1);

    // Enter starts typing (shape text entry was not discoverable).
    await shape.click({ force: true });
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.type('Hello shape');
    await page.keyboard.press('Escape');
    await expect(shape).toContainText('Hello shape');

    // Double-click also starts typing on an existing shape.
    await shape.dblclick({ force: true });
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Replaced');
    await page.keyboard.press('Escape');
    await expect(shape).toContainText('Replaced');
  } finally {
    await app.close();
  }
});
