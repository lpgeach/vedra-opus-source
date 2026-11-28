import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * Help always in sight (docs/briefs/B32-help-button.md): a Help button in the title bar, just
 * before Feedback, on the Welcome screen and in the editor, opening the Help menu below itself.
 * The menu is the application menu's own, so each item is the menu bar's.
 */
test('the Help button sits before Feedback and opens the Help menu below itself, by mouse and keyboard', async () => {
  const { app, page } = await launchApp();
  try {
    await app.evaluate(({ Menu }) => {
      const shown: { first: string; x?: number; y?: number; window: boolean }[] = [];
      (globalThis as unknown as { voHelp: typeof shown }).voHelp = shown;
      const help = Menu.getApplicationMenu()!.items.find((item) =>
        item.submenu?.getMenuItemById('help.guide'),
      )!.submenu!;
      help.popup = (options) => {
        shown.push({
          first: help.items[0]!.id,
          x: options?.x,
          y: options?.y,
          window: Boolean(options?.window),
        });
      };
    });
    const shown = () => app.evaluate(() => (globalThis as unknown as { voHelp: unknown[] }).voHelp);
    const bar = page.getByTestId('title-bar');
    const help = bar.getByRole('button', { name: 'Help', exact: true });

    const check = async (count: number) => {
      await expect(help).toBeVisible();
      await expect(help).toHaveAttribute('aria-haspopup', 'menu');
      const box = (await help.boundingBox())!;
      const feedback = (await bar.getByTestId('feedback').boundingBox())!;
      const row = (await bar.boundingBox())!;
      expect(box.x + box.width).toBeLessThanOrEqual(feedback.x);
      expect(box.y).toBeGreaterThanOrEqual(row.y);
      expect(box.y + box.height).toBeLessThanOrEqual(row.y + row.height);
      await help.click();
      await expect.poll(shown).toHaveLength(count);
      expect((await shown())[count - 1]).toEqual({
        first: 'help.guide',
        x: Math.round(box.x),
        y: Math.round(box.y + box.height),
        window: true,
      });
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
    await expect.poll(shown).toHaveLength(3);
  } finally {
    await app.close();
  }
});
