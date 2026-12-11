import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { answerDialogs, launchApp, previewFrom } from './launch';

test('typing into a text box on the stage changes its text, and undo takes it back', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await expect(box).toHaveCount(1);

    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.type('Hello world');
    await page.keyboard.press('Escape');
    await expect(box).toContainText('Hello world');

    // One undo step takes the typing back.
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(box).not.toContainText('Hello world');
  } finally {
    await app.close();
  }
});

test('clicking outside the text box keeps what was typed', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.type('Kept text');

    // Click empty stage, well away from the box (the box is in the middle).
    const canvas = page.getByTestId('stage-canvas');
    const bounds = (await canvas.boundingBox())!;
    await page.mouse.click(bounds.x + 20, bounds.y + 20);
    await expect(page.getByTestId('text-editor')).toHaveCount(0);
    await expect(box).toContainText('Kept text');
  } finally {
    await app.close();
  }
});

test('leaving the text box by another route, such as switching view, keeps what was typed', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.type('Still here');

    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    await expect(page.getByTestId('overview')).toBeVisible();
    await page.getByRole('button', { name: 'Slide View', exact: true }).click();
    await expect(box).toContainText('Still here');
  } finally {
    await app.close();
  }
});

const tabNamed = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true });

test('Font and Paragraph are on Home, dimmed with no text; editing opens Home; font size can be typed (B17)', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    // No Text Format tab any more (B17): Home has the text tools, dimmed while there is no text.
    await expect(tabNamed(page, 'Text Format')).toHaveCount(0);
    await expect(page.getByLabel('Font size')).toBeDisabled();

    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    // Selected: the ribbon stays where the author was.
    await expect(tabNamed(page, 'Insert')).toHaveAttribute('aria-selected', 'true');

    // Editing: Home, with the text tools, comes forward by itself.
    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await expect(tabNamed(page, 'Home')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('Font size')).toBeEnabled();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('Big words');
    await page.keyboard.press('ControlOrMeta+a');

    // Typed a key at a time, as an author does: both digits must arrive.
    const size = page.getByLabel('Font size');
    await size.click();
    await size.pressSequentially('36');
    await expect(size).toHaveValue('36');
    await expect(
      page.getByTestId('text-editor').locator('span[style*="font-size: 36px"]'),
    ).toHaveText('Big words');
    // Enter goes back to the text, still selected, so the next tool applies to it.
    await size.press('Enter');
    await page.getByRole('button', { name: 'Larger text' }).click();
    await expect(size).toHaveValue('38');
    await page.getByRole('button', { name: 'Bold', exact: true }).click();

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('text-editor')).toHaveCount(0);
    await expect(
      box.locator('span[style*="font-size:38px"], span[style*="font-size: 38px"]'),
    ).toContainText('Big words');
    await expect(box.locator('strong')).toContainText('Big words');

    // Nothing with text selected: the text tools stay in place, dimmed.
    const canvas = (await page.getByTestId('stage-canvas').boundingBox())!;
    await page.mouse.click(canvas.x + 20, canvas.y + 20);
    await expect(tabNamed(page, 'Home')).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('Font size')).toBeDisabled();
  } finally {
    await app.close();
  }
});

test('a selected text box can be formatted as a whole without editing it', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await tabNamed(page, 'Home').click();
    await expect(page.getByRole('group', { name: 'Font (whole box)' })).toBeVisible();

    await page.getByRole('button', { name: 'Italic', exact: true }).click();
    await expect(box.locator('em')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Italic', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const size = page.getByLabel('Font size');
    await size.click();
    await size.pressSequentially('24');
    await expect(box.locator('span[style*="font-size"]')).toHaveCount(1);
    await expect(size).toHaveValue('24');
    expect(await box.locator('span[style*="font-size"]').getAttribute('style')).toContain('24px');

    await page.getByRole('button', { name: 'Undo' }).click();
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(box.locator('em')).toHaveCount(0);
    await expect(box.locator('span[style*="font-size"]')).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test('several selected text boxes take a font size and bold together (alpha 10 feedback)', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    const boxes = page.locator('.stage-slide > [data-object-type="text"]');
    const insert = async (words: string) => {
      await tabNamed(page, 'Insert').click();
      await page.getByRole('button', { name: 'Text Box', exact: true }).click();
      await boxes.last().dblclick();
      await page.keyboard.type(words);
      await page.keyboard.press('Escape');
    };
    // Apart, so a click on one does not land on the other.
    const place = async (x: number) => {
      await page.getByRole('tab', { name: 'Object', exact: true }).click();
      const panel = page.getByTestId('format-panel');
      await panel.getByLabel('X', { exact: true }).fill(String(x));
      await panel.getByLabel('Y', { exact: true }).fill('100');
    };
    await insert('First box');
    await place(100);
    await insert('Second box');
    await place(700);

    // Both selected: the text tools act on all of them, as one step.
    await tabNamed(page, 'Home').click();
    await boxes.first().click({ force: true });
    await boxes.last().click({ modifiers: ['Shift'], force: true });
    const size = page.getByLabel('Font size');
    await size.fill('24');
    await size.press('Enter');
    for (const box of [boxes.first(), boxes.last()]) {
      expect(await box.locator('span[style*="font-size"]').getAttribute('style')).toContain('24px');
    }
    await page.getByRole('button', { name: 'Bold', exact: true }).click();
    await expect(boxes.first().locator('strong')).toContainText('First box');
    await expect(boxes.last().locator('strong')).toContainText('Second box');

    // One undo takes both boxes back.
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(boxes.first().locator('strong')).toHaveCount(0);
    await expect(boxes.last().locator('strong')).toHaveCount(0);
    expect(await boxes.first().locator('span[style*="font-size"]').getAttribute('style')).toContain(
      '24px',
    );
  } finally {
    await app.close();
  }
});

