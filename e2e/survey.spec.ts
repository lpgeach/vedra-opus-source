import { chromium, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { answerDialogs, launchApp } from './launch';

/** Survey questions, authored through the editor (docs/briefs/P7.3-survey-types.md). */

const ribbon = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
const form = (page: Page) => page.getByTestId('question-form');
const insertSurvey = async (page: Page, kind: string) => {
  await ribbon(page, 'Insert');
  await page.getByRole('button', { name: 'Survey', exact: true }).click();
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

test('pick one and essay: set up in Form View, kept, and answered in the course', async () => {
  test.setTimeout(120_000);
  const work = mkdtempSync(join(tmpdir(), 'eloquent-e2e-survey-'));
  const file = join(work, 'survey.eloquent');
  const out = join(work, 'out');
  mkdirSync(out);

  const first = await launchApp();
  try {
    const { app, page } = first;
    await answerDialogs(app, { save: [file], message: [1, 1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();

    // Slide 2: pick one, four answers, a thank-you, and on to the essay by name.
    await insertSurvey(page, 'Pick One');
    await expect(form(page).getByLabel('Question type', { exact: true })).toHaveValue('pickOne');
    // A survey has no score or attempts, and no right answer to tick.
    await expect(form(page).getByRole('group', { name: 'Score', exact: true })).toHaveCount(0);
    await expect(form(page).getByLabel('Attempts allowed', { exact: true })).toHaveCount(0);
    await expect(form(page).getByLabel('Choice 1 is correct', { exact: true })).toHaveCount(0);
    await type(page, 'Question text', 'How often do you back up your work?');
    await type(page, 'Choice 1 text', 'Daily');
    await type(page, 'Choice 2 text', 'Weekly');
    await type(page, 'Choice 3 text', 'Monthly');
    await form(page).getByRole('button', { name: 'Add choice', exact: true }).click();
    await type(page, 'Choice 4 text', 'Never');
    await type(page, 'Thank-you feedback', 'Thanks for telling us.');

    // Slide 3: an essay; the slide shows a tall box.
    await insertSurvey(page, 'Essay');
    await expect(page.getByTestId('question-kind')).toHaveText('Essay (survey)');
    await expect(page.getByTestId('question-any-answer')).toBeVisible();
    await type(page, 'Question text', 'What would make backing up easier?');

    // Back to the first: after answering, go to the essay.
    await slideItem(page, 2).click();
    await form(page)
      .getByLabel('After answering', { exact: true })
      .selectOption({ label: 'Go to “Essay”' });

    await ribbon(page, 'Home');
    await slideItem(page, 3).click();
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
    await expect(form(page).getByLabel('Choice 4 text', { exact: true })).toHaveValue('Never');
    await expect(form(page).getByLabel('Thank-you feedback', { exact: true })).toHaveValue(
      'Thanks for telling us.',
    );
    await expect(
      form(page).getByLabel('After answering', { exact: true }).locator('option:checked'),
    ).toHaveText('Go to “Essay”');
    await slideItem(page, 3).click();
    await page.getByRole('button', { name: 'Slide', exact: true }).click();
    await expect(
      page.getByTestId('stage-canvas').locator('[data-object-type="textEntry"]'),
    ).toHaveCount(1);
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
    // Nothing picked: no answer yet.
    await page.getByText('Submit', { exact: true }).click();
    await expect(position).toHaveText('Slide 2 of 4');
    await page.getByText('Never', { exact: true }).click();
    await page.getByText('Submit', { exact: true }).click();
    await expect(position).toHaveText('Slide 3 of 4');
    await page.locator('textarea.elo-entry').fill('Do it for me.\nAt night.');
    await page.getByText('Submit', { exact: true }).click();
    await expect(position).toHaveText('Slide 4 of 4');
  } finally {
    await browser.close();
  }
});
