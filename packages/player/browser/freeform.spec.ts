import { createEmptyProject, createQuestionSlide, createScene, createSlide } from '@eloquent/model';
import type { Project, Question } from '@eloquent/model';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Freeform questions in a course (docs/briefs/P7.4-freeform-questions.md). */

const dist = join(import.meta.dirname, '../dist');

function page(): string {
  const dir = mkdtempSync(join(tmpdir(), 'eloquent-player-freeform-'));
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

type Of<K extends Question['kind']> = Extract<Question, { kind: K }>;

async function mount(browserPage: Page, project: Project) {
  await browserPage.goto(page());
  await browserPage.evaluate((data) => {
    const w = window as unknown as Record<string, unknown>;
    w['player'] = (
      w['EloquentPlayer'] as { mountPlayer: (...args: unknown[]) => unknown }
    ).mountPlayer(document.getElementById('app'), data, {});
  }, project);
}
const position = (browserPage: Page) => browserPage.locator('.elo-player-position');
const object = (browserPage: Page, id: string) =>
  browserPage.locator(`.elo-player-stage [data-object-id="${id}"]`).first();

test('freeform pick many: pictures picked, shown selected, and marked', async ({
  page: browserPage,
}) => {
  const project: Project = createEmptyProject('Pictures');
  const slide = createQuestionSlide('freePickMany', project.stage);
  const question = slide.question as Of<'freePickMany'>;
  question.choices[2]!.correct = true;
  project.scenes = [{ ...createScene(), slides: [slide, createSlide('End')] }];
  const [a, b, c] = question.choices.map((choice) => choice.object);
  await mount(browserPage, project);

  await object(browserPage, a!).click();
  await object(browserPage, c!).click();
  await expect(object(browserPage, a!)).toHaveAttribute('data-state', 'selected');
  await expect(object(browserPage, b!)).toHaveAttribute('data-state', 'normal');
  await expect(object(browserPage, c!)).toHaveAttribute('data-state', 'selected');
  await object(browserPage, question.submit!).click();
  await expect(position(browserPage)).toHaveText('Slide 2 of 2');
});

test('freeform shortcut key: a wrong press (an arrow) does not change slide; Ctrl+S answers', async ({
  page: browserPage,
}) => {
  const project: Project = createEmptyProject('Keys');
  const slide = createQuestionSlide('freeKey', project.stage);
  const question = slide.question as Of<'freeKey'>;
  question.attempts = 3;
  project.scenes = [{ ...createScene(), slides: [slide, createSlide('End')] }];
  await mount(browserPage, project);
  await browserPage.locator('.elo-player-stage').click({ position: { x: 5, y: 5 } });

  // A wrong answer, not the player's Next.
  await browserPage.keyboard.press('ArrowRight');
  await expect(position(browserPage)).toHaveText('Slide 1 of 2');
  // Ctrl alone is not an answer; with S it is the right one. The page is not saved.
  await browserPage.keyboard.down('Control');
  await browserPage.keyboard.press('s');
  await browserPage.keyboard.up('Control');
  await expect(position(browserPage)).toHaveText('Slide 2 of 2');
});
