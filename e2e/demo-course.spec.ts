import { expect, test } from '@playwright/test';
import type { ElectronApplication } from '@playwright/test';
import { answerDialogs, launchApp, previewFrom } from './launch';

/**
 * The demo course (docs/briefs/B4-demo-course.md): it ships with the app, opens from the
 * Welcome screen and from Help → Open Demo Course as a new, unsaved copy, and its media
 * are credited in the Third-Party Notices.
 */

const DONT_SAVE = 1;

const chooseMenuItem = (app: ElectronApplication, id: string) =>
  app.evaluate(({ Menu }, itemId) => {
    Menu.getApplicationMenu()!.getMenuItemById(itemId)!.click();
  }, id);

test('the demo course opens from the Welcome screen and the Help menu, as an unsaved copy', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [DONT_SAVE, DONT_SAVE] });
    await page.getByRole('button', { name: 'Explore the Demo Course', exact: true }).click();
    await expect(page.getByTestId('project-title')).toHaveValue('The UK Space Industry in 2026', {
      timeout: 60_000,
    });
    // A copy: unsaved, with no file of its own, so the one that ships is never written.
    await expect(page.getByTestId('project-status')).toContainText('Unsaved');
    const slides = page.getByTestId('slide-list').locator('.slide-item');
    // 23 course slides and the bank's 3 questions.
    await expect(slides).toHaveCount(26);
    await expect(slides.first()).toContainText('The UK Space Industry in 2026');

    // Again from the Help menu, over the open copy (which asks first; Don't Save). The open
    // copy's title is changed first, so the original title coming back shows the new copy has
    // loaded. Without that, the test could close the app mid-load and hang there (session 115).
    await page.getByTestId('project-title').fill('Changed copy');
    await expect(page.getByTestId('project-title')).toHaveValue('Changed copy');
    await chooseMenuItem(app, 'help.demo');
    await expect(page.getByTestId('project-title')).toHaveValue('The UK Space Industry in 2026', {
      timeout: 60_000,
    });
    await expect(page.getByTestId('project-status')).toContainText('Unsaved');

    // Its media are credited.
    await chooseMenuItem(app, 'help.thirdPartyNotices');
    const notices = page.getByRole('dialog', { name: 'Third-Party Notices' });
    await expect(notices).toContainText('Demo course media');
    await expect(notices).toContainText('CC-BY-4.0; public domain');
  } finally {
    await app.close();
  }
});

test('the demo course is narrated by a natural voice, in Deep Space, with Outfit headings (B51)', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [DONT_SAVE] });
    await page.getByRole('button', { name: 'Explore the Demo Course', exact: true }).click();
    await expect(page.getByTestId('project-title')).toHaveValue('The UK Space Industry in 2026', {
      timeout: 60_000,
    });
    await page.getByTestId('slide-list').locator('.slide-item').nth(2).click();

    // The narration was made by Emma, one of the natural voices (B50).
    await page
      .getByTestId('timeline-row')
      .filter({ hasText: 'Narration' })
      .locator('.timeline-name')
      .click();
    await page.getByRole('tab', { name: 'Object', exact: true }).click();
    await page.getByRole('button', { name: 'Edit speech…' }).click();
    const speech = page.getByTestId('speech-dialog');
    await expect(speech.getByLabel('Voice')).toHaveValue('kokoro:bf_emma');
    await speech.getByRole('button', { name: 'Cancel' }).click();

    // As a learner sees it: Deep Space behind the slide, the heading in the course's Outfit.
    const [preview] = await Promise.all([
      app.waitForEvent('window'),
      previewFrom(page, 'This Slide'),
    ]);
    const heading = preview.locator('.vo-player-stage').getByText('An £18.6 billion industry');
    await expect(heading).toBeVisible({ timeout: 30_000 });
    expect(await heading.evaluate((el) => getComputedStyle(el).fontFamily)).toContain('Outfit');
    // The course carries the font, and it loads (fonts.check alone is true with no such font).
    await expect
      .poll(() =>
        preview.evaluate(async () => {
          await document.fonts.ready;
          return [...document.fonts].some(
            (face) => face.family.replace(/"/g, '') === 'Outfit' && face.status === 'loaded',
          );
        }),
      )
      .toBe(true);
    const background = preview.locator('.vo-player-stage .vo-slide-background rect');
    await expect(background).toHaveAttribute('fill', '#003247');
    await preview.close();
  } finally {
    await app.close();
  }
});
