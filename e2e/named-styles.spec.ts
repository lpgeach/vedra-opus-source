import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B39 (docs/briefs/B39-named-styles.md): a look saved as a named style, applied to another
 * object, and chosen for new objects; deleting it leaves objects as they are.
 */

const ribbon = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
const opacity = (page: Page) =>
  page.getByTestId('panel-right').getByLabel('Opacity', { exact: true });

async function insertButton(page: Page): Promise<void> {
  await ribbon(page, 'Insert');
  await page.getByRole('button', { name: 'Button', exact: true }).click();
}

test('a look saved as a style, applied, and used for new buttons', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1, 1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();

    // A faded button, its look saved as "Faded".
    await insertButton(page);
    await opacity(page).fill('0.4');
    await expect(opacity(page)).toHaveValue('0.4');
    await ribbon(page, 'Home');
    const styles = page.getByTestId('styles');
    await styles.getByRole('button', { name: 'Save as Style…' }).click();
    const naming = page.getByRole('dialog', { name: 'Save as Style' });
    await naming.getByRole('textbox', { name: 'Name' }).fill('Faded');
    await naming.getByRole('button', { name: 'Save' }).click();
    await expect(styles.getByRole('button', { name: 'Faded', exact: true })).toBeVisible();

    // A new button looks as buttons do, until the style is applied to it.
    await insertButton(page);
    await expect(opacity(page)).toHaveValue('1');
    await ribbon(page, 'Home');
    await styles.getByRole('button', { name: 'Faded', exact: true }).click();
    await expect(opacity(page)).toHaveValue('0.4');

    // Used for new buttons: the next one starts faded.
    await styles.getByRole('button', { name: 'Faded options' }).click();
    await page.getByRole('menuitem', { name: 'Use for New Buttons' }).click();
    await expect(
      styles.getByRole('button', { name: 'Faded', exact: true }),
    ).toHaveAccessibleDescription('used for new objects');
    await insertButton(page);
    await expect(opacity(page)).toHaveValue('0.4');

    // Deleted: new buttons start as before, and the faded ones stay faded.
    await ribbon(page, 'Home');
    await styles.getByRole('button', { name: 'Faded options' }).click();
    await page.getByRole('menuitem', { name: 'Delete' }).click();
    await expect(styles.getByRole('button', { name: 'Faded', exact: true })).toHaveCount(0);
    await expect(opacity(page)).toHaveValue('0.4');
    await insertButton(page);
    await expect(opacity(page)).toHaveValue('1');
  } finally {
    await app.close();
  }
});

test('linked styles: updating a style changes the buttons following it, but what each changed by hand (B57)', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1, 1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    const objects = page.locator('.stage-slide > [data-object-type="button"]');
    const corners = () =>
      page.getByTestId('panel-right').getByLabel('Corner radius', { exact: true });

    // One button, its look saved as "Primary": it follows the style.
    await insertButton(page);
    await ribbon(page, 'Home');
    const styles = page.getByTestId('styles');
    await styles.getByRole('button', { name: 'Save as Style…' }).click();
    const naming = page.getByRole('dialog', { name: 'Save as Style' });
    await naming.getByRole('textbox', { name: 'Name' }).fill('Primary');
    await naming.getByRole('button', { name: 'Save' }).click();
    const primary = styles.getByRole('button', { name: 'Primary', exact: true });
    await expect(primary).toHaveAttribute('aria-pressed', 'true');

    // A second, given the style, and its opacity changed by hand: its own from now on.
    await insertButton(page);
    await ribbon(page, 'Home');
    await primary.click();
    await expect(primary).toHaveAttribute('aria-pressed', 'true');
    await expect(styles.getByTestId('style-changed')).toHaveCount(0);
    await opacity(page).fill('0.5');
    await opacity(page).press('Enter');
    await expect(styles.getByTestId('style-changed')).toHaveText('+ changes');

    // The first button's corners and opacity changed, and the style updated from it.
    // Chosen by its row on the timeline: the second button lies over it on the slide.
    const firstId = (await objects.first().getAttribute('data-object-id'))!;
    const lastId = (await objects.last().getAttribute('data-object-id'))!;
    const choose = (id: string) =>
      page.locator(`[data-testid="timeline-row"][data-object-id="${id}"] .timeline-name`).click();
    await choose(firstId);
    await corners().fill('20');
    await corners().press('Enter');
    await opacity(page).fill('0.8');
    await opacity(page).press('Enter');
    await styles.getByRole('button', { name: 'Primary options' }).click();
    await page.getByRole('menuitem', { name: 'Update from Selection' }).click();
    await expect(styles.getByTestId('style-changed')).toHaveCount(0);

    // The second takes the new corners, and keeps its own opacity.
    await choose(lastId);
    await expect(corners()).toHaveValue('20');
    await expect(opacity(page)).toHaveValue('0.5');

    // Reset to the style: its opacity too.
    await styles.getByRole('button', { name: 'Primary options' }).click();
    await page.getByRole('menuitem', { name: 'Reset Selection to Style' }).click();
    await expect(opacity(page)).toHaveValue('0.8');
    await expect(styles.getByTestId('style-changed')).toHaveCount(0);

    // Detached: it keeps its look and follows no style.
    await styles.getByRole('button', { name: 'Primary options' }).click();
    await page.getByRole('menuitem', { name: 'Detach Selection' }).click();
    await expect(primary).toHaveAttribute('aria-pressed', 'false');
    await expect(opacity(page)).toHaveValue('0.8');
  } finally {
    await app.close();
  }
});
