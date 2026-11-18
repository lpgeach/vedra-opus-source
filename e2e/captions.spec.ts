import { chromium, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { wav } from '../fixtures/make-media';
import { answerDialogs, launchApp } from './launch';

const ribbon = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
const bottomTab = (page: Page, name: string) =>
  page.getByTestId('panel-bottom').getByRole('tab', { name, exact: true }).click();
const rows = (page: Page) => page.getByTestId('caption-row');
const text = (page: Page, n: number) => page.getByLabel(`Caption ${n} text`, { exact: true });

const VTT = `WEBVTT

00:00.000 --> 00:01.000
Hello there

00:01.000 --> 00:02.000
Second line

00:02.000 --> 00:03.000
Third line
`;

test('captions: imported, edited against the waveform, exported, kept, and shown by CC', async () => {
  test.setTimeout(120_000);
  const work = mkdtempSync(join(tmpdir(), 'eloquent-e2e-captions-'));
  const sound = join(work, 'talk.wav');
  writeFileSync(sound, wav(4));
  const vtt = join(work, 'talk.vtt');
  writeFileSync(vtt, VTT);
  const srt = join(work, 'out.srt');
  const file = join(work, 'captions.eloquent');
  const out = join(work, 'out');
  mkdirSync(out);

  const first = await launchApp();
  try {
    const { app, page } = first;
    await answerDialogs(app, { open: [[sound], [vtt]], save: [srt, file], message: [1, 1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();

    // Nothing to caption yet.
    await bottomTab(page, 'Captions');
    await expect(page.getByTestId('captions-empty')).toBeVisible();

    await ribbon(page, 'Insert');
    await page.getByRole('button', { name: 'Audio…', exact: true }).click();
    await expect(page.getByTestId('captions-panel')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Export captions…' })).toBeDisabled();

    await page.getByRole('button', { name: 'Import captions…' }).click();
    await expect(page.getByTestId('captions-notice')).toContainText('3 captions from talk.vtt');
    await expect(rows(page)).toHaveCount(3);
    await expect(page.getByTestId('captions-block')).toHaveCount(3);
    await expect(text(page, 2)).toHaveValue('Second line');

    // Edit a cue's words and its end.
    await text(page, 2).fill('Second, edited');
    await text(page, 2).press('Enter');
    await page.getByLabel('Caption 3 end', { exact: true }).fill('2.8');
    await page.getByLabel('Caption 3 end', { exact: true }).press('Enter');
    await text(page, 1).focus();
    await expect(page.getByLabel('Caption 3 end', { exact: true })).toHaveValue('2.8');

    // Click the waveform near 3.5 s, then add a caption there.
    const wave = page.getByTestId('captions-wave');
    const box = (await wave.boundingBox())!;
    const length = Number(await wave.getAttribute('aria-valuemax'));
    await wave.click({ position: { x: (box.width * 3.5) / length, y: box.height / 2 } });
    const at = Number(await wave.getAttribute('aria-valuenow'));
    expect(at).toBeGreaterThan(3.4);
    expect(at).toBeLessThan(3.6);
    await page.getByRole('button', { name: 'Add caption' }).click();
    await expect(rows(page)).toHaveCount(4);
    // The new caption's words box has the focus.
    await expect(text(page, 4)).toBeFocused();
    await page.keyboard.type('Fourth');
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Caption 4 start', { exact: true })).toHaveValue(String(at));

    await page.getByRole('button', { name: 'Delete caption 1' }).click();
    await expect(rows(page)).toHaveCount(3);
    await expect(text(page, 1)).toHaveValue('Second, edited');
    // Undo and redo, as for any other change.
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(rows(page)).toHaveCount(4);
    await expect(text(page, 1)).toHaveValue('Hello there');
    await page.getByRole('button', { name: 'Redo' }).click();
    await expect(rows(page)).toHaveCount(3);
    // A row keeps its place while its time is typed, and moves into order afterwards.
    const start2 = page.getByLabel('Caption 2 start', { exact: true });
    await start2.fill('0.5');
    await expect(start2).toBeFocused();
    await expect(text(page, 2)).toHaveValue('Third line');
    await page.getByTestId('captions-cursor').click();
    await expect(text(page, 1)).toHaveValue('Third line');
    await expect(page.getByLabel('Caption 1 start', { exact: true })).toHaveValue('0.5');
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(text(page, 1)).toHaveValue('Second, edited');

    // Export as SubRip, named by the file chosen.
    await page.getByRole('button', { name: 'Export captions…' }).click();
    await expect(page.getByTestId('captions-notice')).toContainText('Saved 3 captions');
    const written = readFileSync(srt, 'utf8');
    expect(written).toMatch(
      /^1\r?\n00:00:01,000 --> 00:00:02,000\r?\nSecond, edited\r?\n\r?\n2\r?\n00:00:02,000 --> 00:00:02,800\r?\nThird line\r?\n\r?\n3\r?\n00:00:03,[45]\d0 --> 00:00:0\d,\d{3}\r?\nFourth\r?\n/,
    );

    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByTestId('project-status')).toContainText('Saved');
  } finally {
    await first.app.close();
  }

  // Reopened: the captions are kept. Published: CC shows them as the sound plays.
  const second = await launchApp({ args: [file] });
  try {
    const { app, page } = second;
    await answerDialogs(app, { open: [[out]], message: [1, 1] });
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    await bottomTab(page, 'Timeline');
    await page
      .getByTestId('timeline-row')
      .filter({ hasText: 'talk' })
      .locator('.timeline-name')
      .click();
    await bottomTab(page, 'Captions');
    await expect(rows(page)).toHaveCount(3);
    await expect(text(page, 1)).toHaveValue('Second, edited');
    await expect(text(page, 3)).toHaveValue('Fourth');

    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = page.getByTestId('publish-dialog');
    await dialog.getByRole('button', { name: 'Choose folder…' }).click();
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByTestId('publish-result')).toBeVisible();
  } finally {
    await second.app.close();
  }

  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(join(out, 'untitled-project', 'index.html')).href);
    await expect(page.locator('.elo-player-position')).toHaveText('Slide 1 of 1');
    const cc = page.getByRole('button', { name: 'Captions' });
    await cc.click();
    await expect(cc).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('player-captions')).toHaveText('Second, edited', {
      timeout: 5000,
    });
    await expect(page.getByTestId('player-captions')).toHaveText('Third line', { timeout: 5000 });
  } finally {
    await browser.close();
  }
});
