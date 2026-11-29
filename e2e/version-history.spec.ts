import { existsSync, mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B42 (docs/briefs/B42-version-history.md): each save keeps a version in the app's own folder;
 * Version History lists them, and Open a Copy opens one as a new, unsaved project.
 */
test('saves keep versions, listed newest first, and an earlier one opens as an unsaved copy', async () => {
  const file = join(mkdtempSync(join(tmpdir(), 'vedraopus-versions-')), 'history.vedraopus');
  const { app, page, userDataDir } = await launchApp();
  try {
    await answerDialogs(app, { save: [file], message: [1, 1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const bar = page.getByTestId('title-bar');
    const title = bar.getByTestId('project-title');
    const save = () => bar.getByRole('button', { name: 'Save', exact: true }).click();

    // No versions before the first save.
    await page.getByTestId('file-button').click();
    await page.getByTestId('file-panel').getByRole('button', { name: 'Version History…' }).click();
    const dialog = page.getByRole('dialog', { name: 'Version History' });
    await expect(dialog).toContainText('No versions yet');
    await expect(dialog).toContainText('Kept on this computer each time you save: the last 20.');
    await dialog.getByRole('button', { name: 'Close' }).click();

    // Two saves, each with its own title.
    await title.fill('First draft');
    await save();
    await expect(bar.getByTestId('save-state')).toHaveText('Saved');
    await title.fill('Second draft');
    await save();
    await expect(bar.getByTestId('save-state')).toHaveText('Saved');

    // Kept in the app's own folder, not beside the file.
    const kept = join(userDataDir, 'versions');
    expect(existsSync(kept)).toBe(true);
    expect(readdirSync(join(kept, readdirSync(kept)[0]!))).toHaveLength(2);

    // Listed newest first; the older one opens as a copy with its own title, unsaved.
    await page.getByTestId('file-button').click();
    await page.getByTestId('file-panel').getByRole('button', { name: 'Version History…' }).click();
    const opens = dialog.getByRole('button', { name: /^Open a Copy/ });
    await expect(opens).toHaveCount(2);
    await opens.nth(1).click();
    await expect(dialog).toBeHidden();
    await expect(title).toHaveValue('First draft');
    await expect(bar.getByTestId('save-state')).toHaveText('Not saved yet');
  } finally {
    await app.close();
  }
});
