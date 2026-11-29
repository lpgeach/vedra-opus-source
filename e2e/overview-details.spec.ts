import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  courseLinks,
  createEmptyProject,
  createShapeObject,
  createSlide,
  createTextObject,
  unresolvedLinks,
} from '@vedraopus/model';
import type { JumpTarget, Slide, Trigger } from '@vedraopus/model';
import { packProject } from './fixture';
import { answerDialogs, launchApp } from './launch';

/**
 * B25 (docs/briefs/B25-overview.md): the Overview's legend, links, details, map and list view
 * match the course, and Preview from Here plays from the chosen slide.
 */

function jump(slide: Slide, id: string, event: Trigger['event'], target: JumpTarget): Trigger {
  return {
    id,
    owner: { kind: 'slide', id: slide.id },
    event,
    action: { type: 'jumpToSlide', target },
    conditions: null,
    otherwise: null,
    enabled: true,
  };
}

/** Three slides: A's Next button to B; B jumps back to A on a click and when its timeline ends; C's jump goes nowhere. */
function course() {
  const project = createEmptyProject('Links');
  const a = project.scenes[0]!.slides[0]!;
  a.title = 'Alpha';
  const b = createSlide('Bravo');
  const c = createSlide('Charlie');
  project.scenes[0]!.slides.push(b, c);
  for (const slide of [a, b, c]) slide.properties.controls = { previous: false, next: false };
  a.properties.controls.next = true;
  a.baseLayer.objects.push(createTextObject('Words of Alpha'));
  b.baseLayer.objects.push(createTextObject('Words of Bravo'));
  const button = createShapeObject({ kind: 'rect' });
  b.baseLayer.objects.push(button);
  b.triggers.push(
    jump(b, 'trigger_click', { type: 'click', object: button.id }, { kind: 'slide', slide: a.id }),
    jump(b, 'trigger_end', { type: 'timelineEnd', layer: b.baseLayer.id }, { kind: 'previous' }),
  );
  c.triggers.push(
    jump(c, 'trigger_on', { type: 'timelineEnd', layer: c.baseLayer.id }, { kind: 'next' }),
  );
  return project;
}

const overview = (page: Page) => page.getByTestId('overview');
const details = (page: Page) => page.getByTestId('overview-details');
const card = (page: Page, title: string) =>
  overview(page).locator('.overview-card').filter({ hasText: title });

test('the Overview’s legend, links, details, map and list match the course', async () => {
  const project = course();
  const links = courseLinks(project);
  const unresolved = unresolvedLinks(project);
  const file = await packProject(mkdtempSync(join(tmpdir(), 'vedraopus-links-')), 'links', project);
  const { app, page } = await launchApp({ args: [file] });
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await expect(overview(page)).toBeVisible();

    // The legend counts each kind of link, as the model does.
    const legend = page.getByTestId('overview-legend');
    const count = (type: string) => links.filter((link) => link.type === type).length;
    await expect(legend.getByRole('listitem')).toHaveText([
      `Next ${count('next')}`,
      `On click ${count('click')}`,
      `Jump ${count('jump')}`,
      `Unresolved ${unresolved.length}`,
    ]);
    expect([count('next'), count('click'), count('jump'), unresolved.length]).toEqual([1, 1, 1, 1]);

    // Arrows for the jumps, each drawn as its kind.
    const arrows = page.getByTestId('overview-links');
    await expect(arrows.locator('path[data-type="click"]')).toHaveCount(1);
    await expect(arrows.locator('path[data-type="jump"]')).toHaveCount(1);

    // The first slide is marked; its details say where it leads and arrives from.
    await expect(card(page, 'Alpha').getByTestId('overview-first')).toHaveText('Start');
    await card(page, 'Alpha').click();
    await expect(details(page).getByRole('heading', { level: 2 })).toHaveText('1. Alpha');
    await expect(details(page)).toContainText('Start of the course');
    const leadsTo = details(page).locator('h3:has-text("Leads to") + ul li');
    await expect(leadsTo).toHaveText(['2. BravoNext']);
    const arrivesFrom = details(page).locator('h3:has-text("Arrives from") + ul li');
    await expect(arrivesFrom).toHaveText(['2. BravoOn click', '2. BravoJump']);

    // Bravo's counts.
    await card(page, 'Bravo').click();
    const fact = (name: string) =>
      details(page).locator('.overview-details-facts div').filter({ hasText: name }).locator('dd');
    await expect(fact('Objects')).toHaveText('2');
    await expect(fact('Triggers')).toHaveText('2');
    await expect(fact('Layers')).toHaveText('1');

    // The map chooses a slide: Charlie, whose jump goes nowhere.
    const map = page.getByTestId('overview-map');
    await expect(map.getByRole('button')).toHaveCount(3);
    await map.getByRole('button', { name: 'Slide 3: Charlie' }).click();
    await expect(details(page).getByRole('heading', { level: 2 })).toHaveText('3. Charlie');
    await expect(details(page)).toContainText('1 jump on this slide goes nowhere.');

    // The list: a row a slide, with its links and counts.
    await page.getByRole('button', { name: 'List', exact: true }).click();
    const rows = page.getByTestId('overview-list').locator('tbody tr');
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0)).toContainText('2 (Next)');
    await expect(rows.nth(1)).toContainText('1 (On click), 1 (Jump)');
    await expect(rows.nth(1).locator('td').nth(4)).toHaveText('2');
    await expect(rows.nth(2)).toHaveAttribute('aria-current', 'true');
    await expect(arrows).toHaveCount(0);

    // Preview from Here plays from Bravo: Alpha is not in it.
    await rows.nth(1).getByRole('button', { name: 'Bravo' }).click();
    const opened = app.waitForEvent('window');
    await details(page).getByRole('button', { name: 'Preview from Here' }).click();
    const preview = await opened;
    await expect(preview.locator('[data-object-type="text"]').first()).toContainText(
      'Words of Bravo',
    );
    await preview.close();
  } finally {
    await app.close();
  }
});
