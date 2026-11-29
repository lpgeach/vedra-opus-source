import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B43 part 1 (docs/briefs/B43-phone-layout.md): the phone layout turned on; moving an object on
 * the phone moves it there only; Reset Phone Layout puts it back where the phone places it.
 */

const ribbon = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
const x = (page: Page) => page.getByTestId('format-panel').getByLabel('X', { exact: true });

test('moving a button on the phone layout leaves the desktop layout as it was', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await ribbon(page, 'Insert');
    await page.getByRole('button', { name: 'Button', exact: true }).click();
    await page.getByRole('tab', { name: 'Object', exact: true }).click();
    const desktopX = await x(page).inputValue();

    // No phone layout yet: no switch on the stage's toolbar.
    const switcher = page.getByTestId('device-switch');
    await expect(switcher).toHaveCount(0);
    await ribbon(page, 'Design');
    await page.getByRole('button', { name: 'Phone Layout', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Phone Layout', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // On the phone: the stage is portrait, and the button at its automatic place.
    await switcher.getByRole('button', { name: 'Phone' }).click();
    await expect(page.getByTestId('stage-size')).toHaveText('720 × 1280');
    const automatic = Number(await x(page).inputValue());
    expect(automatic).toBeCloseTo(Number(desktopX) * (720 / 1280), 1);

    // Moved there by its X, then nudged by a key.
    await x(page).fill('30');
    await x(page).press('Enter');
    await expect(x(page)).toHaveValue('30');
    // It is selected; the click gives the stage the keyboard (its outline lies over it).
    await page
      .getByTestId('stage-canvas')
      .locator('[data-object-type="button"]')
      .click({ force: true });
    await page.keyboard.press('ArrowRight');
    await expect(x(page)).toHaveValue('31');

    // The desktop is as it was.
    await switcher.getByRole('button', { name: 'Desktop' }).click();
    await expect(page.getByTestId('stage-size')).toHaveText('1280 × 720');
    await expect(x(page)).toHaveValue(desktopX);

    // Reset puts it back at its automatic place on the phone.
    await switcher.getByRole('button', { name: 'Phone' }).click();
    await expect(x(page)).toHaveValue('31');
    await page.getByRole('button', { name: 'Reset Phone Layout' }).click();
    await expect.poll(async () => Number(await x(page).inputValue())).toBeCloseTo(automatic, 1);
  } finally {
    await app.close();
  }
});
