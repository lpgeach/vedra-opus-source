import { chromium, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { answerDialogs, launchApp } from './launch';

/**
 * B38 (docs/briefs/B38-emphasis.md): an emphasis on the timeline, scrubbed in the editor; one
 * played by a trigger made in the wizard; both playing in a published course.
 */

/**
 * The Animations tab's Emphasis group. In a narrow window (CI's) the ribbon folds it into a
 * drop-down, which closes when a command is used: open it again when it is not showing.
 */
async function emphasisGroup(page: Page) {
  const group = page.getByTestId('emphasis-group');
  if (!(await group.isVisible())) {
    await page.getByTestId('ribbon').getByRole('button', { name: 'Emphasis', exact: true }).click();
  }
  await expect(group).toBeVisible();
  return group;
}

const ribbon = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
const onStage = (page: Page) =>
  page.locator('[data-testid="stage-canvas"] .stage-slide > [data-object-type="button"]');

async function rulerPoint(page: Page, seconds: number) {
  const ruler = page.getByTestId('timeline-ruler');
  await page.locator('.timeline-scroll').evaluate((element) => element.scrollTo(0, 0));
  const box = (await ruler.boundingBox())!;
  const pps = Number(await ruler.getAttribute('data-pps'));
  return { x: box.x + seconds * pps, y: box.y + 4 };
}

test('emphasis: on the timeline and by a trigger, scrubbed in the editor and played in a published course', async () => {
  test.setTimeout(120_000);
  const work = mkdtempSync(join(tmpdir(), 'vedraopus-e2e-emphasis-'));
  const out = join(work, 'out');
  mkdirSync(out);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[out]], message: [1, 1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await ribbon(page, 'Insert');
    await page.getByRole('button', { name: 'Button', exact: true }).click();
    await ribbon(page, 'Animations');

    // Grow and Shrink from 1 s, for 2 s.
    await (await emphasisGroup(page)).getByRole('button', { name: 'Add Emphasis' }).click();
    await page.getByRole('menuitem', { name: 'Grow and Shrink' }).click();
    await (await emphasisGroup(page)).getByLabel('Emphasis start').fill('1');
    await (await emphasisGroup(page)).getByLabel('Emphasis start').press('Enter');
    await (await emphasisGroup(page)).getByLabel('Emphasis length').fill('2');
    await (await emphasisGroup(page)).getByLabel('Emphasis length').press('Enter');
    const marks = page.getByTestId('timeline').getByTestId('timeline-emphasis');
    await expect(marks).toHaveCount(1);

    // Scrubbing to 2 s, halfway through it: the button at its largest.
    const at = await rulerPoint(page, 2);
    await page.mouse.move(at.x, at.y);
    await page.mouse.down();
    await expect
      .poll(() => onStage(page).evaluate((element: HTMLElement) => Number(element.style.scale)))
      .toBeGreaterThan(1.15);
    await page.mouse.up();
    // Not scrubbing: back as it is edited.
    await expect
      .poll(() => onStage(page).evaluate((element: HTMLElement) => element.style.scale))
      .toBe('');

    // Spin, only by a trigger: no mark on the timeline.
    await (await emphasisGroup(page)).getByRole('button', { name: 'Add Emphasis' }).click();
    await page.getByRole('menuitem', { name: 'Spin' }).click();
    await (await emphasisGroup(page)).getByLabel('Only by a trigger').check();
    await expect(marks).toHaveCount(1);
    await expect(
      (await emphasisGroup(page)).getByLabel('Emphasis', { exact: true }).locator('option'),
    ).toHaveText(['Grow and Shrink', 'Spin']);

    // A trigger that plays the spin when the button is clicked (the folded group closed first).
    if (await page.locator('.ribbon-group-panel').isVisible()) await page.keyboard.press('Escape');
    await page.getByRole('tab', { name: 'Triggers', exact: true }).click();
    await page.getByRole('button', { name: 'New trigger' }).click();
    const wizard = page.getByTestId('trigger-wizard');
    await wizard.getByLabel('Action', { exact: true }).selectOption('playEmphasis');
    await wizard.getByLabel('Action emphasis').selectOption({ label: 'Spin' });
    await wizard.getByLabel('Event', { exact: true }).selectOption('click');
    await expect(page.getByTestId('trigger-sentence')).toContainText('Play Spin on Button');
    await wizard.getByRole('button', { name: 'Add trigger' }).click();
    await expect(page.getByTestId('trigger-item')).toContainText(['Play Spin on Button']);

    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = page.getByTestId('publish-dialog');
    await dialog.getByRole('button', { name: 'Choose folder…' }).click();
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByTestId('publish-result')).toBeVisible();
  } finally {
    await app.close();
  }

  // The course: the button grows and shrinks from 1 s; clicked, it spins.
  const browser = await chromium.launch();
  try {
    const course = await browser.newPage();
    await course.goto(pathToFileURL(join(out, 'untitled-project', 'index.html')).href);
    const button = course.locator('[data-object-type="button"]');
    await expect
      .poll(() => button.evaluate((element: HTMLElement) => Number(element.style.scale) || 1), {
        timeout: 6000,
      })
      .toBeGreaterThan(1.05);
    await expect
      .poll(() => button.evaluate((element: HTMLElement) => element.style.scale), { timeout: 6000 })
      .toBe('');
    await button.click();
    await expect
      .poll(() => button.evaluate((element: HTMLElement) => element.style.rotate), {
        timeout: 3000,
      })
      .toMatch(/deg$/);
  } finally {
    await browser.close();
  }
});
