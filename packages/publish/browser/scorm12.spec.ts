import { parseProject } from '@eloquent/model';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { publishScorm12 } from '../src/index';

const root = join(import.meta.dirname, '../../..');
const fixture = join(root, 'fixtures/projects/two-slides');
const dist = join(root, 'packages/player/dist');

/**
 * A stand-in LMS: it puts a SCORM 1.2 API on its own window, records every
 * call, keeps the values in `window.lms.store`, and opens the course in a frame
 * when the test asks.
 */
const MOCK_LMS = `<!doctype html><html><head><meta charset="utf-8"><title>Mock LMS</title></head>
<body style="margin:0">
<script>
window.lms = { calls: [], store: {}, finished: false };
function record(name, args, result) { window.lms.calls.push([name].concat(args, [result])); return result; }
window.API = {
  LMSInitialize: function (a) { return record('LMSInitialize', [a], 'true'); },
  LMSFinish: function (a) { window.lms.finished = true; return record('LMSFinish', [a], 'true'); },
  LMSGetValue: function (e) { var v = window.lms.store[e]; return record('LMSGetValue', [e], v === undefined ? '' : v); },
  LMSSetValue: function (e, v) {
    if (window.lms.finished) return record('LMSSetValue', [e, v], 'false');
    window.lms.store[e] = String(v); return record('LMSSetValue', [e, v], 'true');
  },
  LMSCommit: function (a) { return record('LMSCommit', [a], 'true'); },
  LMSGetLastError: function () { return '0'; },
  LMSGetErrorString: function () { return ''; },
  LMSGetDiagnostic: function () { return ''; }
};
window.openCourse = function (store) {
  window.lms.store = store; window.lms.calls = []; window.lms.finished = false;
  var frame = document.createElement('iframe');
  frame.src = 'course/index.html';
  frame.style.cssText = 'border:0;width:1000px;height:700px';
  document.body.appendChild(frame);
};
window.closeCourse = function () { document.querySelector('iframe').remove(); };
</script></body></html>`;

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.xml': 'application/xml',
};

let server: Server;
let base = '';
let manifest = '';

test.beforeAll(async () => {
  const work = mkdtempSync(join(tmpdir(), 'eloquent-lms-'));
  const course = join(work, 'course');
  const project = parseProject(JSON.parse(readFileSync(join(fixture, 'project.json'), 'utf8')));
  await publishScorm12(project, {
    player: {
      js: readFileSync(join(dist, 'player.js'), 'utf8'),
      css: readFileSync(join(dist, 'player.css'), 'utf8'),
    },
    readAsset: async (hash, meta) => readFileSync(join(fixture, 'assets', `${hash}.${meta.ext}`)),
    write: async (path, data) => {
      const file = join(course, path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, data);
    },
  });
  manifest = readFileSync(join(course, 'imsmanifest.xml'), 'utf8');
  writeFileSync(join(work, 'lms.html'), MOCK_LMS);
  // Served over HTTP so the course frame and the LMS page share an origin, as in a real LMS.
  server = createServer((request, response) => {
    const path = decodeURIComponent((request.url ?? '/').split('?')[0]!);
    const file = resolve(work, `.${path}`);
    if (!file.startsWith(resolve(work) + sep) || !existsSync(file) || !statSync(file).isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).pipe(response);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', () => done()));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
});
test.afterAll(() => new Promise<void>((done) => server.close(() => done())));

type Call = [string, ...string[]];
const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { lms: { calls: Call[] } }).lms.calls);
const store = (page: Page) =>
  page.evaluate(() => (window as unknown as { lms: { store: Record<string, string> } }).lms.store);
const sets = (list: Call[], element: string) =>
  list.filter((call) => call[0] === 'LMSSetValue' && call[1] === element).map((call) => call[2]);

async function openCourse(page: Page, start: Record<string, string>) {
  await page.goto(`${base}lms.html`);
  await page.evaluate(
    (s) => (window as unknown as { openCourse(s: unknown): void }).openCourse(s),
    start,
  );
  return page.frameLocator('iframe');
}

test('the package describes one SCO starting at index.html', () => {
  expect(manifest).toContain('adlcp:scormtype="sco" href="index.html"');
});

