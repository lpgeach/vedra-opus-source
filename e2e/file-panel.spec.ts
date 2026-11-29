import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B20 (docs/briefs/B20-file-panel.md): File before the ribbon's tabs opens a panel of the File
 * menu's commands, each working from the keyboard; Settings… keeps each app setting.
 */

/** Open dialogs answered from a queue (cancelled when it is empty), and what each asked for. */
async function recordOpenDialogs(app: ElectronApplication, answers: string[][]): Promise<void> {
  await app.evaluate(({ dialog }, queue) => {
    const state = globalThis as { asked?: string[] };
    state.asked = [];
    dialog.showOpenDialog = (...args: unknown[]) => {
      const options = args.at(-1) as { filters?: { extensions: string[] }[] };
      state.asked!.push((options.filters ?? []).flatMap((each) => each.extensions).join(','));
      const paths = queue.shift();
      return Promise.resolve(
        paths ? { canceled: false, filePaths: paths } : { canceled: true, filePaths: [] },
      );
    };
  }, answers);
}

const askedFor = (app: ElectronApplication) =>
  app.evaluate(() => (globalThis as { asked?: string[] }).asked ?? []);

const fileButton = (page: Page) => page.getByRole('button', { name: 'File', exact: true });
const panel = (page: Page) => page.getByRole('dialog', { name: 'File', exact: true });

/** Open the panel from the keyboard and press Enter on one of its commands. */
async function chooseByKeyboard(page: Page, name: string | RegExp): Promise<void> {
  await fileButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(panel(page)).toBeVisible();
  const item = panel(page).getByRole('button', { name, exact: typeof name === 'string' });
  await item.focus();
  await page.keyboard.press('Enter');
  await expect(panel(page)).toBeHidden();
}

