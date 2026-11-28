import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * Help always in sight (docs/briefs/B32-help-button.md): a Help button in the title bar, just
 * before Feedback, on the Welcome screen and in the editor. It opens the published help in the
 * browser in one click (Luke, 2026-11-28; B45). The browser is stubbed here.
 */
test('the Help button sits before Feedback and opens the help in one click, by mouse and keyboard', async () => {
  const { app, page } = await launchApp();
  try {
    await app.evaluate(({ shell }) => {
      const opened: string[] = [];
      (globalThis as unknown as { voOpened: string[] }).voOpened = opened;
      shell.openExternal = (url: string) => {
        opened.push(url);
        return Promise.resolve();
      };
    });
    const opened = () =>
      app.evaluate(() => (globalThis as unknown as { voOpened: string[] }).voOpened);
    const HELP = 'https://github.com/lpgeach/vedra-opus-releases/blob/main/help/README.md';
    const bar = page.getByTestId('title-bar');
    const help = bar.getByRole('button', { name: 'Help', exact: true });

    const check = async (count: number) => {
      await expect(help).toBeVisible();
      await expect(help).not.toHaveAttribute('aria-haspopup');
      const box = (await help.boundingBox())!;
      const feedback = (await bar.getByTestId('feedback').boundingBox())!;
      const row = (await bar.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(feedback.x);
      expect(box.y).toBeGreaterThanOrEqual(row.y);
      expect(box.y + box.height).toBeLessThanOrEqual(row.y + row.height);
      await help.click();
      await expect.poll(opened).toEqual(Array(count).fill(HELP));
    };

    // On the Welcome screen, and in the editor with another ribbon tab showing.
    await check(1);
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Animations', exact: true }).click();
    await check(2);

    // From the keyboard.
    await help.focus();
    await page.keyboard.press('Enter');
    await expect.poll(opened).toEqual(Array(3).fill(HELP));
  } finally {
    await app.close();
  }
});
