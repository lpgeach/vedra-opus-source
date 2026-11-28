import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeWebm, wav } from '../fixtures/make-media';
import { answerDialogs, launchApp } from './launch';

/**
 * Right-click menus, part B (docs/briefs/B33-context-menus.md): a slide's in the Slides panel,
 * a row's on the timeline, and replacing a sound or a video.
 */

const slides = (page: Page) => page.getByTestId('slide-list').locator('.slide-item');
const names = (page: Page) =>
  page.getByTestId('slide-list').locator('.slide-name').allTextContents();
const slideMenu = (page: Page) => page.getByTestId('slide-context-menu');
const rowMenu = (page: Page) => page.getByTestId('timeline-context-menu');
const choose = (menu: ReturnType<typeof slideMenu>, name: string) =>
  menu.getByRole('menuitem', { name, exact: true }).click();
const row = (page: Page, name: string) =>
  page.getByTestId('timeline-row').filter({ has: page.getByText(name, { exact: true }) });

async function newProject(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'New Project', exact: true }).click();
  await expect(page.getByTestId('stage-canvas')).toBeVisible();
}

async function renameSlide(page: Page, index: number, title: string): Promise<void> {
  await slides(page).nth(index).click({ button: 'right' });
  await choose(slideMenu(page), 'Rename Slide…');
  const field = page.getByLabel('Slide name', { exact: true });
  await expect(field).toBeFocused();
  await field.fill(title);
  await field.press('Enter');
}

