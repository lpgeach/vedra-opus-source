import { expect, test } from '@playwright/test';
import { launchApp } from './launch';

/**
 * The brand (docs/briefs/B18-brand.md, and B45 for the logo left to right): the Vedra Opus logo
 * on the Welcome screen, and Outfit,
 * bundled with the app, as the typeface of the whole app.
 */
test('the Welcome screen shows the logo, and the whole app is set in Outfit (B18)', async () => {
  const { app, page } = await launchApp();
  try {
    // The logo then the name, left to right (B45): the heading reads "Vedra Opus".
    const heading = page.getByRole('heading', { name: 'Vedra Opus', exact: true });
    await expect(heading).toBeVisible();
    const mark = page.getByTestId('welcome-logo').getByTestId('brand-mark');
    // The mark's shape is the brand SVG, which the page can load.
    const shape = await mark.evaluate(async (element) => {
      // The whole address between the quotes: a small SVG is built into the page as a data: URL,
      // which can hold brackets.
      const url = /^url\("(.+)"\)$/.exec(getComputedStyle(element).maskImage)?.[1] ?? '';
      // A data: URL is read as it is (the app's content policy rightly lets the page fetch none).
      const text = url.startsWith('data:')
        ? decodeURIComponent(url.slice(url.indexOf(',') + 1))
        : await (await fetch(url)).text();
      return { svg: text.includes('<svg'), title: /<title>([^<]*)<\/title>/.exec(text)?.[1] };
    });
    expect(shape).toEqual({ svg: true, title: 'Vedra Opus' });
    const markBox = (await mark.boundingBox())!;
    const nameBox = (await page.getByTestId('welcome-logo').locator('.brand-name').boundingBox())!;
    expect(markBox.width).toBeGreaterThan(50);
    // Left to right, on one line: the name starts after the mark, and their middles line up.
    expect(nameBox.x).toBeGreaterThan(markBox.x + markBox.width);
    expect(
      Math.abs(nameBox.y + nameBox.height / 2 - (markBox.y + markBox.height / 2)),
    ).toBeLessThan(8);

    // Outfit is the app's typeface, from the app's own files, and is what the text is drawn in.
    const font = await page.evaluate(async () => {
      await document.fonts.ready;
      const button = document.querySelector('.welcome button')!;
      await document.fonts.load(`14px "Outfit Variable"`, 'Vedra Opus');
      return {
        body: getComputedStyle(document.body).fontFamily.split(',')[0]!.trim(),
        button: getComputedStyle(button).fontFamily.split(',')[0]!.trim(),
        loaded: [...document.fonts].some(
          (face) => face.family.includes('Outfit') && face.status === 'loaded',
        ),
      };
    });
    expect(font).toEqual({ body: '"Outfit Variable"', button: '"Outfit Variable"', loaded: true });

    // And in the editor too.
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('editor')).toBeVisible();
    const ribbonFont = await page
      .getByTestId('ribbon')
      .evaluate((element) => getComputedStyle(element).fontFamily.split(',')[0]!.trim());
    expect(ribbonFont).toBe('"Outfit Variable"');

    // The app's mark at the far left of the title bar, before the menu (B45).
    const bar = page.getByTestId('title-bar');
    const titleMark = bar.getByRole('img', { name: 'Vedra Opus', exact: true });
    await expect(titleMark).toBeVisible();
    const menuBox = (await bar.getByRole('button', { name: 'Menu', exact: true }).boundingBox())!;
    expect(
      (await titleMark.boundingBox())!.x + (await titleMark.boundingBox())!.width,
    ).toBeLessThanOrEqual(menuBox.x);
  } finally {
    await app.close();
  }
});
