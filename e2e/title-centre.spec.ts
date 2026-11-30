import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp, useWindowSize, windowsHidden } from './launch';

/**
 * The course's title at the window's centre (Luke, 2026-11-28), whatever the two sides of the
 * bar hold; on a narrow window, never over a button.
 */
test('the course title is at the window’s centre, and never over the bar’s buttons', async () => {
  // A window's size cannot be set without a screen (Linux, run headless here).
  test.skip(windowsHidden, 'needs a real window to resize');
  const { app, page } = await launchApp();
  await useWindowSize(page);
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const bar = page.getByTestId('title-bar');
    const title = bar.getByTestId('project-title');
    const box = async () => (await title.boundingBox())!;
    const edges = async () => {
      // The buttons on each side (their boxes fill their grid columns).
      const leftButtons = bar.locator(':scope > div').first().locator(':scope > *');
      const rightButtons = bar.locator(':scope > div').last().locator(':scope > *');
      const lefts = await leftButtons.evaluateAll((all) =>
        all.map((b) => b.getBoundingClientRect().right),
      );
      const rights = await rightButtons.evaluateAll((all) =>
        all.map((b) => b.getBoundingClientRect().left),
      );
      return { leftEnd: Math.max(...lefts), rightStart: Math.min(...rights) };
    };
    const resize = (width: number) =>
      app.evaluate(({ BrowserWindow }, w) => {
        BrowserWindow.getAllWindows()[0]!.setSize(w, 900);
      }, width);

    // Wide: centred on the window, to the pixel.
    await resize(1600);
    const middle = await page.evaluate(() => window.innerWidth / 2);
    await expect
      .poll(async () => Math.abs((await box()).x + (await box()).width / 2 - middle))
      .toBeLessThanOrEqual(1);
    expect((await box()).width).toBeGreaterThanOrEqual(160);

    // Narrow: never over either side's buttons.
    await resize(960);
    await page.waitForTimeout(300);
    const narrow = await box();
    const { leftEnd, rightStart } = await edges();
    expect(narrow.x).toBeGreaterThanOrEqual(leftEnd);
    expect(narrow.x + narrow.width).toBeLessThanOrEqual(rightStart);
  } finally {
    await app.close();
  }
});
