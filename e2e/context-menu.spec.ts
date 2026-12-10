import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';
import { answerDialogs, launchApp } from './launch';

/**
 * The stage's right-click menu, part A (docs/briefs/B33-context-menus.md): commands for the
 * object pointed at, Replace Image, shortcuts shown, and the keyboard.
 */

/** A one-colour PNG of this size. */
function png(width: number, height: number): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (bytes: Buffer) => {
    let c = 0xffffffff;
    for (const byte of bytes) c = crcTable[(c ^ byte) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const sum = Buffer.alloc(4);
    sum.writeUInt32BE(crc(body));
    return Buffer.concat([length, body, sum]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8; // 8 bits per channel
  header[9] = 2; // RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(width * 3, 0x80)]);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(Array.from({ length: height }, () => row)))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const folder = mkdtempSync(join(tmpdir(), 'vedraopus-e2e-pictures-'));
const wide = join(folder, 'wide.png'); // 200 × 100
const square = join(folder, 'square.png'); // 100 × 100
writeFileSync(wide, png(200, 100));
writeFileSync(square, png(100, 100));

const menu = (page: Page) => page.getByTestId('stage-context-menu');
const item = (page: Page, name: string) => menu(page).getByRole('menuitem', { name, exact: true });

/** The picture's frame, from the Format tab's fields. */
async function frame(page: Page) {
  await page.getByRole('tab', { name: 'Object', exact: true }).click();
  const field = (name: string) =>
    page.getByTestId('right-upper').getByLabel(name, { exact: true }).inputValue();
  return {
    x: Number(await field('X')),
    y: Number(await field('Y')),
    width: Number(await field('W')),
    height: Number(await field('H')),
  };
}

test('right-clicking selected text while editing does not open the stage object menu', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await box.dblclick();
    const editor = page.getByTestId('text-editor');
    await expect(editor).toBeVisible();
    const prose = editor.locator('.ProseMirror');
    await prose.click();
    await page.keyboard.type('Hello');
    await page.keyboard.press('ControlOrMeta+a');

    // Right-click the selected text: editing owns copy/paste, not the stage menu (A11.8).
    await prose.click({ button: 'right' });
    await expect(page.getByTestId('stage-context-menu')).toHaveCount(0);
    await expect(editor).toBeVisible();
  } finally {
    await app.close();
  }
});

test('the stage menu: commands for the picture pointed at, and Replace Image in one undo step', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[wide], [square]], message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Image…', exact: true }).click();
    const picture = page.getByTestId('stage-canvas').locator('[data-object-type="image"]');
    await expect(picture).toHaveCount(1);
    const before = await frame(page);
    // 200 × 100: twice as wide as high.
    expect(before.width).toBe(before.height * 2);

    // Shortcuts beside the commands, and for screen readers; the names stay the commands'.
    await picture.click({ button: 'right' });
    await expect(item(page, 'Cut')).toHaveAttribute('aria-keyshortcuts', /^(Meta|Control)\+X$/);
    await expect(item(page, 'Cut')).toContainText(/⌘X|Ctrl\+X/);
    await expect(item(page, 'Delete')).toHaveAttribute('aria-keyshortcuts', 'Delete');

    // Alt Text… focuses the Format tab's alt text.
    await item(page, 'Alt Text…').click();
    await expect(menu(page)).toHaveCount(0);
    await expect(
      page.getByTestId('right-upper').getByLabel('Alt text', { exact: true }),
    ).toBeFocused();

    // Size and Position… focuses X.
    await picture.click({ button: 'right' });
    await item(page, 'Size and Position…').click();
    await expect(page.getByTestId('right-upper').getByLabel('X', { exact: true })).toBeFocused();

    // States and Timing show those tabs of the bottom panel; Animations the ribbon's tab.
    await picture.click({ button: 'right' });
    await item(page, 'States').click();
    await expect(page.getByRole('tab', { name: 'States', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await picture.click({ button: 'right' });
    await item(page, 'Timing').click();
    await expect(page.getByRole('tab', { name: 'Timeline', exact: true })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await picture.click({ button: 'right' });
    await item(page, 'Animations').click();
    await expect(
      page.getByTestId('ribbon').getByRole('tab', { name: 'Animations', exact: true }),
    ).toHaveAttribute('aria-selected', 'true');

    // New Trigger… opens the wizard on the Triggers tab.
    await picture.click({ button: 'right' });
    await item(page, 'New Trigger…').click();
    await expect(page.getByTestId('trigger-wizard')).toBeVisible();
    await page.getByTestId('trigger-wizard').getByRole('button', { name: 'Cancel' }).click();

    // Replace Image…: the square picture, as wide as before and centred where it was.
    await picture.click({ button: 'right' });
    await item(page, 'Replace Image…').click();
    await expect.poll(async () => (await frame(page)).height).toBe(before.width);
    const after = await frame(page);
    expect(after.x).toBe(before.x);
    expect(after.width).toBe(before.width);
    // Centred: the middle stays at before.y + before.height / 2.
    expect(after.y + after.height / 2).toBe(before.y + before.height / 2);
    await expect(picture).toHaveCount(1);

    // One undo puts the wide picture back where it was.
    await page.getByTestId('title-bar').getByRole('button', { name: 'Undo', exact: true }).click();
    expect(await frame(page)).toEqual(before);
  } finally {
    await app.close();
  }
});

test('the stage menu opens from the keyboard and is worked by its keys', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[wide]], message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Image…', exact: true }).click();
    const picture = page.getByTestId('stage-canvas').locator('[data-object-type="image"]');
    await picture.click();

    await page.keyboard.press('Shift+F10');
    await expect(menu(page)).toBeVisible();
    await expect(item(page, 'Cut')).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(item(page, 'Copy')).toBeFocused();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    // Up from the first wraps to the last that can be chosen.
    await expect(item(page, 'Replace Image…')).toBeFocused();
    await page.keyboard.press('Home');
    await expect(item(page, 'Cut')).toBeFocused();
    await page.keyboard.press('End');
    await expect(item(page, 'Replace Image…')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu(page)).toHaveCount(0);

    // The Menu key does the same; Enter chooses.
    await page
      .getByTestId('stage-viewport')
      .focus()
      .catch(() => undefined);
    await picture.click();
    await page.keyboard.press('ContextMenu');
    await expect(menu(page)).toBeVisible();
    await page.keyboard.press('End');
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(item(page, 'Alt Text…')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(
      page.getByTestId('right-upper').getByLabel('Alt text', { exact: true }),
    ).toBeFocused();
  } finally {
    await app.close();
  }
});
