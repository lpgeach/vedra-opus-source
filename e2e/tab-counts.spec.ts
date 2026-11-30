import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { answerDialogs, launchApp } from './launch';

/**
 * Counts on panel tabs (docs/briefs/B36-tab-counts.md): how many slides, media, triggers on the
 * slide, layers and problems, beside each tab's name; said in words to screen readers; right
 * as things are added, removed and undone.
 */
const fixtureAssets = join(import.meta.dirname, '../fixtures/projects/two-slides/assets');
const picture = join(
  fixtureAssets,
  readdirSync(fixtureAssets).find((f) => f.endsWith('.png'))!,
);

const tab = (page: Page, panel: string, name: string) =>
  page.getByTestId(panel).getByRole('tab', { name, exact: true });
const undo = (page: Page) =>
  page.getByTestId('title-bar').getByRole('button', { name: 'Undo', exact: true }).click();

test('each tab counts what is on it, in words for screen readers, through adding and undo', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[picture]], message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();

    const slides = tab(page, 'panel-left', 'Slides');
    const media = tab(page, 'panel-left', 'Media');
    const triggers = tab(page, 'right-upper', 'Triggers');
    const check = tab(page, 'right-upper', 'Accessibility');
    const layers = tab(page, 'right-lower', 'Slide Layers');

    // A new project: one slide, nothing else. The names stay the tabs' own.
    await expect(slides.getByTestId('tab-count')).toHaveText('1');
    await expect(slides).toHaveAccessibleDescription('1 slide');
    await expect(media.getByTestId('tab-count')).toHaveCount(0);
    await expect(media).toHaveAccessibleDescription('No media files');
    await expect(triggers).toHaveAccessibleDescription('No triggers on this slide');
    await expect(check).toHaveAccessibleDescription('No accessibility problems');
    await expect(layers).toHaveAccessibleDescription('No layers besides the base layer');

    // A slide added, then undone.
    await page
      .getByTestId('ribbon')
      .getByRole('button', { name: 'New Slide', exact: true })
      .click();
    await expect(slides.getByTestId('tab-count')).toHaveText('2');
    await expect(slides).toHaveAccessibleDescription('2 slides');
    await undo(page);
    await expect(slides.getByTestId('tab-count')).toHaveText('1');

    // A picture with no alt text: a media file, and a problem.
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Image…', exact: true }).click();
    await expect(media.getByTestId('tab-count')).toHaveText('1');
    await expect(check.getByTestId('tab-count')).toHaveText('1');
    await expect(check).toHaveAccessibleDescription('1 accessibility problem');

    // A layer, then undone.
    await page.getByRole('button', { name: 'New layer', exact: true }).click();
    await expect(layers.getByTestId('tab-count')).toHaveText('1');
    await expect(layers).toHaveAccessibleDescription('1 layer besides the base layer');
    await undo(page);
    await expect(layers.getByTestId('tab-count')).toHaveCount(0);

    // A trigger on the picture, from the right-click menu's New Trigger….
    await page
      .getByTestId('stage-canvas')
      .locator('[data-object-type="image"]')
      .click({ button: 'right' });
    await page
      .getByTestId('stage-context-menu')
      .getByRole('menuitem', { name: 'New Trigger…', exact: true })
      .click();
    const wizard = page.getByTestId('trigger-wizard');
    await wizard.getByLabel('Action', { exact: true }).selectOption('jumpToSlide');
    await wizard.getByRole('button', { name: 'Add trigger' }).click();
    await expect(triggers.getByTestId('tab-count')).toHaveText('1');
    await expect(triggers).toHaveAccessibleDescription('1 trigger on this slide');
    await undo(page);
    await expect(triggers.getByTestId('tab-count')).toHaveCount(0);
  } finally {
    await app.close();
  }
});
