import { chromium, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { answerDialogs, launchApp } from './launch';

const ribbon = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
const form = (page: Page) => page.getByTestId('question-form');
const insertQuestion = async (page: Page, kind: string) => {
  await ribbon(page, 'Insert');
  await page.getByRole('button', { name: 'Question', exact: true }).click();
  await page.getByRole('menuitem', { name: kind, exact: true }).click();
  await expect(form(page)).toBeVisible();
};
async function type(page: Page, label: string, text: string) {
  const field = form(page).getByLabel(label, { exact: true });
  await field.fill(text);
  await field.blur();
}
const slideItem = (page: Page, n: number) =>
  page
    .getByTestId('slide-list')
    .getByRole('button')
    .nth(n - 1);

test('fill in the blank and matching: set up in Form View, kept, and answered in the course', async () => {
  test.setTimeout(120_000);
  const work = mkdtempSync(join(tmpdir(), 'eloquent-e2e-graded-'));
  const file = join(work, 'graded.eloquent');
  const out = join(work, 'out');
  mkdirSync(out);

  const first = await launchApp();
  try {
    const { app, page } = first;
    await answerDialogs(app, { save: [file], message: [1, 1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();

    // Slide 2: fill in the blank, with two right answers.
    await insertQuestion(page, 'Fill in the Blank');
    await expect(page.getByTestId('question-kind')).toHaveText('Fill in the blank');
    await type(page, 'Question text', 'What is the capital of France?');
    await type(page, 'Answer 1', 'Paris');
    await form(page).getByRole('button', { name: 'Add answer' }).click();
    await type(page, 'Answer 2', 'Paris, France');
    await expect(page.getByTestId('question-answer')).toHaveCount(2);

    // Slide 3: matching, three countries to their capitals.
    await insertQuestion(page, 'Matching (Dropdowns)');
    await type(page, 'Question text', 'Match each country to its capital.');
    const capitals: [string, string][] = [
      ['France', 'Paris'],
      ['Italy', 'Rome'],
      ['Spain', 'Madrid'],
    ];
    for (const [index, [country, capital]] of capitals.entries()) {
      await type(page, `Item ${index + 1} text`, country);
      await type(page, `Item ${index + 1} match`, capital);
    }
    // Slide View shows the items and the dropdowns.
    await page.getByRole('button', { name: 'Slide', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toContainText('Italy');
    await expect(
      page.getByTestId('stage-canvas').locator('[data-object-type="dropdown"]'),
    ).toHaveCount(3);
    await page.getByRole('button', { name: 'Form', exact: true }).click();

    await ribbon(page, 'Home');
    await page.getByRole('button', { name: 'New Slide' }).click();
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByTestId('project-status')).toContainText('Saved');
  } finally {
    await first.app.close();
  }

  const second = await launchApp({ args: [file] });
  try {
    const { app, page } = second;
    await answerDialogs(app, { open: [[out]], message: [1, 1] });
    await slideItem(page, 2).click();
    await expect(form(page).getByLabel('Answer 2', { exact: true })).toHaveValue('Paris, France');
    await slideItem(page, 3).click();
    await expect(form(page).getByLabel('Item 2 match', { exact: true })).toHaveValue('Rome');
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = page.getByTestId('publish-dialog');
    await dialog.getByRole('button', { name: 'Choose folder…' }).click();
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByTestId('publish-result')).toBeVisible();
  } finally {
    await second.app.close();
  }

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    await page.goto(pathToFileURL(join(out, 'untitled-project', 'index.html')).href);
    const position = page.locator('.elo-player-position');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(position).toHaveText('Slide 2 of 4');
    await page.locator('input.elo-entry').fill('  paris ');
    await page.getByText('Submit', { exact: true }).click();
    await expect(position).toHaveText('Slide 3 of 4');
    for (const [index, capital] of ['Paris', 'Rome', 'Madrid'].entries()) {
      await page.getByLabel(`Match ${index + 1}`, { exact: true }).selectOption(capital);
    }
    await page.getByText('Submit', { exact: true }).click();
    await expect(position).toHaveText('Slide 4 of 4');
  } finally {
    await browser.close();
  }
});