test("the font sizes list offers every size, whatever size the text is (B52, a tester's report)", async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await tabNamed(page, 'Home').click();

    // As reported: choose a size, select the text again, and open the list.
    const sizes = page.getByRole('button', { name: 'All sizes' });
    await sizes.click();
    const menu = page.getByTestId('font-size-choices');
    await expect(menu.getByRole('menuitem')).toHaveCount(14);
    await menu.getByRole('menuitem', { name: '28', exact: true }).click();
    await expect(menu).toHaveCount(0);
    await expect(page.getByLabel('Font size')).toHaveValue('28');
    expect(await box.locator('span[style*="font-size"]').getAttribute('style')).toContain('28px');

    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+a');
    await sizes.click();
    await expect(menu.getByRole('menuitem')).toHaveCount(14);
    await menu.getByRole('menuitem', { name: '48', exact: true }).click();
    // Applied to the selected text, which stays selected for the next tool.
    await expect(
      page.getByTestId('text-editor').locator('span[style*="font-size: 48px"]'),
    ).toHaveCount(1);
    await expect(page.getByLabel('Font size')).toHaveValue('48');
  } finally {
    await app.close();
  }
});

test('the icon tools: alignment, lists, spacing, link and fit', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await tabNamed(page, 'Home').click();
    const button = (name: string) => page.getByRole('button', { name, exact: true });

    // Alignment is one-of-four.
    await expect(button('Align left')).toHaveAttribute('aria-pressed', 'true');
    await button('Align centre').click();
    await expect(button('Align centre')).toHaveAttribute('aria-pressed', 'true');
    await expect(button('Align left')).toHaveAttribute('aria-pressed', 'false');
    await expect(box.locator('p')).toHaveCSS('text-align', 'center');

    // Vertical alignment is one-of-three, and the text block follows it. The
    // format panel has buttons with the same names, so use the ribbon's.
    const vertical = (name: string) =>
      page.getByTestId('ribbon').getByRole('button', { name, exact: true });
    const block = box.locator('.vo-text').first();
    await expect(vertical('Align top')).toHaveAttribute('aria-pressed', 'true');
    await vertical('Align middle').click();
    await expect(vertical('Align middle')).toHaveAttribute('aria-pressed', 'true');
    await expect(vertical('Align top')).toHaveAttribute('aria-pressed', 'false');
    await expect(block).toHaveCSS('justify-content', 'center');
    await vertical('Align bottom').click();
    await expect(block).toHaveCSS('justify-content', 'flex-end');
    await vertical('Align top').click();

    // With both kinds of alignment, the Paragraph group still keeps to two rows (B49).
    const paragraphRows = await page
      .getByTestId('ribbon')
      .getByRole('group', { name: 'Paragraph', exact: true })
      .locator('.format-row')
      .evaluateAll((rows) => rows.map((row) => Math.round(row.getBoundingClientRect().top)));
    expect(new Set(paragraphRows).size, JSON.stringify(paragraphRows)).toBeLessThanOrEqual(2);

    await button('Bulleted list').click();
    await expect(box.locator('ul li')).toHaveCount(1);
    await expect(button('Bulleted list')).toHaveAttribute('aria-pressed', 'true');
    await button('Numbered list').click();
    await expect(box.locator('ol li')).toHaveCount(1);
    await button('Numbered list').click();
    await expect(box.locator('li')).toHaveCount(0);

    await button('Line and paragraph spacing').click();
    await page.getByRole('menuitemcheckbox', { name: 'Line spacing 2' }).click();
    expect(await box.locator('p').evaluate((p: HTMLElement) => p.style.lineHeight)).toBe('2');
    await button('Line and paragraph spacing').click();
    await expect(page.getByRole('menuitemcheckbox', { name: 'Line spacing 2' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await page.getByRole('menuitemcheckbox', { name: 'Space after paragraph' }).click();
    expect(await box.locator('p').evaluate((p: HTMLElement) => p.style.marginBottom)).toBe('12px');

    await button('Link').click();
    await page.getByLabel('Link address').fill('https://example.com');
    await page.getByLabel('Link address').press('Enter');
    await expect(box.locator('a[href="https://example.com"]')).toHaveCount(1);
    await expect(button('Link')).toHaveAttribute('aria-pressed', 'true');

    await expect(button('Fixed size')).toHaveAttribute('aria-pressed', 'true');
    await button('Resize text to fit').click();
    await expect(button('Resize text to fit')).toHaveAttribute('aria-pressed', 'true');

    // The colour button is the same size as the icon buttons beside it.
    const sizes = await page.evaluate(() =>
      ['[aria-label="Underline"]', '.color-button'].map((selector) => {
        const box = document.querySelector(selector)!.getBoundingClientRect();
        return [Math.round(box.width), Math.round(box.height), Math.round(box.top)];
      }),
    );
    expect(sizes[1]).toEqual(sizes[0]);

    if (process.env['VEDRAOPUS_SHOT']) {
      await page.getByTestId('ribbon').screenshot({ path: process.env['VEDRAOPUS_SHOT'] });
    }
  } finally {
    await app.close();
  }
});

test("from Resize text to Grow box: the text is full size again and the box fits it (B52, a tester's report)", async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    const scale = () =>
      box.evaluate(
        (e: HTMLElement) => e.querySelector<HTMLElement>('.vo-rich-text')!.style.transform,
      );
    await tabNamed(page, 'Home').click();

    // Too much text for the box, shrunk to fit. Named "Resize text" (B53, a tester's suggestion):
    // it gives the text its size back when there is room again.
    await page.getByRole('button', { name: 'Resize text to fit', exact: true }).click();
    await page.getByRole('tab', { name: 'Object', exact: true }).click();
    await expect(
      page.getByTestId('format-panel').getByLabel('Autofit').locator('option:checked'),
    ).toHaveText('Resize text');
    await tabNamed(page, 'Home').click();
    const size = page.getByLabel('Font size');
    await size.click();
    await size.fill('');
    await size.pressSequentially('72');
    await size.press('Enter');
    await expect.poll(scale).toMatch(/^scale\(0\.\d+\)$/);

    // Grow box to fit: the text at its own size, and the box as tall as it.
    await page.getByRole('button', { name: 'Grow box to fit', exact: true }).click();
    await expect.poll(scale).toBe('');
    const fit = await box.evaluate((e: HTMLElement) => ({
      height: parseFloat(e.style.height),
      text: e.querySelector('.vo-rich-text')!.getBoundingClientRect().height,
      zoom: e.getBoundingClientRect().height / parseFloat(e.style.height),
    }));
    expect(fit.text / fit.zoom).toBeLessThanOrEqual(fit.height);
    expect(fit.text / fit.zoom).toBeGreaterThan(fit.height - 24);
  } finally {
    await app.close();
  }
});

