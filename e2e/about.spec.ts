import { expect, test } from '@playwright/test';
import { launchApp } from './launch';

/**
 * About Vedra Opus (docs/briefs/B45-brand-help-about.md): the logo then the name, the version
 * and computer, details to copy, the licence and privacy, and links. The browser is stubbed.
 */
test('About shows the logo, the version and computer, copies the details, and links on', async () => {
  const { app, page } = await launchApp();
  try {
    await expect(page.getByRole('button', { name: 'New Project', exact: true })).toBeVisible();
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
    const facts = await app.evaluate(({ app: electronApp }) => ({
      version: electronApp.getVersion(),
      mac: process.platform === 'darwin',
    }));

    // On a Mac it is the app menu's first item; elsewhere the Help menu's last.
    const where = await app.evaluate(({ Menu }) => {
      const menu = Menu.getApplicationMenu()!;
      const item = menu.getMenuItemById('app.about') ?? menu.getMenuItemById('help.about')!;
      item.click();
      return { id: item.id, label: item.label };
    });
    expect(where).toEqual({
      id: facts.mac ? 'app.about' : 'help.about',
      label: 'About Vedra Opus',
    });

    const about = page.getByTestId('about-dialog');
    await expect(about).toBeVisible();
    await expect(about.getByRole('heading', { name: 'Vedra Opus', exact: true })).toBeVisible();
    await expect(about.getByTestId('about-version')).toContainText(`Version ${facts.version}`);
    await expect(about.getByTestId('about-version')).toContainText(
      /macOS( [\d.]+)?|Windows 1[01]|Linux/,
    );
    await expect(about).toContainText('GNU General Public License, version 3 or later');
    await expect(about).toContainText('collects nothing');

    // Copy Details puts the version and computer on the clipboard (the app's own in tests).
    await about.getByRole('button', { name: 'Copy Details', exact: true }).click();
    await expect(about.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
    const copied = await app.evaluate(({ clipboard }) => clipboard.readText());
    expect(copied).toContain(`Vedra Opus ${facts.version}`);
    expect(copied).toMatch(/Electron [\d.]+, Chromium [\d.]+/);

    // The links go to the fixed pages.
    await about.getByRole('button', { name: 'Source Code', exact: true }).click();
    await about.getByRole('button', { name: 'Help', exact: true }).click();
    await expect
      .poll(opened)
      .toEqual([
        'https://github.com/lpgeach/vedra-opus-source',
        'https://github.com/lpgeach/vedra-opus-releases/blob/main/help/README.md',
      ]);

    // Third-Party Notices closes About and opens the notices.
    await about.getByRole('button', { name: 'Third-Party Notices', exact: true }).click();
    await expect(about).toHaveCount(0);
    await expect(page.getByTestId('notices-dialog')).toBeVisible();
    await page.keyboard.press('Escape');

    // Escape closes it.
    await app.evaluate(({ Menu }) => {
      const menu = Menu.getApplicationMenu()!;
      (menu.getMenuItemById('app.about') ?? menu.getMenuItemById('help.about'))!.click();
    });
    await expect(about).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(about).toHaveCount(0);
  } finally {
    await app.close();
  }
});
