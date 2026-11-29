import { createEmptyProject, createSlide, reviewFileSchema } from '@vedraopus/model';
import type { Project } from '@vedraopus/model';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** A review copy's comment tools (docs/briefs/B41b-review-comments.md). */

const dist = join(import.meta.dirname, '../dist');

function page(): string {
  const dir = mkdtempSync(join(tmpdir(), 'vedraopus-player-review-'));
  cpSync(join(dist, 'player.js'), join(dir, 'player.js'));
  cpSync(join(dist, 'player.css'), join(dir, 'player.css'));
  writeFileSync(
    join(dir, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="player.css">
<style>html,body{margin:0;height:100%}#app{width:1280px;height:800px}</style></head>
<body><div id="app"></div><script src="player.js"></script></body></html>`,
  );
  return pathToFileURL(join(dir, 'index.html')).href;
}

async function start(browserPage: Page, project: Project, review: boolean) {
  await browserPage.evaluate(
    ({ data, review: on }) => {
      const w = window as unknown as Record<string, unknown>;
      w['player'] = (
        w['VedraOpusPlayer'] as { startCourse: (...args: unknown[]) => unknown }
      ).startCourse(document.getElementById('app'), data, { review: on });
    },
    { data: project, review },
  );
}

function course(): Project {
  const project = createEmptyProject('Reviewed Course');
  project.scenes[0]!.slides[0]!.title = 'Welcome';
  project.scenes[0]!.slides.push(createSlide('Second'));
  return project;
}

test('a review copy: comments on a slide, kept in the browser, saved as a file', async ({
  page: browserPage,
}) => {
  const project = course();
  await browserPage.goto(page());
  await start(browserPage, project, true);
  const comment = browserPage.getByRole('button', { name: 'Comment' });
  await comment.click();
  const panel = browserPage.getByRole('region', { name: 'Review comments' });
  await expect(panel).toBeVisible();
  await panel.getByRole('textbox', { name: 'Your name' }).fill('Sam');
  // Markup is shown as words, never run.
  await panel.getByRole('textbox', { name: 'Comment' }).fill('The title <b>needs</b> a full stop.');
  await panel.getByRole('button', { name: 'Add' }).click();
  await expect(panel.locator('.vo-review-item')).toHaveCount(1);
  await expect(panel.locator('.vo-review-item p')).toHaveText(
    'The title <b>needs</b> a full stop.',
  );
  await expect(panel.locator('.vo-review-item b')).toHaveCount(0);

  // Kept in this browser: the page opened again still has it, and the name.
  await browserPage.reload();
  await start(browserPage, project, true);
  await browserPage.getByRole('button', { name: 'Comment' }).click();
  await expect(panel.locator('.vo-review-item')).toHaveCount(1);
  await expect(panel.getByRole('textbox', { name: 'Your name' })).toHaveValue('Sam');

  // Saved as a file the editor reads.
  const download = browserPage.waitForEvent('download');
  await panel.getByRole('button', { name: 'Save Comments' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('Reviewed Course comments.json');
  const saved = JSON.parse(readFileSync((await file.path())!, 'utf8')) as unknown;
  const parsed = reviewFileSchema.parse(saved);
  expect(parsed.course).toEqual({ id: project.id, title: 'Reviewed Course' });
  expect(parsed.comments).toHaveLength(1);
  expect(parsed.comments[0]).toMatchObject({
    slide: project.scenes[0]!.slides[0]!.id,
    slideTitle: 'Welcome',
    author: 'Sam',
  });
});

test('a course that is not a review copy has no comment tools', async ({ page: browserPage }) => {
  await browserPage.goto(page());
  await start(browserPage, course(), false);
  await expect(browserPage.locator('.vo-player')).toBeVisible();
  await expect(browserPage.getByRole('button', { name: 'Comment' })).toHaveCount(0);
});