test('a grow-to-fit box follows its text, growing and shrinking, without being edited', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    const height = () => box.evaluate((e: HTMLElement) => parseFloat(e.style.height));
    const textHeight = () =>
      box.evaluate((e: HTMLElement) => e.querySelector('.vo-rich-text')!.scrollHeight);
    /** Exactly the text's height plus the padding of 8 above and below. */
    const fits = async () => {
      const [h, t] = [await height(), await textHeight()];
      return h >= t + 16 && h <= t + 17;
    };
    const setSize = async (value: string) => {
      const size = page.getByLabel('Font size');
      await size.click();
      await size.fill('');
      await size.pressSequentially(value);
      // Leave the field, which ends the step.
      await size.press('Enter');
    };
    await tabNamed(page, 'Home').click();
    const start = await height();

    // Fixed size: a big font overflows and the box stays as it was.
    await setSize('96');
    expect(await height()).toBe(start);
    await page.getByRole('button', { name: 'Undo' }).click();

    // Choosing "grow box to fit" fits the box to the text straight away.
    await page.getByRole('button', { name: 'Grow box to fit', exact: true }).click();
    await expect.poll(fits).toBe(true);
    const fitted = await height();
    expect(fitted).toBeLessThanOrEqual(start);

    // The box is only selected, not being edited. A bigger font grows it…
    await setSize('96');
    await expect(page.getByTestId('text-editor')).toHaveCount(0);
    await expect.poll(height).toBeGreaterThan(fitted);
    expect(await fits()).toBe(true);
    const big = await height();

    // …and a smaller font shrinks it again.
    await setSize('24');
    await expect.poll(height).toBeLessThan(big);
    expect(await fits()).toBe(true);

    // The font and the height change together: one undo puts both back.
    await page.getByRole('button', { name: 'Undo' }).click();
    expect(await height()).toBe(big);
    await expect(
      box.locator('span[style*="font-size: 96px"], span[style*="font-size:96px"]'),
    ).toHaveCount(1);

    // Narrowing the box wraps its text, so it gets taller; widening lets it shrink back.
    await page.getByRole('tab', { name: 'Object', exact: true }).click();
    const width = page.getByTestId('format-panel').getByLabel('W', { exact: true });
    await width.fill('60');
    await expect.poll(height).toBeGreaterThan(big);
    await width.fill('600');
    await expect.poll(height).toBe(big);
  } finally {
    await app.close();
  }
});

