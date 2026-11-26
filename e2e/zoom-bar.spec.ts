import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * The zoom bar (docs/briefs/B17-ribbon-and-panels.md, part 3): visible and usable at every zoom,
 * above the stage's objects and clear of its scrollbars.
 */

/** Whether the zoom bar lies within the viewport's visible area, and is what is under its middle. */
async function zoomBarClear(page: Page) {
  return page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>('[data-testid="zoom-control"]')!;
    const viewport = document.querySelector<HTMLElement>('[data-testid="stage-viewport"]')!;
    const b = bar.getBoundingClientRect();
    const v = viewport.getBoundingClientRect();
    // The viewport's visible area, without its scrollbars.
    const right = v.left + viewport.clientLeft + viewport.clientWidth;
    const bottom = v.top + viewport.clientTop + viewport.clientHeight;
    const under = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return {
      inside: b.right <= right + 0.5 && b.bottom <= bottom + 0.5,
      onTop: !!under && bar.contains(under),
    };
  });
}

test('the zoom bar stays visible and on top, zoomed right out and right in, in a window zoomed out (B17)', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    // The whole window zoomed out (Ctrl+minus): its scrollbars keep their size on screen, so
    // in the page's own units they grow wider than the bar's margin (Luke's screenshot).
    await app.evaluate(({ BrowserWindow }) =>
      BrowserWindow.getAllWindows()[0]!.webContents.setZoomFactor(0.6),
    );
    const level = page.getByTestId('zoom-level');
    for (const [button, end] of [
      ['Zoom out', '10%'],
      ['Zoom in', '800%'],
    ] as const) {
      // To the end of the zoom's range.
      for (let i = 0; i < 12 && (await level.textContent()) !== end; i++) {
        await page.getByRole('button', { name: button, exact: true }).click();
      }
      await expect(level).toHaveText(end);
      expect(await zoomBarClear(page)).toEqual({ inside: true, onTop: true });
      // Still usable there.
      await expect(page.getByRole('button', { name: 'Fit', exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Fit', exact: true }).click();
    await expect(level).not.toHaveText('800%');
  } finally {
    await app.close();
  }
});
