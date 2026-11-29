import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B24 (docs/briefs/B24-finding-things.md): Find a Command or Slide finds every ribbon command and
 * menu item by name, and slides by their words; each is chosen from the keyboard.
 */

const finder = (page: Page) => page.getByRole('dialog', { name: 'Find a command or slide' });
const box = (page: Page) => finder(page).getByRole('combobox');
const options = (page: Page) => finder(page).getByRole('option');

/** Every command the ribbon shows, tab by tab: its tab and its name. */
async function ribbonCommands(page: Page): Promise<{ tab: string; name: string }[]> {
  const ribbon = page.getByTestId('ribbon');
  const tabs = await ribbon
    .getByRole('tablist', { name: 'Ribbon' })
    .getByRole('tab')
    .allTextContents();
  const found: { tab: string; name: string }[] = [];
  for (const tab of tabs) {
    await ribbon.getByRole('tab', { name: tab, exact: true }).click();
    const names = await ribbon
      .locator('.ribbon-commands [role="group"]:not(.ribbon-group-folded) button')
      .evaluateAll((buttons) =>
        buttons.map((button) =>
          (button.getAttribute('aria-label') ?? button.textContent ?? '')
            .replace(/\s+/g, ' ')
            .trim(),
        ),
      );
    for (const name of names) if (name) found.push({ tab: tab.trim(), name });
  }
  return found;
}

test('every ribbon command and menu item can be found by its name', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const commands = await ribbonCommands(page);
    expect(commands.length).toBeGreaterThan(80);
    const menuItems = await app.evaluate(({ Menu }) => {
      const names: string[] = [];
      const walk = (items: Electron.MenuItem[]) => {
        for (const item of items) {
          if (item.type === 'separator' || !item.visible || !item.label) continue;
          if (item.submenu) walk(item.submenu.items);
          else names.push(item.label.replace(/&(?!&)/g, ''));
        }
      };
      walk(Menu.getApplicationMenu()!.items);
      return names;
    });
    expect(menuItems.length).toBeGreaterThan(30);

    await page.getByTestId('find-command').click();
    await expect(box(page)).toBeFocused();
    const missing: string[] = [];
    for (const { tab, name } of commands) {
      await box(page).fill(name);
      const found = options(page)
        .filter({ hasText: name })
        .filter({ hasText: `${tab} ›` });
      if ((await found.count()) === 0) missing.push(`${tab}: ${name}`);
    }
    for (const name of menuItems) {
      await box(page).fill(name);
      if ((await options(page).filter({ hasText: name }).count()) === 0)
        missing.push(`menu: ${name}`);
    }
    expect(missing, 'commands the finder cannot find').toEqual([]);
  } finally {
    await app.close();
  }
});

test('a slide, a ribbon command and a menu item, each chosen from the keyboard', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'Explore the Demo Course' }).click();
    const slides = page.getByTestId('slide-list').locator('.slide-item');
    await expect(slides.first()).toBeVisible();
    const target = slides.nth(5);
    const title = (await target.locator('.slide-name').textContent())!;

    // A slide, by its words: Down and Enter open it.
    await page.getByTestId('find-command').focus();
    await page.keyboard.press('Enter');
    await expect(box(page)).toBeFocused();
    await page.keyboard.type(title);
    await expect(options(page).first()).toContainText(title);
    await expect(options(page).first()).toContainText('Slide 6');
    await page.keyboard.press('Enter');
    await expect(finder(page)).toBeHidden();
    await expect(target).toHaveAttribute('aria-current', 'true');

    // A ribbon command: Text Box, from the Insert tab, adds a text box.
    const rows = page.getByTestId('timeline').getByTestId('timeline-row');
    const before = await rows.count();
    await page.getByTestId('find-command').click();
    await page.keyboard.type('Text Box');
    await expect(options(page).first()).toContainText('Insert › Text');
    await page.keyboard.press('Enter');
    await expect(rows).toHaveCount(before + 1);

    // A menu item: Help › Keyboard Shortcuts; Up and Down move through the matches.
    await page.getByTestId('find-command').click();
    await page.keyboard.type('keyboard shortcuts');
    await expect(options(page).first()).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await expect(options(page).first()).toContainText('Help');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Keyboard Shortcuts' })).toBeVisible();
    await page.keyboard.press('Escape');

    // Nothing matches; Escape closes and gives the focus back.
    const button = page.getByTestId('find-command');
    await button.click();
    await page.keyboard.type('nothing is called this');
    await expect(finder(page).getByRole('status')).toHaveText('Nothing matches.');
    await page.keyboard.press('Escape');
    await expect(finder(page)).toBeHidden();
    await expect(button).toBeFocused();
  } finally {
    await app.close();
  }
});
