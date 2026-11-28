import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * Saved themes and the font list (docs/briefs/B46-saved-themes-and-fonts.md), from feedback:
 * keep a theme's colours and fonts for any project, and choose fonts from a list.
 */

const ribbonTab = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();

test('a saved theme is kept for other projects and the next start, and can be deleted', async () => {
  const first = await launchApp();
  let userDataDir: string;
  try {
    const { app, page } = first;
    userDataDir = first.userDataDir;
    await answerDialogs(app, { message: [1, 1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await ribbonTab(page, 'Design');
    await page.getByRole('button', { name: 'Fonts', exact: true }).click();
    const dialog = page.getByTestId('theme-dialog');
    await dialog.getByLabel('Theme heading font', { exact: true }).fill('Georgia');
    await dialog.getByLabel('Theme body font', { exact: true }).fill('Verdana');
    // The fields suggest fonts: common ones at least.
    await expect(
      page.getByTestId('theme-font-choices').locator('option[value="Verdana"]'),
    ).toHaveCount(1);
    await expect(dialog.getByRole('button', { name: 'Save Theme', exact: true })).toBeDisabled();
    await dialog.getByLabel('Saved theme name', { exact: true }).fill('House');
    await dialog.getByRole('button', { name: 'Save Theme', exact: true }).click();
    await expect(dialog.getByTestId('saved-themes')).toContainText('House');
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

    // On the Design tab beside the ready-made ones; choosing it sets the fonts.
    const tile = page.getByRole('radio', { name: 'House theme (saved)', exact: true });
    await expect(tile).toHaveAttribute('aria-checked', 'false');
    await tile.click();
    await expect(tile).toHaveAttribute('aria-checked', 'true');
    await page.getByRole('button', { name: 'Fonts', exact: true }).click();
    await expect(dialog.getByLabel('Theme heading font', { exact: true })).toHaveValue('Georgia');
    await expect(dialog.getByLabel('Theme body font', { exact: true })).toHaveValue('Verdana');
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();

    // In another new project too.
    await page
      .getByTestId('title-bar')
      .getByRole('button', { name: 'Menu', exact: true })
      .waitFor();
    await app.evaluate(({ Menu }) => {
      const walk = (menu: Electron.Menu): Electron.MenuItem | undefined => {
        for (const item of menu.items) {
          if (item.accelerator === 'CmdOrCtrl+N') return item;
          const found = item.submenu && walk(item.submenu);
          if (found) return found;
        }
        return undefined;
      };
      walk(Menu.getApplicationMenu()!)!.click();
    });
    await expect(page.getByTestId('project-title')).toHaveValue('Untitled Project');
    await ribbonTab(page, 'Design');
    await expect(
      page.getByRole('radio', { name: 'House theme (saved)', exact: true }),
    ).toBeVisible();
  } finally {
    await first.app.close();
  }

  // After a restart, still there; then deleted.
  const second = await launchApp({ userDataDir: userDataDir! });
  try {
    const { app, page } = second;
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await ribbonTab(page, 'Design');
    await expect(
      page.getByRole('radio', { name: 'House theme (saved)', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Fonts', exact: true }).click();
    await page
      .getByTestId('theme-dialog')
      .getByRole('button', { name: 'Delete the saved theme House', exact: true })
      .click();
    await page
      .getByTestId('theme-dialog')
      .getByRole('button', { name: 'Cancel', exact: true })
      .click();
    await expect(page.getByRole('radio', { name: 'House theme (saved)', exact: true })).toHaveCount(
      0,
    );
  } finally {
    await second.app.close();
  }
});

test('the Font list groups the theme’s fonts, common ones, and the ones on this computer', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await ribbonTab(page, 'Insert');
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    await ribbonTab(page, 'Home');
    const font = page.getByTestId('ribbon').getByRole('combobox', { name: 'Font', exact: true });
    await expect(font.locator('optgroup[label="Theme"] option')).toHaveCount(2);
    await expect(
      font.locator('optgroup[label="On Windows and Mac"] option[value="Verdana"]'),
    ).toHaveCount(1);
    await font.focus();
    // A Mac always has fonts of its own beyond the common ones; elsewhere a computer may
    // refuse to list them, and the list still works.
    if (process.platform === 'darwin') {
      await expect
        .poll(() => font.locator('optgroup[label="On this computer only"] option').count())
        .toBeGreaterThan(0);
      await expect(font.locator('optgroup[label="On this computer only"]')).toHaveAttribute(
        'title',
        /Import the font to send it with the course/,
      );
    }
    await font.selectOption('Verdana');
    await expect(font).toHaveValue('Verdana');
  } finally {
    await app.close();
  }
});
