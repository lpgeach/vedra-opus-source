import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B48: the ribbon as frosted glass over a soft colour wash, with etched text and icons (Luke,
 * 2026-11-29), and solid again when the computer asks for less transparency.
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

    // Each group's name on its side, before the group's commands.
    const media = ribbon.getByRole('group', { name: 'Media', exact: true });
    await page.getByRole('tab', { name: 'Insert', exact: true }).click();
    const name = media.locator('.ribbon-group-label');
    expect(await name.evaluate((el) => getComputedStyle(el).writingMode)).toBe('vertical-rl');
    const nameBox = (await name.boundingBox())!;
    const itemsBox = (await media.locator('.ribbon-group-items').boundingBox())!;
    expect(nameBox.x + nameBox.width).toBeLessThanOrEqual(itemsBox.x);
    expect(nameBox.height).toBeGreaterThan(nameBox.width);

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
  } finally {
    await app.close();
  }
});
