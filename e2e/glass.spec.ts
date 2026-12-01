import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B48: the ribbon as frosted glass over a soft colour wash, with etched text and icons (Luke,
 * 2026-11-29), and solid again when the computer asks for less transparency. B49: the panels too,
 * and the ribbon's group names underneath, with no more than two rows of commands.
 */
test('the ribbon is glass with etched text and icons, and solid when less transparency is asked for', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const ribbon = page.getByTestId('ribbon');
    await expect(ribbon).toBeVisible();
    // As a computer that asks for nothing: some (CI's Intel Mac) ask for less transparency.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'no-preference' }],
    });
    await expect
      .poll(() => ribbon.evaluate((el) => getComputedStyle(el, '::before').backdropFilter))
      .toContain('blur(');

    const look = () =>
      ribbon.evaluate((el) => {
        // The glass is a layer behind the ribbon's content.
        const style = getComputedStyle(el, '::before');
        const button = el.querySelector('.ribbon-button');
        const icon = el.querySelector('.ribbon-button .icon');
        return {
          blur: style.backdropFilter,
          radius: getComputedStyle(el).borderTopLeftRadius,
          text: button ? getComputedStyle(button).textShadow : 'none',
          icon: icon ? getComputedStyle(icon).filter : 'none',
          wash: getComputedStyle(el.closest('.app')!).backgroundImage,
        };
      });

    const glass = await look();
    expect(glass.blur).toContain('blur(');
    expect(glass.radius).toBe('16px');
    expect(glass.text).not.toBe('none');
    expect(glass.icon).toContain('drop-shadow');
    expect(glass.wash).toContain('radial-gradient');

    // Each group's name under its commands, centred (B49), and no more than two rows of them.
    const media = ribbon.getByRole('group', { name: 'Media', exact: true });
    await page.getByRole('tab', { name: 'Insert', exact: true }).click();
    const name = media.locator('.ribbon-group-label');
    expect(await name.evaluate((el) => getComputedStyle(el).writingMode)).toBe('horizontal-tb');
    const nameBox = (await name.boundingBox())!;
    const itemsBox = (await media.locator('.ribbon-group-items').boundingBox())!;
    expect(nameBox.y).toBeGreaterThanOrEqual(itemsBox.y + itemsBox.height - 1);
    const rows = await ribbon
      .locator('.ribbon-stack')
      .evaluateAll((stacks) =>
        stacks.map(
          (stack) =>
            new Set([...stack.children].map((child) => child.getBoundingClientRect().top)).size,
        ),
      );
    expect(Math.max(...rows)).toBeLessThanOrEqual(2);
    // Nothing alone in a column of small commands: one left over is drawn large.
    const alone = await ribbon
      .locator('.ribbon-stack')
      .evaluateAll((stacks) => stacks.filter((stack) => stack.children.length === 1).length);
    expect(alone).toBe(0);
    // Its names whole: no "…" that reads as text cut short.
    expect(await media.innerText()).not.toContain('…');

    // The panels are glass cards too (B49), and their tabs pills like the ribbon's.
    const panel = page.getByTestId('panel-right');
    // Translucent glass over the wash, without a blur of their own (alpha 9: a blur on every
    // card cost frames without a graphics card, and over the smooth wash it changed nothing).
    const card = () =>
      panel.evaluate((el) => ({
        glass: getComputedStyle(el, '::before').backgroundImage,
        blur: getComputedStyle(el, '::before').backdropFilter,
        radius: getComputedStyle(el).borderTopLeftRadius,
      }));
    expect((await card()).glass).toContain('linear-gradient');
    expect((await card()).blur).toBe('none');
    expect((await card()).radius).toBe('14px');
    // The stage's toolbar and the panels' headers end on one line (Luke, 2026-11-30).
    const bottomOf = (locator: typeof panel) =>
      locator.evaluate((el) => Math.round(el.getBoundingClientRect().bottom));
    const line = await bottomOf(page.getByTestId('stage-toolbar'));
    expect(await bottomOf(panel.locator('.panel-header').first())).toBe(line);
    expect(await bottomOf(page.getByTestId('panel-left').locator('.panel-header'))).toBe(line);
    const tab = panel.getByRole('tab', { name: 'Object', exact: true });
    expect(await tab.evaluate((el) => getComputedStyle(el).borderTopLeftRadius)).toBe('999px');

    // A menu from the ribbon opens just under its button: the glass must not move it.
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Slides', exact: true }).click();
    const question = page.getByRole('button', { name: 'Question', exact: true });
    await question.click();
    const menuItem = page.getByRole('menuitem', { name: 'True or False', exact: true });
    await expect(menuItem).toBeVisible();
    const buttonBox = (await question.boundingBox())!;
    const menuBox = (await page.getByRole('menu').filter({ has: menuItem }).boundingBox())!;
    expect(Math.abs(menuBox.y - (buttonBox.y + buttonBox.height))).toBeLessThan(12);
    expect(Math.abs(menuBox.x - buttonBox.x)).toBeLessThan(200);
    await page.keyboard.press('Escape');

    // The computer's "reduce transparency" setting turns the glass solid.
    await cdp.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
    });
    await expect.poll(async () => (await look()).blur).toBe('none');
    expect((await look()).wash).toBe('none');
    expect((await card()).glass).toBe('none');
  } finally {
    await app.close();
  }
});

test("the slide stays in view behind the trigger dialog: a light dim, no blur (B52, a tester's report)", async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByRole('tab', { name: 'Triggers', exact: true }).click();
    await page.getByRole('button', { name: 'New trigger' }).click();
    const wizard = page.getByTestId('trigger-wizard');
    await expect(wizard).toBeVisible();
    const behind = await wizard.evaluate((el) => {
      let node: Element | null = el;
      while (node && !node.classList.contains('dialog-backdrop')) node = node.parentElement;
      const style = getComputedStyle(node!);
      const alpha = Number(
        /rgba?\([^)]*[,/]\s*([\d.]+)\s*\)/.exec(style.backgroundColor)?.[1] ?? 1,
      );
      return { blur: style.backdropFilter, alpha };
    });
    expect(behind.blur).toBe('none');
    expect(behind.alpha).toBeLessThanOrEqual(0.3);
  } finally {
    await app.close();
  }
});
