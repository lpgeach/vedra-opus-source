import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { answerDialogs, launchApp } from './launch';

/**
 * Empty panels say what to do (docs/briefs/B35-empty-panels.md): what belongs there, and a
 * button for the obvious next step.
 */
const fixtureAssets = join(import.meta.dirname, '../fixtures/projects/two-slides/assets');
const picture = join(
  fixtureAssets,
  readdirSync(fixtureAssets).find((f) => f.endsWith('.png'))!,
);

const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true });

test('each empty panel says what belongs there, and its button does the next step', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[picture]], message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();

    // Format, with nothing selected: how to select something.
    await tab(page, 'Format').click();
    await expect(page.getByTestId('right-upper')).toContainText(
      'click it on the slide, or its row in the timeline',
    );

    // Triggers: what they are for, and how to add one.
    await tab(page, 'Triggers').click();
    await expect(page.getByTestId('triggers')).toContainText('Choose New trigger to add one.');

    // Timeline: its button opens the Insert tab.
    const timeline = page.getByTestId('timeline');
    await expect(timeline).toContainText('No objects on this slide yet.');
    await timeline.getByRole('button', { name: 'Open the Insert Tab', exact: true }).click();
    await expect(
      page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }),
    ).toHaveAttribute('aria-selected', 'true');

    // States and Captions: what to select.
    await tab(page, 'States').click();
    await expect(page.getByTestId('empty-state').filter({ hasText: 'points at it' })).toBeVisible();
    await tab(page, 'Captions').click();
    await expect(page.getByTestId('captions-empty')).toContainText('its row in the timeline');

    // Media: its button brings files in.
    await tab(page, 'Media').click();
    const media = page.getByTestId('empty-state').filter({ hasText: 'Nothing imported yet.' });
    await expect(media).toBeVisible();
    await media.getByRole('button', { name: 'Import Media…', exact: true }).click();
    await expect(page.getByTestId('assets').locator('li')).toHaveCount(1);
    await expect(media).toHaveCount(0);

    // Slide Layers: only the base layer, until a layer is added.
    await tab(page, 'Slide Layers').click();
    const layers = page
      .getByTestId('empty-state')
      .filter({ hasText: 'Only the base layer so far.' });
    await expect(layers).toBeVisible();
    await page.getByRole('button', { name: 'New layer', exact: true }).click();
    await expect(layers).toHaveCount(0);
    await page
      .getByTestId('layer-row')
      .last()
      .locator('.layer-name')
      .click()
      .catch(() => undefined);

    // Question banks: what one is, until one is added.
    // The Slides panel's tab (the ribbon has a Slides tab too).
    await page.getByTestId('panel-left').getByRole('tab', { name: 'Slides', exact: true }).click();
    const banks = page.getByTestId('empty-state').filter({ hasText: 'No question banks yet.' });
    await expect(banks).toBeVisible();
    await page.getByRole('button', { name: 'New Question Bank', exact: true }).click();
    await expect(banks).toHaveCount(0);

    // Variables: what one is for.
    await tab(page, 'Triggers').click();
    await page.getByRole('button', { name: /^Variables \(/ }).click();
    await expect(
      page.getByTestId('empty-state').filter({ hasText: 'No variables yet.' }),
    ).toContainText('Choose Add variable');
    await page.keyboard.press('Escape');
  } finally {
    await app.close();
  }
});

test('with no slides, the stage and the bottom panel offer New Slide', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const slides = page.getByTestId('slide-list').locator('.slide-item');
    await slides.first().click({ button: 'right' });
    await page
      .getByTestId('slide-context-menu')
      .getByRole('menuitem', { name: 'Delete Slide', exact: true })
      .click();
    await expect(slides).toHaveCount(0);

    // The empty scene, the stage and the timeline each offer a new slide.
    const offers = page
      .getByTestId('empty-state')
      .filter({ has: page.getByRole('button', { name: 'New Slide', exact: true }) });
    await expect(offers).toHaveCount(3);
    await expect(
      page.getByTestId('empty-state').filter({ hasText: 'This project has no slides.' }),
    ).toBeVisible();
    await page
      .getByTestId('empty-state')
      .filter({ hasText: 'This project has no slides.' })
      .getByRole('button', { name: 'New Slide', exact: true })
      .click();
    await expect(slides).toHaveCount(1);
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
  } finally {
    await app.close();
  }
});
