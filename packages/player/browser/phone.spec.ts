import { createEmptyProject, createShapeObject, PHONE_SIZE } from '@vedraopus/model';
import type { Project } from '@vedraopus/model';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { cpSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The phone layout in a course (docs/briefs/B43-phone-layout.md). */

const dist = join(import.meta.dirname, '../dist');

function page(): string {
  const dir = mkdtempSync(join(tmpdir(), 'vedraopus-player-phone-'));
  cpSync(join(dist, 'player.js'), join(dir, 'player.js'));
  cpSync(join(dist, 'player.css'), join(dir, 'player.css'));
  writeFileSync(
    join(dir, 'index.html'),
    `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="player.css">
<style>html,body{margin:0;height:100%}#app{width:100%;height:100%}</style></head>
<body><div id="app"></div><script src="player.js"></script></body></html>`,
  );
  return pathToFileURL(join(dir, 'index.html')).href;
}

function course(): { project: Project; id: string } {
  const project = createEmptyProject('Phone Course');
  project.phone = { ...PHONE_SIZE };
  const box = createShapeObject({ kind: 'rect' }, { x: 900, y: 100, width: 200, height: 100 });
  box.phoneFrame = { x: 40, y: 600, width: 640, height: 200, rotation: 0 };
  project.scenes[0]!.slides[0]!.baseLayer.objects.push(box);
  return { project, id: box.id };
}

async function start(browserPage: Page, project: Project) {
  await browserPage.goto(page());
  await browserPage.evaluate((data) => {
    const w = window as unknown as Record<string, unknown>;
    w['player'] = (
      w['VedraOpusPlayer'] as { startCourse: (...args: unknown[]) => unknown }
    ).startCourse(document.getElementById('app'), data, {});
  }, project);
}

const left = (browserPage: Page, id: string) =>
  browserPage
    .locator(`.vo-object[data-object-id="${id}"]`)
    .evaluate((element: HTMLElement) => element.style.left);

test('a narrow portrait window shows the phone layout; a wide one the desktop; turning switches', async ({
  page: browserPage,
}) => {
  const { project, id } = course();
  await browserPage.setViewportSize({ width: 390, height: 800 });
  await start(browserPage, project);
  await expect.poll(() => left(browserPage, id)).toBe('40px');

  // Turned on its side: the desktop layout, on the same slide.
  await browserPage.setViewportSize({ width: 1200, height: 700 });
  await expect.poll(() => left(browserPage, id)).toBe('900px');
  await browserPage.setViewportSize({ width: 390, height: 800 });
  await expect.poll(() => left(browserPage, id)).toBe('40px');
});

test('a course with no phone layout keeps its one layout in a narrow window', async ({
  page: browserPage,
}) => {
  const { project, id } = course();
  project.phone = null;
  await browserPage.setViewportSize({ width: 390, height: 800 });
  await start(browserPage, project);
  await expect.poll(() => left(browserPage, id)).toBe('900px');
});
