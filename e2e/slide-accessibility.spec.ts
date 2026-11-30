import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { answerDialogs, launchApp } from './launch';

/**
 * B40 (docs/briefs/B40-slide-accessibility.md): the Accessibility tab's slide section: missing
 * alt text counted and shown, the Tab order, and text boxes read as headings in the course.
 */

const fixtureAssets = join(import.meta.dirname, '../fixtures/projects/two-slides/assets');
const imagePath = join(fixtureAssets, readdirSync(fixtureAssets)[0]!);

test('the slide’s accessibility: missing alt text, the Tab order, and headings', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[imagePath]], message: [1, 1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Image…', exact: true }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    await page.getByRole('button', { name: 'Button', exact: true }).click();

    await page.getByRole('tab', { name: 'Accessibility', exact: true }).click();
    const section = page.getByTestId('slide-accessibility');
    await expect(section).toBeVisible();
    const missing = section.getByTestId('missing-alt-text');
    await expect(missing).toContainText('1 object has no alt text.');
    // The course's check says the same: one alt text problem.
    await page.getByRole('tab', { name: 'Accessibility', exact: true }).click();
    await expect(page.getByTestId('a11y-issue').filter({ hasText: 'alt text' })).toHaveCount(1);
    await page.getByRole('tab', { name: 'Accessibility', exact: true }).click();

    // Show chooses the picture, in the Object tab.
    await missing.getByRole('button', { name: 'Show' }).click();
    await expect(page.getByRole('tab', { name: 'Object', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );

    // The Tab order lists what Tab reaches on the slide: the button.
    await page.getByRole('tab', { name: 'Accessibility', exact: true }).click();
    await expect(section.getByTestId('tab-order-item')).toHaveText(['Button']);

    // A heading, kept by the format and read as one in the course.
    const headings = section.getByTestId('slide-headings');
    const readAs = headings.getByRole('combobox').first();
    await readAs.selectOption({ label: 'Heading 2' });
    await expect(readAs).toHaveValue('2');
    const preview = app.waitForEvent('window');
    await page.getByRole('button', { name: 'Preview choices', exact: true }).click();
    await page.getByRole('menuitem', { name: 'This Slide', exact: true }).click();
    const course = await preview;
    await expect(course.getByRole('heading', { level: 2 })).toHaveCount(1);
    await course.close();
  } finally {
    await app.close();
  }
});