test('every File command is in the panel, and each works from the keyboard', async () => {
  test.setTimeout(90_000);
  const { app, page } = await launchApp();
  const saved = join(mkdtempSync(join(tmpdir(), 'vedraopus-file-')), 'panel-course.vedraopus');
  try {
    await answerDialogs(app, { save: [saved], message: [] });
    await recordOpenDialogs(app, []);
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const title = page.getByTestId('project-title');
    const status = page.getByTestId('project-status');

    // Every command of the File menu is in the panel (Preview is in the title bar).
    const menuLabels = await app.evaluate(({ Menu }) => {
      const file = Menu.getApplicationMenu()!.items.find((item) =>
        item.submenu?.items.some((each) => each.id === 'file.publish'),
      )!;
      return file
        .submenu!.items.filter((item) => item.type === 'normal' && !item.role)
        .map((item) => item.label);
    });
    await fileButton(page).click();
    const names = await panel(page)
      .getByRole('button')
      .evaluateAll((all) =>
        all.map((each) => each.querySelector('.file-item-name')?.textContent ?? ''),
      );
    for (const label of menuLabels.filter((each) => each !== 'Preview Project')) {
      expect(names).toContain(label);
    }
    // Each with a line saying what it does, read as its description, not its name.
    await expect(
      panel(page).getByRole('button', { name: 'New Project', exact: true }),
    ).toHaveAccessibleDescription('Start an empty course.');

    // The keyboard: the first command has the focus; arrows move in and across columns;
    // Escape closes and gives File the focus again.
    await page.keyboard.press('Escape');
    await expect(fileButton(page)).toBeFocused();
    await page.keyboard.press('Enter');
    const item = (name: string) => panel(page).getByRole('button', { name, exact: true });
    await expect(item('New Project')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(item('Open…')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(item('Import Articulate Storyline Course…')).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(item('Export Handout…')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await expect(item('Publish…')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(item('Settings…')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel(page)).toBeHidden();
    await expect(fileButton(page)).toBeFocused();

    // Save As, then Save.
    await chooseByKeyboard(page, 'Save As…');
    await expect(status).toContainText('Saved');
    await title.fill('Panel Course');
    await title.press('Tab');
    await expect(status).toContainText('Unsaved changes');
    await chooseByKeyboard(page, 'Save');
    await expect(status).toContainText('Saved');

    // Each dialog opens; Escape closes it.
    for (const [command, dialog] of [
      ['New from Template…', 'template-chooser'],
      ['Save as Template…', 'save-template'],
      ['Publish…', 'publish-dialog'],
      ['Export Handout…', 'handout-dialog'],
      ['Export Video…', 'video-dialog'],
      ['Translation…', 'translation-dialog'],
      ['Settings…', 'settings-dialog'],
    ] as const) {
      await chooseByKeyboard(page, command);
      await expect(page.getByTestId(dialog)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByTestId(dialog)).toBeHidden();
    }

    // The imports ask for their own kinds of file (cancelled here).
    await chooseByKeyboard(page, 'Import PowerPoint…');
    await expect.poll(async () => (await askedFor(app)).at(-1)).toContain('pptx');
    await chooseByKeyboard(page, 'Import Articulate Storyline Course…');
    await expect.poll(async () => (await askedFor(app)).at(-1)).toContain('story');
    await recordOpenDialogs(app, [[saved]]);
    await chooseByKeyboard(page, 'Import Slides…');
    await expect(page.getByTestId('import-slides')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('import-slides')).toBeHidden();

    // New Project, then Open… the saved one, then New again and the saved one from Recent.
    await chooseByKeyboard(page, 'New Project');
    await expect(title).not.toHaveValue('Panel Course');
    await recordOpenDialogs(app, [[saved]]);
    await chooseByKeyboard(page, 'Open…');
    await expect(title).toHaveValue('Panel Course');
    await chooseByKeyboard(page, 'New Project');
    await expect(title).not.toHaveValue('Panel Course');
    await fileButton(page).click();
    const recent = panel(page).getByRole('button', { name: 'panel-course' });
    await expect(recent).toHaveAccessibleDescription(/vedraopus-file-/);
    await recent.focus();
    await page.keyboard.press('Enter');
    await expect(title).toHaveValue('Panel Course');
  } finally {
    await app.close();
  }
});

test('Settings… keeps each app setting, and a Help menu change is not undone by the editor', async () => {
  const first = await launchApp();
  try {
    await answerDialogs(first.app, { message: [0] });
    // Show Crash Reports opens a folder: record it instead.
    await first.app.evaluate(({ shell }) => {
      const state = globalThis as { shown?: string[] };
      state.shown = [];
      shell.openPath = (path: string) => {
        state.shown!.push(path);
        return Promise.resolve('');
      };
    });
    const { page } = first;
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await chooseByKeyboard(page, 'Settings…');
    const settings = page.getByRole('dialog', { name: 'Settings' });
    await settings.getByRole('radio', { name: 'Dark' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await settings.getByRole('checkbox', { name: 'Check for updates automatically' }).check();
    await settings.getByRole('radio', { name: /^Beta/ }).check();
    await settings.getByRole('checkbox', { name: 'Keep crash reports on this computer' }).check();

    // The Help menu shows each change.
    const checked = (id: string) =>
      first.app.evaluate(
        ({ Menu }, each) => Menu.getApplicationMenu()!.getMenuItemById(each)!.checked,
        id,
      );
    await expect.poll(() => checked('help.updatesAutomatic')).toBe(true);
    await expect.poll(() => checked('help.channel.beta')).toBe(true);
    await expect.poll(() => checked('help.keepCrashReports')).toBe(true);

    // Check Now, in a development build, says updates are for installed copies.
    await settings.getByRole('button', { name: 'Check Now' }).click();
    await settings.getByRole('button', { name: 'Show Crash Reports' }).click();
    await expect
      .poll(() => first.app.evaluate(() => (globalThis as { shown?: string[] }).shown ?? []))
      .toHaveLength(1);
    await settings.getByRole('button', { name: 'Close' }).click();
    await expect(settings).toBeHidden();

    // Automatic checks turned off in the Help menu, then the editor saves its own settings
    // (the ribbon folded and unfolded): the menu's change must stay.
    await first.app.evaluate(({ Menu }) => {
      Menu.getApplicationMenu()!.getMenuItemById('help.updatesAutomatic')!.click();
    });
    await expect.poll(() => checked('help.updatesAutomatic')).toBe(false);
    await page.getByTestId('ribbon-collapse').click();
    await page.getByTestId('ribbon-collapse').click();
    await expect(page.getByTestId('file-button')).toBeVisible();
  } finally {
    await first.app.close();
  }

  // After a restart, each setting is as left.
  const second = await launchApp({ userDataDir: first.userDataDir });
  try {
    const { page } = second;
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await chooseByKeyboard(page, 'Settings…');
    const settings = page.getByRole('dialog', { name: 'Settings' });
    await expect(settings.getByRole('radio', { name: 'Dark' })).toBeChecked();
    await expect(
      settings.getByRole('checkbox', { name: 'Check for updates automatically' }),
    ).not.toBeChecked();
    await expect(settings.getByRole('radio', { name: /^Beta/ })).toBeChecked();
    await expect(
      settings.getByRole('checkbox', { name: 'Keep crash reports on this computer' }),
    ).toBeChecked();
  } finally {
    await second.app.close();
  }
});