test('a grow-to-fit box fits what was typed when editing ends, including when text was removed', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    const height = () => box.evaluate((e: HTMLElement) => parseFloat(e.style.height));
    await tabNamed(page, 'Home').click();
    await page.getByRole('button', { name: 'Grow box to fit', exact: true }).click();
    const oneLine = await height();
    // At the test window's zoom a one-line box is a few pixels tall and its resize
    // handles cover its middle, so double-click a quarter of the way along instead.
    const edit = async () => {
      const bounds = (await box.boundingBox())!;
      await box.dblclick({ position: { x: bounds.width / 4, y: bounds.height / 2 } });
      await expect(page.getByTestId('text-editor')).toBeVisible();
    };

    await edit();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('One');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Two');
    await page.keyboard.press('Enter');
    await page.keyboard.type('Three');
    await page.keyboard.press('Escape');
    await expect.poll(height).toBeGreaterThan(oneLine);
    const threeLines = await height();

    await edit();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('One');
    await page.keyboard.press('Escape');
    await expect.poll(height).toBeLessThan(threeLines);
    expect(await height()).toBe(oneLine);
  } finally {
    await app.close();
  }
});

test("a list's bullets take a colour of their own, on the stage and in the course (B54, a tester's report)", async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByRole('tab', { name: 'Insert' }).click();
    await page.getByRole('button', { name: 'Text Box', exact: true }).click();
    const box = page.locator('.stage-slide > [data-object-type="text"]');
    await box.dblclick();
    await expect(page.getByTestId('text-editor')).toBeVisible();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.type('First point');
    await tabNamed(page, 'Home').click();

    // Not in a list yet: the colour cannot be chosen.
    await expect(page.getByLabel('Bullet colour')).toBeDisabled();
    await page.getByRole('button', { name: 'Bulleted list', exact: true }).click();
    await page.keyboard.press('ControlOrMeta+a');
    await expect(page.getByLabel('Bullet colour')).toBeEnabled();
    await page.getByLabel('Bullet colour').fill('#d62828');

    const marker = (root: Locator) =>
      root
        .locator('li')
        .first()
        .evaluate((li) => getComputedStyle(li, '::marker').color);
    const words = (root: Locator) =>
      root
        .locator('li p')
        .first()
        .evaluate((p) => getComputedStyle(p).color);
    await expect.poll(() => marker(page.getByTestId('text-editor'))).toBe('rgb(214, 40, 40)');

    // On the stage once the text is left, the words in their own colour.
    await page.getByTestId('text-editor').locator('li').first().click();
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('text-editor')).toHaveCount(0);
    await expect.poll(() => marker(box)).toBe('rgb(214, 40, 40)');
    expect(await words(box)).not.toBe('rgb(214, 40, 40)');

    // As a learner sees it.
    const [preview] = await Promise.all([
      app.waitForEvent('window'),
      previewFrom(page, 'This Slide'),
    ]);
    const stage = preview.locator('.vo-player-stage');
    await expect(stage.getByText('First point')).toBeVisible({ timeout: 30_000 });
    await expect.poll(() => marker(stage)).toBe('rgb(214, 40, 40)');
    await preview.close();

    // Clear formatting gives the bullets the text's colour again.
    await box.click();
    await page.getByRole('button', { name: 'Clear formatting', exact: true }).click();
    await expect.poll(() => marker(box)).not.toBe('rgb(214, 40, 40)');
  } finally {
    await app.close();
  }
});
