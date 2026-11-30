import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { answerDialogs, launchApp } from './launch';

/**
 * B50 (docs/briefs/B50-natural-voices.md): the natural voices make narration on any system,
 * offline (their worker refuses to fetch anything, so a request would fail the speech), listed
 * before the system's own voices.
 */

const vendor = join(import.meta.dirname, '..', 'vendor', 'kokoro', 'model.onnx');
const ribbon = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
const dialog = (page: Page) => page.getByTestId('speech-dialog');
const row = (page: Page, name: string | RegExp) =>
  page.getByTestId('timeline-row').filter({ hasText: name });

test('a natural voice makes narration, listed first, and another voice remakes it', async () => {
  test.setTimeout(180_000);
  expect(existsSync(vendor), 'The natural voices are fetched first: npm run fetch:kokoro').toBe(
    true,
  );
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await ribbon(page, 'Insert');
    await page.getByRole('button', { name: 'Text to Speech…', exact: true }).click();

    // The natural voices come first, British and American, before any of the system's (under
    // their own heading when there are both; a machine with no system voices has none).
    const voice = dialog(page).getByLabel('Voice');
    await expect(voice.locator('option').first()).toHaveText('Emma (en-GB)');
    const values = await voice
      .locator('option')
      .evaluateAll((options) => options.map((option) => (option as HTMLOptionElement).value));
    const natural = values.filter((value) => value.startsWith('kokoro:'));
    expect(natural).toEqual(expect.arrayContaining(['kokoro:bm_george', 'kokoro:af_heart']));
    expect(values.slice(0, natural.length)).toEqual(natural);
    if (values.length > natural.length) {
      await expect(voice.locator('optgroup').first()).toHaveAttribute('label', 'Natural voices');
    }
    await expect(dialog(page)).toContainText('nothing is sent anywhere');
    await voice.selectOption('kokoro:bf_emma');

    await dialog(page)
      .getByLabel('Speech text')
      .fill('Welcome to the course. In 2026, Britain launched more satellites than ever.');
    await dialog(page).getByRole('button', { name: 'Insert', exact: true }).click();
    await expect(dialog(page)).toHaveCount(0, { timeout: 120_000 });

    // A sound of the right length for what it says, on the timeline.
    const bar = row(page, 'Speech: Welcome to the course').getByTestId('timeline-bar');
    const length = Number(await bar.getAttribute('data-duration'));
    expect(length).toBeGreaterThan(3);
    expect(length).toBeLessThan(15);

    // Remade in another voice, slower: longer; one undo puts the first back.
    await page.getByRole('tab', { name: 'Object', exact: true }).click();
    await page.getByRole('button', { name: 'Edit speech…' }).click();
    await expect(voice).toHaveValue('kokoro:bf_emma');
    await voice.selectOption('kokoro:bm_george');
    await dialog(page).getByLabel('Speed').fill('0.7');
    await dialog(page).getByRole('button', { name: 'Update' }).click();
    await expect(dialog(page)).toHaveCount(0, { timeout: 120_000 });
    await expect
      .poll(async () => Number(await bar.getAttribute('data-duration')))
      .toBeGreaterThan(length + 1);
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(bar).toHaveAttribute('data-duration', String(length));
  } finally {
    await app.close();
  }
});
