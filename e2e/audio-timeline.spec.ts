import { expect, test } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { wav } from '../fixtures/make-media';
import { answerDialogs, launchApp } from './launch';

test('audio extends the edited layer timeline (base and overlay)', async () => {
  const sound = join(mkdtempSync(join(tmpdir(), 'vedraopus-long-audio-')), 'voice.wav');
  // 8 seconds, longer than the default 5s timeline.
  writeFileSync(sound, wav(8));
  const { app, page } = await launchApp();
  try {
    // Two imports: one on the base layer, one on the overlay layer.
    await answerDialogs(app, { message: [1], open: [[sound], [sound]] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const timeline = page.getByTestId('timeline');
    await expect(timeline.getByTestId('timeline-time')).toHaveText('0.0 / 5.0 s');

    // Base layer: importing a sound as narration extends the timeline to its length.
    const narration = timeline.getByTestId('timeline-narration');
    await narration.getByRole('button', { name: 'Add narration' }).click();
    await page
      .getByRole('menu', { name: 'Add narration' })
      .getByRole('menuitem', { name: 'Import a Sound…' })
      .click();
    await expect(timeline.getByTestId('timeline-row')).toHaveCount(1, { timeout: 20_000 });
    await expect(timeline.getByTestId('timeline-time')).toHaveText('0.0 / 8.0 s');

    // Overlay layer: the same, when the overlay is the layer being edited.
    await page
      .getByTestId('layers-panel')
      .getByRole('button', { name: 'New layer', exact: true })
      .click();
    await expect(page.getByTestId('layer-row').first()).toHaveAttribute('aria-current', 'true');
    await expect(timeline.getByTestId('timeline-time')).toHaveText('0.0 / 5.0 s');
    await expect(timeline.getByTestId('timeline-row')).toHaveCount(0);

    await narration.getByRole('button', { name: 'Add narration' }).click();
    await page
      .getByRole('menu', { name: 'Add narration' })
      .getByRole('menuitem', { name: 'Import a Sound…' })
      .click();
    await expect(timeline.getByTestId('timeline-row')).toHaveCount(1, { timeout: 20_000 });
    await expect(timeline.getByTestId('timeline-time')).toHaveText('0.0 / 8.0 s');
  } finally {
    await app.close();
  }
});
