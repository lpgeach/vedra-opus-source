import { createEmptyProject, createQuestionSlide, createScene, createSlide } from '@eloquent/model';
import type { Project, Question } from '@eloquent/model';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Survey questions in a course (docs/briefs/P7.3-survey-types.md). */

const dist = join(import.meta.dirname, '../dist');

function page(): string {
  const dir = mkdtempSync(join(tmpdir(), 'eloquent-player-survey-'));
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

/** A pick-many and an essay question, then an end slide. */
function course() {
  const project: Project = createEmptyProject('Survey');
  const pick = createQuestionSlide('pickMany', project.stage);
  const essay = createQuestionSlide('essay', project.stage);
  project.scenes = [{ ...createScene(), slides: [pick, essay, createSlide('End')] }];
  return { project, pick: pick.question as Of<'pickMany'>, essay: essay.question as Of<'essay'> };
}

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
const submit = (browserPage: Page, question: Question) =>
  browserPage.locator(`[data-object-id="${question.submit!}"]`).click();
const mark = (browserPage: Page, objectId: string) =>
  browserPage.locator(`[data-object-id="${objectId}"] .elo-choice-mark`);

test('a survey: pick many and an essay over two lines, answered, then closed', async ({
  page: browserPage,
}) => {
  const { project, pick, essay } = course();
  await mount(browserPage, project);

  // Pick many: nothing picked keeps the learner here; two picks are an answer.
  await submit(browserPage, pick);
  await expect(position(browserPage)).toHaveText('Slide 1 of 3');
  await browserPage.locator(`[data-object-id="${pick.choices[0]!.object}"]`).click();
  await browserPage.locator(`[data-object-id="${pick.choices[2]!.object}"]`).click();
  await expect(mark(browserPage, pick.choices[0]!.object)).toHaveAttribute('data-selected', 'true');
  await expect(mark(browserPage, pick.choices[2]!.object)).toHaveAttribute('data-selected', 'true');
  await submit(browserPage, pick);
  await expect(position(browserPage)).toHaveText('Slide 2 of 3');

  // Essay: a textarea, where Enter starts a new line and an arrow key does not change slide.
  const box = browserPage.locator(`[data-object-id="${essay.entry!}"] textarea`);
  await expect(box).toBeVisible();
  await box.click();
  await box.pressSequentially('First line');
  await box.press('Enter');
  await box.pressSequentially('second line');
  await box.press('ArrowRight');
  await expect(position(browserPage)).toHaveText('Slide 2 of 3');
  await expect(box).toHaveValue('First line\nsecond line');
  await submit(browserPage, essay);
  await expect(position(browserPage)).toHaveText('Slide 3 of 3');

  // Back on both: the answers are kept and closed.
  await browserPage.getByRole('button', { name: 'Previous' }).click();
  await expect(position(browserPage)).toHaveText('Slide 2 of 3');
  await expect(box).toHaveValue('First line\nsecond line');
  await expect(box).toBeDisabled();
  await browserPage.getByRole('button', { name: 'Previous' }).click();
  await expect(position(browserPage)).toHaveText('Slide 1 of 3');
  await expect(mark(browserPage, pick.choices[0]!.object)).toHaveAttribute('data-selected', 'true');
  await browserPage.locator(`[data-object-id="${pick.choices[1]!.object}"]`).click();
  await expect(mark(browserPage, pick.choices[1]!.object)).not.toHaveAttribute('data-selected');
});
