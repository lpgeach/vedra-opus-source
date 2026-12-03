import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { chooseEffect } from './animation';
import { answerDialogs, launchApp, previewFrom } from './launch';

/**
 * When each paragraph comes in (docs/briefs/B55-paragraph-timing.md, a tester's suggestion):
 * one after another with a gap, or each on a click or Next.
 */

const ribbon = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();

test('paragraphs with a gap, and then each on a click: in the course, a click or Next brings the next', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await ribbon(page, 'Insert');
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await box.dblclick();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('First');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Second');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Third');
    await page.keyboard.press('Escape');

    await ribbon(page, 'Animations');
    await chooseEffect(page, 'Entrance', 'Fade');
    await page.getByLabel('Entrance by paragraph').check();
    const timing = page.getByRole('button', { name: 'Entrance paragraph timing' });
    await expect(timing).toHaveText(/0 s gap/);

    // A gap of 1 s: the timeline's bar for the entrance grows by the two gaps.
    const entrance = page.getByTestId('timeline-entrance').first();
    const before = (await entrance.boundingBox())!.width;
    await timing.click();
    const panel = page.getByRole('dialog', { name: 'Entrance paragraph timing' });
    await panel.getByLabel('Entrance paragraph gap').fill('1');
    await panel.getByLabel('Entrance paragraph gap').press('Enter');
    await expect(timing).toHaveText(/1 s gap/);
    await expect
      .poll(async () => (await entrance.boundingBox())!.width)
      .toBeGreaterThan(before * 2);

    // Each on a click.
    await panel.getByLabel('Each on a click, or Next').check();
    await expect(timing).toHaveText(/On click/);
    await page.keyboard.press('Escape');

    const [preview] = await Promise.all([
      app.waitForEvent('window'),
      previewFrom(page, 'This Slide'),
    ]);
    const stage = preview.locator('.vo-player-stage');
    const opacity = (text: string) =>
      stage.getByText(text, { exact: true }).evaluate((el) => Number(getComputedStyle(el).opacity));
    // The first comes in with the timeline; the second waits.
    await expect.poll(() => opacity('First'), { timeout: 30_000 }).toBeGreaterThan(0.95);
    await preview.waitForTimeout(1500);
    expect(await opacity('Second')).toBeLessThan(0.05);
    // A click anywhere on the slide brings the second.
    const area = (await stage.boundingBox())!;
    await preview.mouse.click(area.x + area.width - 20, area.y + area.height - 20);
    await expect.poll(() => opacity('Second')).toBeGreaterThan(0.95);
    expect(await opacity('Third')).toBeLessThan(0.05);
    // Next brings the third, and the slide stays.
    await preview.getByRole('button', { name: 'Next', exact: true }).click();
    await expect.poll(() => opacity('Third')).toBeGreaterThan(0.95);
    await expect(stage.getByText('First', { exact: true })).toBeVisible();
    await preview.close();
  } finally {
    await app.close();
  }
});
