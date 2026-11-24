import { expect, test } from '@playwright/test';
import type { ElectronApplication } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeTestStory } from '../apps/desktop/src/main/import/storyline/test-story';
import { answerDialogs, launchApp } from './launch';

/**
 * Importing an Articulate Storyline course (docs/briefs/B5-storyline-import.md): a
 * course made by our own test code becomes a new, unsaved project, with the import
 * report; it plays in Preview.
 */

const DONT_SAVE = 1;

const chooseMenuItem = (app: ElectronApplication, id: string) =>
  app.evaluate(({ Menu }, itemId) => {
    Menu.getApplicationMenu()!.getMenuItemById(itemId)!.click();
  }, id);

test('a .story course imports from the Welcome screen, with its report, and plays', async () => {
  test.setTimeout(120_000);
  const work = mkdtempSync(join(tmpdir(), 'vo-e2e-storyline-'));
  const course = join(work, 'Safety basics.story');
  await writeTestStory(course);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[course]], message: [DONT_SAVE] });
    await page.getByRole('button', { name: 'Import Storyline Course…', exact: true }).click();
    const report = page.getByTestId('import-report');
    await expect(report).toBeVisible({ timeout: 60_000 });
    await expect(report.getByRole('heading')).toHaveText('Storyline import');
    // Since B5 part B its slider, table and motion paths come across too: nothing is left out.
    await expect(report.getByRole('status')).toHaveText('Everything in the course came across.');
    await expect(report.getByTestId('import-report-item')).toHaveCount(0);
    await report.getByRole('button', { name: 'Close', exact: true }).click();

    // A new, unsaved project named after the file, with the course's slides.
    await expect(page.getByTestId('project-title')).toHaveValue('Safety basics');
    await expect(page.getByTestId('project-status')).toContainText('Unsaved');
    const slides = page.getByTestId('slide-list').locator('.slide-item');
    await expect(slides).toHaveCount(2);
    await expect(slides.first()).toContainText('Welcome');
    await expect(page.getByTestId('stage-canvas')).toContainText('Welcome aboard');

    // It plays: the title, the button, and the master's own text.
    const [preview] = await Promise.all([
      app.waitForEvent('window'),
      page.getByTestId('title-bar').getByRole('button', { name: 'Preview', exact: true }).click(),
    ]);
    const stage = preview.locator('.vo-player-stage');
    await expect(stage).toContainText('Welcome aboard');
    await expect(stage).toContainText('Continue', { timeout: 10_000 });
    await expect(stage).toContainText('Our logo');
    // Clicking the picture shows the layer; clicking its text hides it again.
    await stage.locator('[data-object-type="image"]').first().click();
    await expect(stage).toContainText('A little more detail.');
    // A hidden layer stays in the page, hidden: so look for the text being hidden, not gone.
    await stage.getByText('A little more detail.').click();
    await expect(stage.getByText('A little more detail.')).toBeHidden();

    // Continue goes on to slide 2 (B5 part B): its table and slider are there, and the rocket,
    // placed at (100, 400), rises along its line to (100, 100) as the timeline starts.
    await stage.getByText('Continue').click();
    await expect(stage.locator('[data-object-type="table"]')).toContainText('Tea');
    await expect(stage.locator('[data-object-type="slider"]')).toBeVisible();
    const stageBox = (await stage.boundingBox())!;
    const scale = stageBox.width / 960;
    const shapes = stage.locator('[data-object-type="shape"]');
    const rocketAt = async (y: number) => {
      for (const shape of await shapes.all()) {
        const box = await shape.boundingBox();
        if (
          box &&
          Math.abs(box.x - (stageBox.x + 100 * scale)) < 3 &&
          Math.abs(box.y - (stageBox.y + y * scale)) < 3
        )
          return true;
      }
      return false;
    };
    await expect.poll(() => rocketAt(100), { timeout: 10_000 }).toBe(true);
    expect(await rocketAt(400)).toBe(false);
    await preview.close();
  } finally {
    await app.close();
  }
});

test('File → Import Articulate Storyline Course… says so when a file is not a course', async () => {
  const work = mkdtempSync(join(tmpdir(), 'vo-e2e-storyline-bad-'));
  const notCourse = join(work, 'notes.story');
  writeFileSync(notCourse, 'not a course');
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[notCourse]] });
    // The Welcome screen is up, so the page is listening for the menu's commands.
    await expect(page.getByRole('button', { name: 'New Project', exact: true })).toBeVisible();
    await chooseMenuItem(app, 'file.importStoryline');
    await expect(page.getByTestId('error')).toContainText('not an Articulate Storyline course');
  } finally {
    await app.close();
  }
});
