import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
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

const tabNamed = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true });

test('the Text Format tab appears for text, opens on edit, and font size can be typed', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await expect(tabNamed(page, 'Text Format')).toHaveCount(0);

    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    // Selected: the tab is offered, but the ribbon stays where the author was.
    await expect(tabNamed(page, 'Text Format')).toBeVisible();
    await expect(tabNamed(page, 'Insert')).toHaveAttribute('aria-selected', 'true');

    // Editing: the text tools come forward by themselves.
    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await expect(tabNamed(page, 'Text Format')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Big words');
    await page.keyboard.press('Control+a');

    // Typed a key at a time, as an author does: both digits must arrive.
    const size = page.getByLabel('Font size');
    await size.click();
    await size.pressSequentially('36');
    await expect(size).toHaveValue('36');
    await expect(
      page.getByTestId('text-editor').locator('span[style*="font-size: 36px"]'),
    ).toHaveText('Big words');
    // Enter goes back to the text, still selected, so the next tool applies to it.
    await size.press('Enter');
    await page.getByRole('button', { name: 'Larger text' }).click();
    await expect(size).toHaveValue('38');
    await page.getByRole('button', { name: 'Bold', exact: true }).click();

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('text-editor')).toHaveCount(0);
    await expect(
      box.locator('span[style*="font-size:38px"], span[style*="font-size: 38px"]'),
    ).toContainText('Big words');
    await expect(box.locator('strong')).toContainText('Big words');

    // Nothing with text selected: the tab goes and the ribbon returns to where it was.
    const canvas = (await page.getByTestId('stage-canvas').boundingBox())!;
    await page.mouse.click(canvas.x + 20, canvas.y + 20);
    await expect(tabNamed(page, 'Text Format')).toHaveCount(0);
    await expect(tabNamed(page, 'Insert')).toHaveAttribute('aria-selected', 'true');
  } finally {
    await app.close();
  }
});

test('a selected text box can be formatted as a whole without editing it', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await tabNamed(page, 'Text Format').click();
    await expect(page.getByRole('group', { name: 'Font (whole box)' })).toBeVisible();

    await page.getByRole('button', { name: 'Italic', exact: true }).click();
    await expect(box.locator('em')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Italic', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const size = page.getByLabel('Font size');
    await size.click();
    await size.pressSequentially('24');
    await expect(box.locator('span[style*="font-size"]')).toHaveCount(1);
    await expect(size).toHaveValue('24');
    expect(await box.locator('span[style*="font-size"]').getAttribute('style')).toContain('24px');

    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(box.locator('em')).toHaveCount(0);
    await expect(box.locator('span[style*="font-size"]')).toHaveCount(0);
  } finally {
    await app.close();
  }
});