test('a first attempt: the call sequence, progress saved on each slide, completion and finish', async ({
  page,
}) => {
  const course = await openCourse(page, {
    'cmi.core.lesson_status': 'not attempted',
    'cmi.core.entry': 'ab-initio',
  });
  await expect(course.locator('.elo-player-position')).toHaveText('Slide 1 of 2');

  const first = await calls(page);
  expect(first[0]).toEqual(['LMSInitialize', '', 'true']);
  expect(first.map((c) => c[0]).slice(0, 3)).toEqual([
    'LMSInitialize',
    'LMSGetValue',
    'LMSSetValue',
  ]);
  expect(sets(first, 'cmi.core.lesson_status')).toEqual(['incomplete', 'incomplete']);
  expect(sets(first, 'cmi.core.lesson_location')).toEqual(['1']);
  expect(sets(first, 'cmi.suspend_data')[0]).toMatch(/^E1\.[A-Za-z0-9_-]+$/);
  expect(first.at(-1)![0]).toBe('LMSCommit');

  // The second slide completes this course (every slide seen).
  await course.getByRole('button', { name: 'Next' }).click();
  await expect(course.locator('.elo-player-position')).toHaveText('Slide 2 of 2');
  await expect.poll(async () => (await store(page))['cmi.core.lesson_status']).toBe('completed');
  expect((await store(page))['cmi.core.lesson_location']).toBe('2');

  // Leaving: time, exit, a last save, and finish, in that order, with nothing after.
  await page.evaluate(() => (window as unknown as { closeCourse(): void }).closeCourse());
  await expect.poll(async () => (await calls(page)).at(-1)?.[0]).toBe('LMSFinish');
  const all = await calls(page);
  const tail = all.slice(-4).map((c) => (c[0] === 'LMSSetValue' ? `${c[0]} ${c[1]}` : c[0]));
  expect(tail).toEqual([
    'LMSSetValue cmi.core.session_time',
    'LMSSetValue cmi.core.exit',
    'LMSCommit',
    'LMSFinish',
  ]);
  expect(sets(all, 'cmi.core.session_time')[0]).toMatch(/^\d{4}:\d{2}:\d{2}\.\d{2}$/);
  // Complete, so not suspended.
  expect(sets(all, 'cmi.core.exit')).toEqual(['']);
  expect(all.filter((c) => c[0] === 'LMSFinish')).toHaveLength(1);
});

test('coming back: the saved session resumes after the learner chooses to continue', async ({
  page,
}) => {
  // A first visit that reaches the second slide (which completes this course), then leaves.
  let course = await openCourse(page, {
    'cmi.core.lesson_status': 'not attempted',
    'cmi.core.entry': 'ab-initio',
  });
  await course.getByRole('button', { name: 'Next' }).click();
  await expect(course.locator('.elo-player-position')).toHaveText('Slide 2 of 2');
  await page.evaluate(() => (window as unknown as { closeCourse(): void }).closeCourse());
  await expect.poll(async () => (await calls(page)).at(-1)?.[0]).toBe('LMSFinish');
  const saved = await store(page);

  // The LMS hands it back, as it does on a return visit.
  course = await openCourse(page, { ...saved, 'cmi.core.entry': 'resume' });
  const ask = course.getByRole('dialog', { name: 'Continue where you left off?' });
  await expect(ask).toBeVisible();
  await ask.getByRole('button', { name: 'Continue' }).click();
  await expect(course.locator('.elo-player-position')).toHaveText('Slide 2 of 2');
  // Still complete, and told so.
  await expect.poll(async () => (await store(page))['cmi.core.lesson_status']).toBe('completed');
  const back = await calls(page);
  expect(back.some((c) => c[0] === 'LMSGetValue' && c[1] === 'cmi.suspend_data')).toBe(true);
});

test('a fresh start ignores what was saved when the LMS says this is a new attempt', async ({
  page,
}) => {
  const course = await openCourse(page, {
    'cmi.core.lesson_status': 'incomplete',
    'cmi.core.entry': 'ab-initio',
    'cmi.suspend_data': 'E1.whatever',
  });
  await expect(course.locator('.elo-player-position')).toHaveText('Slide 1 of 2');
  await expect(course.getByRole('dialog')).toHaveCount(0);
});

test('without an LMS the course still plays, untracked', async ({ page }) => {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning') warnings.push(message.text());
  });
  await page.goto(`${base}course/index.html`);
  await expect(page.locator('.elo-player-position')).toHaveText('Slide 1 of 2');
  expect(warnings).toEqual([expect.stringContaining('No SCORM 1.2 LMS was found')]);
});