test('a slide’s menu in the Slides panel: new, duplicate, rename, move, preview and delete', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await newProject(page);
    await renameSlide(page, 0, 'One');
    expect(await names(page)).toEqual(['One']);

    // New Slide goes just after the slide right-clicked; Duplicate Slide too.
    await slides(page).first().click({ button: 'right' });
    await choose(slideMenu(page), 'New Slide');
    await expect(slides(page)).toHaveCount(2);
    await renameSlide(page, 1, 'Two');
    await slides(page).first().click({ button: 'right' });
    await choose(slideMenu(page), 'Duplicate Slide');
    expect(await names(page)).toEqual(['One', 'One copy', 'Two']);
    await renameSlide(page, 1, 'Copy');
    expect(await names(page)).toEqual(['One', 'Copy', 'Two']);

    // Move Up is dimmed on the first slide, Move Down on the last.
    await slides(page).first().click({ button: 'right' });
    await expect(slideMenu(page).getByRole('menuitem', { name: 'Move Up' })).toBeDisabled();
    await choose(slideMenu(page), 'Move Down');
    expect(await names(page)).toEqual(['Copy', 'One', 'Two']);
    await slides(page).nth(2).click({ button: 'right' });
    await expect(slideMenu(page).getByRole('menuitem', { name: 'Move Down' })).toBeDisabled();
    await choose(slideMenu(page), 'Move Up');
    expect(await names(page)).toEqual(['Copy', 'Two', 'One']);

    // Escape while renaming keeps the name.
    await slides(page).first().click({ button: 'right' });
    await choose(slideMenu(page), 'Rename Slide…');
    await page.getByLabel('Slide name', { exact: true }).fill('Not kept');
    await page.getByLabel('Slide name', { exact: true }).press('Escape');
    expect(await names(page)).toEqual(['Copy', 'Two', 'One']);

    // Preview This Slide opens the Preview window.
    const preview = app.waitForEvent('window');
    await slides(page).nth(1).click({ button: 'right' });
    await choose(slideMenu(page), 'Preview This Slide');
    const previewPage = await preview;
    await previewPage.close();

    // Delete Slide, undone in one step.
    await slides(page).first().click({ button: 'right' });
    await choose(slideMenu(page), 'Delete Slide');
    expect(await names(page)).toEqual(['Two', 'One']);
    await page.getByTestId('title-bar').getByRole('button', { name: 'Undo', exact: true }).click();
    expect(await names(page)).toEqual(['Copy', 'Two', 'One']);

    // From the keyboard: Shift+F10 on a slide.
    await slides(page).nth(1).focus();
    await page.keyboard.press('Shift+F10');
    await expect(slideMenu(page).getByRole('menuitem', { name: 'New Slide' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(slideMenu(page)).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test('a row’s menu on the timeline: lock, hide, rename, order and delete', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await newProject(page);
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    await page.getByRole('button', { name: 'Button', exact: true }).click();
    const rows = page.getByTestId('timeline-row');
    const order = () => rows.locator('.timeline-name').allTextContents();
    const before = await order();
    expect(before).toHaveLength(2);
    const [top, below] = before as [string, string];

    const label = (name: string) => row(page, name).locator('.timeline-label');
    await label(below).click({ button: 'right' });
    await expect(rowMenu(page).getByRole('menuitem', { name: 'Send Backward' })).toBeDisabled();
    await choose(rowMenu(page), 'Bring Forward');
    expect(await order()).toEqual([below, top]);

    await label(below).click({ button: 'right' });
    await choose(rowMenu(page), 'Lock');
    await expect(row(page, below).getByRole('button', { name: `Unlock ${below}` })).toBeVisible();
    await label(below).click({ button: 'right' });
    await expect(rowMenu(page).getByRole('menuitem', { name: 'Delete' })).toBeDisabled();
    await choose(rowMenu(page), 'Unlock');
    await expect(row(page, below).getByRole('button', { name: `Lock ${below}` })).toBeVisible();

    await label(below).click({ button: 'right' });
    await choose(rowMenu(page), 'Hide in Editor');
    await expect(row(page, below).getByRole('button', { name: `Show ${below}` })).toBeVisible();

    await label(below).click({ button: 'right' });
    await choose(rowMenu(page), 'Rename…');
    const name = page.getByLabel('Object name', { exact: true });
    await name.fill('Renamed');
    await name.press('Enter');
    expect(await order()).toEqual(['Renamed', top]);

    await label('Renamed').click({ button: 'right' });
    await choose(rowMenu(page), 'Delete');
    expect(await order()).toEqual([top]);

    // From the keyboard, from a row's button.
    await row(page, top)
      .getByRole('button', { name: `Lock ${top}` })
      .focus();
    await page.keyboard.press('Shift+F10');
    await expect(rowMenu(page).getByRole('menuitem', { name: 'Rename…' })).toBeFocused();
  } finally {
    await app.close();
  }
});

test('Replace Sound and Replace Video: the new file, its length on the timeline, one undo step', async () => {
  test.setTimeout(150_000);
  const work = mkdtempSync(join(tmpdir(), 'vedraopus-e2e-replace-'));
  const short = join(work, 'short.wav');
  const long = join(work, 'long.wav');
  const film = join(work, 'film.webm');
  const longer = join(work, 'longer.webm');
  writeFileSync(short, wav(2));
  writeFileSync(long, wav(5));
  writeFileSync(film, await makeWebm(4));
  writeFileSync(longer, await makeWebm(6));
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[short], [long], [film], [longer]], message: [1] });
    await newProject(page);
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Audio…', exact: true }).click();
    const sound = row(page, 'short').getByTestId('timeline-bar');
    await expect(sound).toHaveAttribute('data-duration', '2');

    await row(page, 'short').locator('.timeline-label').click({ button: 'right' });
    await choose(rowMenu(page), 'Replace Sound…');
    // The object keeps its name; its bar takes the new file's length.
    await expect(sound).toHaveAttribute('data-duration', '5');
    await page.getByTestId('title-bar').getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(sound).toHaveAttribute('data-duration', '2');

    await page.getByRole('button', { name: 'Video…', exact: true }).click();
    const video = row(page, 'film').getByTestId('timeline-bar');
    await expect(video).toBeVisible();
    const first = Number(await video.getAttribute('data-duration'));
    expect(first).toBeLessThan(4.6);
    const onStage = page.locator('[data-testid="stage-canvas"] [data-object-type="video"]');
    await onStage.click({ button: 'right' });
    await page
      .getByTestId('stage-context-menu')
      .getByRole('menuitem', { name: 'Replace Video…', exact: true })
      .click();
    await expect
      .poll(async () => Number(await video.getAttribute('data-duration')))
      .toBeGreaterThan(5.5);
    // The slide's timeline grew to hold it.
    expect(
      Number(await page.getByLabel('Timeline length in seconds').inputValue()),
    ).toBeGreaterThanOrEqual(Number(await video.getAttribute('data-duration')));
  } finally {
    await app.close();
  }
});
