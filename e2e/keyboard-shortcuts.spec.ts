import { expect, test } from '@playwright/test';
import { canonicalKeys } from '../apps/desktop/src/shared/shortcuts';
import { answerDialogs, launchApp } from './launch';

/**
 * Help → Keyboard Shortcuts (docs/briefs/B34-keyboard-shortcuts.md): every shortcut, as this
 * computer writes them. The window must list every accelerator in the menu bar.
 */
test('the Keyboard Shortcuts window lists every shortcut in the menu bar, and closes', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();

    // Every accelerator in the menu bar, and whether this is a Mac.
    const { accelerators, mac } = await app.evaluate(({ Menu }) => {
      const found: string[] = [];
      const walk = (menu: Electron.Menu) => {
        for (const item of menu.items) {
          if (item.accelerator) found.push(item.accelerator);
          if (item.submenu) walk(item.submenu);
        }
      };
      walk(Menu.getApplicationMenu()!);
      return { accelerators: found, mac: process.platform === 'darwin' };
    });
    expect(accelerators.length).toBeGreaterThan(10);

    // It is in the Help menu, under Vedra Opus Help.
    const label = await app.evaluate(({ Menu }) => {
      const help = Menu.getApplicationMenu()!.items.find((item) =>
        item.submenu?.getMenuItemById('help.guide'),
      )!.submenu!;
      const item = help.items[1]!;
      item.click();
      return { id: item.id, label: item.label };
    });
    expect(label).toEqual({ id: 'help.keyboardShortcuts', label: 'Keyboard Shortcuts' });

    const dialog = page.getByTestId('shortcuts-dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeFocused();
    const listed = await dialog
      .locator('kbd')
      .evaluateAll((keys) => keys.map((key) => key.getAttribute('data-keys')));
    for (const accelerator of accelerators) {
      expect(listed, `the window lists ${accelerator}`).toContain(canonicalKeys(accelerator, mac));
    }

    // Written as this computer writes them.
    const save = dialog
      .getByTestId('shortcut')
      .filter({ hasText: /^Save$/ })
      .or(
        dialog
          .getByTestId('shortcut')
          .filter({ has: page.getByRole('rowheader', { name: 'Save', exact: true }) }),
      );
    await expect(save.first().locator('kbd')).toHaveText(mac ? '⌘S' : 'Ctrl+S');

    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    // And Close closes it.
    await app.evaluate(({ Menu }) => {
      Menu.getApplicationMenu()!.getMenuItemById('help.keyboardShortcuts')!.click();
    });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test('the stage’s right-click menu shows the group and order shortcuts too', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.getByTestId('stage-canvas').locator('[data-object-type="text"]').first();
    await box.click({ button: 'right' });
    const menu = page.getByTestId('stage-context-menu');
    const item = (name: string) => menu.getByRole('menuitem', { name, exact: true });
    await expect(item('Group')).toHaveAttribute('aria-keyshortcuts', /^(Meta|Control)\+G$/);
    await expect(item('Ungroup')).toHaveAttribute(
      'aria-keyshortcuts',
      /^(Meta|Control)\+Shift\+G$/,
    );
    await expect(item('Bring Forward')).toHaveAttribute('aria-keyshortcuts', /^(Meta|Control)\+]$/);
    await expect(item('Send to Back')).toHaveAttribute(
      'aria-keyshortcuts',
      /^(Meta|Control)\+Shift\+\[$/,
    );
  } finally {
    await app.close();
  }
});
