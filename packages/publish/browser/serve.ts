import { parseProject } from '@eloquent/model';
import type { Project } from '@eloquent/model';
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
import { tmpdir } from 'node:os';
import { dirname, extname, join, resolve, sep } from 'node:path';
import type { WebPublishOptions } from '../src/index';

const root = join(import.meta.dirname, '../../..');
const fixture = join(root, 'fixtures/projects/two-slides');
const dist = join(root, 'packages/player/dist');

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.xml': 'application/xml',
  '.xsd': 'application/xml',
};

/** The opening of a mock LMS page: records calls in `window.lms`, opens the course in a frame. */
export const MOCK_LMS_COMMON = `
window.lms = { calls: [], store: {}, finished: false };
function record(name, args, result) { window.lms.calls.push([name].concat(args, [result])); return result; }
window.openCourse = function (store) {
  window.lms.store = store; window.lms.calls = []; window.lms.finished = false;
  var frame = document.createElement('iframe');
  frame.src = 'course/index.html';
  frame.style.cssText = 'border:0;width:1000px;height:700px';
  document.body.appendChild(frame);
};
window.closeCourse = function () { document.querySelector('iframe').remove(); };
`;

export const mockLmsPage = (api: string) =>
  `<!doctype html><html><head><meta charset="utf-8"><title>Mock LMS</title></head>
<body style="margin:0"><script>${MOCK_LMS_COMMON}${api}</script></body></html>`;

type Publisher = (
  project: Project,
  options: Pick<WebPublishOptions, 'player' | 'readAsset' | 'write'>,
) => Promise<unknown>;

/**
 * Publish the two-slide fixture with `publisher` into `course/` beside the
 * mock LMS page, and serve both over HTTP so the course frame and the LMS
 * share an origin, as in a real LMS.
 */
export async function servePackage(publisher: Publisher, lmsPage: string) {
  const work = mkdtempSync(join(tmpdir(), 'eloquent-lms-'));
  const course = join(work, 'course');
  const project = parseProject(JSON.parse(readFileSync(join(fixture, 'project.json'), 'utf8')));
  await publisher(project, {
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
  writeFileSync(join(work, 'lms.html'), lmsPage);
  const server = createServer((request, response) => {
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
  return {
    base: `http://127.0.0.1:${(server.address() as { port: number }).port}/`,
    read: (path: string) => readFileSync(join(course, path), 'utf8'),
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

export type Call = [string, ...string[]];

export const calls = (page: Page) =>
  page.evaluate(() => (window as unknown as { lms: { calls: Call[] } }).lms.calls);

export const store = (page: Page) =>
  page.evaluate(() => (window as unknown as { lms: { store: Record<string, string> } }).lms.store);

/** The values written to `element`, in order, by the API's set call `setter`. */
export const sets = (list: Call[], setter: string, element: string) =>
  list.filter((call) => call[0] === setter && call[1] === element).map((call) => call[2]);

export async function openCourse(page: Page, base: string, start: Record<string, string>) {
  await page.goto(`${base}lms.html`);
  await page.evaluate(
    (s) => (window as unknown as { openCourse(s: unknown): void }).openCourse(s),
    start,
  );
  return page.frameLocator('iframe');
}

export const closeCourse = (page: Page) =>
  page.evaluate(() => (window as unknown as { closeCourse(): void }).closeCourse());
