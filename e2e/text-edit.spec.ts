import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

test('typing into a text box on the stage changes its text, and undo takes it back', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await expect(box).toHaveCount(1);

    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.type('Hello world');
    await page.keyboard.press('Escape');
    await expect(box).toContainText('Hello world');

    // One undo step takes the typing back.
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(box).not.toContainText('Hello world');
  } finally {
    await app.close();
  }
});

test('clicking outside the text box keeps what was typed', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.type('Kept text');

    // Click empty stage, well away from the box (the box is in the middle).
    const canvas = page.getByTestId('stage-canvas');
    const bounds = (await canvas.boundingBox())!;
    await page.mouse.click(bounds.x + 20, bounds.y + 20);
    await expect(page.getByTestId('text-editor')).toHaveCount(0);
    await expect(box).toContainText('Kept text');
  } finally {
    await app.close();
  }
});

test('leaving the text box by another route, such as switching view, keeps what was typed', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.type('Still here');

    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await expect(page.getByTestId('overview')).toBeVisible();
    await page.getByRole('button', { name: 'Slide View', exact: true }).click();
    await expect(box).toContainText('Still here');
  } finally {
    await app.close();
  }
});
