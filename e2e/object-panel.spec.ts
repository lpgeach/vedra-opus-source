import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * The Object panel (docs/briefs/B19-object-panel.md): what is selected at its head, Find a
 * setting, and sections that fold to a line saying what is set, remembered while the app runs.
 */
test('the Object panel names the object, folds sections to a summary, and finds a setting', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Insert', exact: true }).click();
    await page.getByRole('button', { name: 'Shape', exact: true }).click();
    await page
      .getByTestId('shape-gallery')
      .getByRole('button', { name: 'Rectangle', exact: true })
      .click();
    const panel = page.getByTestId('format-panel');

    // The head names the object and its kind.
    await expect(page.getByTestId('format-head')).toHaveText(/Rectangle\s*Shape/);

    // Position and size folds to a line of what is set; its name stays its title.
    const position = panel.getByRole('button', { name: 'Position and size section', exact: true });
    await expect(position).toHaveAttribute('aria-expanded', 'true');
    const x = await panel.getByLabel('X', { exact: true }).inputValue();
    const y = await panel.getByLabel('Y', { exact: true }).inputValue();
    const w = await panel.getByLabel('W', { exact: true }).inputValue();
    const h = await panel.getByLabel('H', { exact: true }).inputValue();
    await position.click();
    await expect(position).toHaveAttribute('aria-expanded', 'false');
    await expect(panel.getByLabel('X', { exact: true })).toBeHidden();
    await expect(position).toHaveAccessibleDescription(`${x}, ${y} · ${w} × ${h}`);

    // Folded, it stays folded for the next object, until opened again.
    await page.getByRole('button', { name: 'Shape', exact: true }).click();
    await page
      .getByTestId('shape-gallery')
      .getByRole('button', { name: 'Ellipse', exact: true })
      .click();
    await expect(page.getByTestId('format-head')).toHaveText(/Ellipse\s*Shape/);
    await expect(position).toHaveAttribute('aria-expanded', 'false');

    // Accessibility says whether there is alt text.
    const a11y = panel.getByRole('button', { name: 'Accessibility section', exact: true });
    await a11y.click();
    await expect(a11y).toHaveAccessibleDescription('No alt text');
    await a11y.click();
    await panel.getByLabel('Alt text', { exact: true }).fill('A circle');
    await panel.getByLabel('Alt text', { exact: true }).press('Tab');
    await a11y.click();
    await expect(a11y).toHaveAccessibleDescription('Alt text: A circle');
    await a11y.click();

    // Find a setting: only the sections that have it, open while searching.
    const find = panel.getByLabel('Find a setting', { exact: true });
    await find.fill('opacity');
    await expect(
      panel.getByRole('button', { name: 'Appearance section', exact: true }),
    ).toBeVisible();
    await expect(position).toBeHidden();
    await expect(panel.getByLabel('Opacity', { exact: true })).toBeVisible();
    await find.fill('rotation');
    await expect(position).toBeVisible();
    await expect(position).toHaveAttribute('aria-expanded', 'true');
    await expect(panel.getByLabel('Rotation', { exact: true })).toBeVisible();
    await find.fill('');
    await expect(position).toHaveAttribute('aria-expanded', 'false');
    await position.click();
    await expect(panel.getByLabel('X', { exact: true })).toBeVisible();
  } finally {
    await app.close();
  }
});
