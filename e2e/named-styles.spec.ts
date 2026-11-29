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
