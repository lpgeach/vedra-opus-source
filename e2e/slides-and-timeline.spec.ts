import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/** A mono 16-bit WAV of a quiet tone, as `audio.spec.ts` makes. */
function wav(seconds: number, rate = 8000): Buffer {
  const samples = Math.round(seconds * rate);
  const data = Buffer.alloc(samples * 2);
  for (let i = 0; i < samples; i++) {
    data.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 6000), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'latin1');
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8, 'latin1');
  header.write('fmt ', 12, 'latin1');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'latin1');
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/**
 * B22 (docs/briefs/B22-slides-panel-and-timeline.md): Find a slide, folding scenes with counts and
 * badges in the Slides panel; the timeline's narration row, type tags, time and length, and the
 * bottom panel's tabs down its edge.
 */

const list = (page: Page) => page.getByTestId('slide-list');
const slides = (page: Page) => list(page).locator('.slide-item');

test('the Slides panel finds slides, folds scenes with their counts, and shows each slide’s badges (demo course)', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'Explore the Demo Course' }).click();
    await expect(slides(page).first()).toBeVisible();
    const all = await slides(page).count();
    expect(all).toBeGreaterThan(10);

    // Each scene's heading folds it, and says how many slides it has.
    const firstScene = list(page).getByTestId('slide-list-scene').first();
    const fold = firstScene.getByRole('button', { expanded: true });
    const label = (await fold.getAttribute('aria-label'))!;
    const count = Number(/, (\d+) slides?$/.exec(label)![1]);
    await expect(firstScene.locator('.slide-item')).toHaveCount(count);
    await expect(firstScene.locator('.scene-count')).toHaveText(String(count));
    await fold.click();
    await expect(firstScene.getByRole('button', { name: label })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await expect(firstScene.locator('.slide-item')).toHaveCount(0);
    await expect(slides(page)).toHaveCount(all - count);

    // A slide of the folded scene chosen elsewhere (the Overview) unfolds it.
    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await page
      .getByTestId('overview')
      .locator('.overview-card')
      .nth(count - 1)
      .dblclick();
    await expect(firstScene.locator('.slide-item')).toHaveCount(count);

    // Badges: the first slide's triggers and length, as its description.
    const first = slides(page).first();
    const triggers = await first.locator('.slide-badge').count();
    await expect(first).toHaveAccessibleDescription(
      triggers === 2 ? /^\d+ triggers?, [\d.]+ seconds?$/ : /^[\d.]+ seconds?$/,
    );

    // Find a slide, by name or number; Escape clears it.
    const find = list(page).getByRole('searchbox', { name: 'Find a slide' });
    const name = (await slides(page).nth(3).locator('.slide-name').textContent())!;
    await find.fill(name.slice(0, 6));
    await expect(slides(page).filter({ hasText: name })).toHaveCount(1);
    expect(await slides(page).count()).toBeLessThan(all);
    await find.fill('4');
    await expect(slides(page).first().locator('.slide-number')).toHaveText('4');
    await find.fill('no slide is called this');
    await expect(slides(page)).toHaveCount(0);
    await expect(list(page).getByText('No slide matches')).toBeVisible();
    await find.press('Escape');
    await expect(find).toHaveValue('');
    await expect(slides(page)).toHaveCount(all);
  } finally {
    await app.close();
  }
});

test('the timeline: a narration row, kinds, time and length, and the tabs down the panel’s edge', async () => {
  const sound = join(mkdtempSync(join(tmpdir(), 'vedraopus-narration-')), 'voice.wav');
  writeFileSync(sound, wav(1.5));
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1], open: [[sound]] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const timeline = page.getByTestId('timeline');

    // No sound yet: the narration row says what it is for, and offers to add one.
    const narration = timeline.getByTestId('timeline-narration');
    await expect(narration).toContainText('A voice or sound that plays with this slide.');
    await narration.getByRole('button', { name: 'Add narration' }).click();
    const menu = page.getByRole('menu', { name: 'Add narration' });
    await expect(menu.getByRole('menuitem')).toHaveText([
      'Record Audio…',
      'Text to Speech…',
      'Import a Sound…',
    ]);
    await menu.getByRole('menuitem', { name: 'Record Audio…' }).click();
    await expect(page.getByTestId('record-dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('record-dialog')).toBeHidden();

    // Each row says what kind of object it is.
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    await expect(timeline.getByTestId('timeline-row')).toHaveCount(1);
    await expect(timeline.getByTestId('timeline-kind')).toHaveText('Text box');

    // A sound brought in from Add narration is the top row, above the objects.
    await narration.getByRole('button', { name: 'Add narration' }).click();
    await page
      .getByRole('menu', { name: 'Add narration' })
      .getByRole('menuitem', { name: 'Import a Sound…' })
      .click();
    await expect(timeline.getByTestId('timeline-row')).toHaveCount(2, { timeout: 20_000 });
    await expect(timeline.getByTestId('timeline-kind')).toHaveText(['Sound', 'Text box']);
    await expect(narration).not.toContainText('A voice or sound');
    await expect(timeline.locator('.timeline-section-objects')).toHaveText('Objects');

    // Play sits beside the time: where the playhead is, of how long.
    await expect(timeline.getByTestId('timeline-time')).toHaveText('0.0 / 5.0 s');
    await timeline.getByRole('textbox', { name: 'Timeline length in seconds' }).fill('8');
    await timeline.getByRole('textbox', { name: 'Timeline length in seconds' }).press('Enter');
    await expect(timeline.getByTestId('timeline-time')).toHaveText('0.0 / 8.0 s');

    // The bottom panel's tabs run down its edge: Up and Down move between them.
    const tabs = page.getByRole('tablist', { name: 'Bottom panel' });
    await expect(tabs).toHaveAttribute('aria-orientation', 'vertical');
    await tabs.getByRole('tab', { name: 'Timeline' }).focus();
    await page.keyboard.press('ArrowDown');
    await expect(tabs.getByRole('tab', { name: 'States' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await page.keyboard.press('ArrowUp');
    await expect(tabs.getByRole('tab', { name: 'Timeline' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const tabsBox = (await tabs.boundingBox())!;
    const timelineBox = (await timeline.boundingBox())!;
    expect(tabsBox.x + tabsBox.width).toBeLessThanOrEqual(timelineBox.x + 1);
  } finally {
    await app.close();
  }
});
