import { createEmptyProject, createQuestionSlide, createScene, createSlide } from '@eloquent/model';
import type { Project, Question } from '@eloquent/model';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const dist = join(import.meta.dirname, '../dist');

function page(): string {
  const dir = mkdtempSync(join(tmpdir(), 'eloquent-player-graded-'));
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

/** A fill-in-the-blank, a numeric and a matching question, then an end slide. */
function course() {
  const project: Project = createEmptyProject('Graded');
  const blank = createQuestionSlide('fillInBlank', project.stage);
  (blank.question as Extract<Question, { kind: 'fillInBlank' }>).answers = ['Paris'];
  const numeric = createQuestionSlide('numeric', project.stage);
  (numeric.question as Extract<Question, { kind: 'numeric' }>).answers = [
    { op: 'between', from: 9, to: 11 },
  ];
  numeric.question!.attempts = 2;
  const matching = createQuestionSlide('matchingDropdown', project.stage);
  project.scenes = [{ ...createScene(), slides: [blank, numeric, matching, createSlide('End')] }];
  return {
    project,
    blank: blank.question as Extract<Question, { kind: 'fillInBlank' }>,
    numeric: numeric.question as Extract<Question, { kind: 'numeric' }>,
    matching: matching.question as Extract<Question, { kind: 'matchingDropdown' }>,
  };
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
const field = (browserPage: Page, id: string) =>
  browserPage.locator(`[data-object-id="${id}"] input, [data-object-id="${id}"] select`);
const position = (browserPage: Page) => browserPage.locator('.elo-player-position');
const submit = (browserPage: Page, question: Question) =>
  browserPage.locator(`[data-object-id="${question.submit!}"]`).click();

test('typed and chosen answers: fill in the blank, numeric and matching, marked and then closed', async ({
  page: browserPage,
}) => {
  const { project, blank, numeric, matching } = course();
  await mount(browserPage, project);

  // Fill in the blank: case does not matter; an arrow key in the field does not change slide.
  await field(browserPage, blank.entry!).fill('paris');
  await field(browserPage, blank.entry!).press('ArrowRight');
  await expect(position(browserPage)).toHaveText('Slide 1 of 4');
  await submit(browserPage, blank);
  await expect(position(browserPage)).toHaveText('Slide 2 of 4');

  // Numeric: 12 is outside 9 to 11 (a try left), 10.5 is in.
  await field(browserPage, numeric.entry!).fill('12');
  await submit(browserPage, numeric);
  await expect(position(browserPage)).toHaveText('Slide 2 of 4');
  await field(browserPage, numeric.entry!).fill('10.5');
  await submit(browserPage, numeric);
  await expect(position(browserPage)).toHaveText('Slide 3 of 4');

  // Matching: every dropdown chosen right.
  for (const pair of matching.pairs) {
    await field(browserPage, pair.select).selectOption(pair.match);
  }
  await submit(browserPage, matching);
  await expect(position(browserPage)).toHaveText('Slide 4 of 4');

  // Back on the first: its answer is kept, and closed.
  await browserPage.getByRole('button', { name: 'Previous' }).click();
  await browserPage.getByRole('button', { name: 'Previous' }).click();
  await browserPage.getByRole('button', { name: 'Previous' }).click();
  await expect(position(browserPage)).toHaveText('Slide 1 of 4');
  await expect(field(browserPage, blank.entry!)).toHaveValue('paris');
  await expect(field(browserPage, blank.entry!)).toBeDisabled();
});
