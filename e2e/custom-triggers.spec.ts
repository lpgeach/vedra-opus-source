import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerDialogs, launchApp, previewFrom } from './launch';

/**
 * Custom triggers (docs/briefs/B58-custom-triggers.md, a tester's suggestion): made from a
 * trigger, used with other objects, changed in one place, written in JavaScript, deleted.
 */

const ribbonTab = (page: Page, name: string) =>
  page.getByTestId('ribbon').getByRole('tab', { name, exact: true }).click();
const wizard = (page: Page) => page.getByTestId('trigger-wizard');
const items = (page: Page) => page.getByTestId('trigger-item');
const chooseRow = (page: Page, id: string) =>
  page.locator(`[data-testid="timeline-row"][data-object-id="${id}"] .timeline-name`).click();

/** A button and a rectangle that starts hidden. */
async function buttonAndHiddenBox(page: Page): Promise<void> {
  await ribbonTab(page, 'Insert');
  await page.getByRole('button', { name: 'Button', exact: true }).click();
  await page.getByRole('button', { name: 'Shape', exact: true }).click();
  await page
    .getByTestId('shape-gallery')
    .getByRole('button', { name: 'Rectangle', exact: true })
    .click();
  await page.getByTestId('panel-bottom').getByRole('tab', { name: 'States' }).click();
  await page.getByLabel('Add state').selectOption('hidden');
  await page.getByRole('button', { name: 'Done editing states' }).click();
  await page.getByLabel('Initial state').selectOption({ label: 'Hidden' });
  await page.getByTestId('panel-bottom').getByRole('tab', { name: 'Timeline' }).click();
}

test('a custom trigger made from a trigger, used with other objects, changed once for every use', async () => {
  test.setTimeout(120_000);
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project' }).click();
    await buttonAndHiddenBox(page);
    await buttonAndHiddenBox(page);
    const ids = async (type: string) =>
      page
        .locator(`.stage-slide > [data-object-type="${type}"]`)
        .evaluateAll((all) => all.map((each) => each.getAttribute('data-object-id')!));
    const [button1, button2] = await ids('button');
    const [box1, box2] = await ids('shape');

    // An ordinary trigger: the first button reveals the first rectangle.
    await chooseRow(page, button1!);
    await page.getByRole('tab', { name: 'Triggers', exact: true }).click();
    await page.getByRole('button', { name: 'New trigger' }).click();
    await wizard(page).getByLabel('Action', { exact: true }).selectOption('changeState');
    await wizard(page).getByLabel('Action object').selectOption(box1!);
    await wizard(page).getByLabel('Action state').selectOption({ label: 'Normal' });
    await wizard(page).getByRole('button', { name: 'Add trigger' }).click();
    await expect(items(page)).toHaveCount(1);

    // Made into a custom trigger, its slot renamed.
    await page.getByRole('button', { name: 'Custom Triggers (0)' }).click();
    const dialog = page.getByTestId('templates-dialog');
    await dialog.getByRole('button', { name: 'New from Triggers…' }).click();
    await dialog.getByRole('checkbox').check();
    await dialog.getByLabel('New custom trigger name').fill('Reveal');
    await dialog.getByRole('button', { name: 'Make Custom Trigger' }).click();
    const template = dialog.getByTestId('template');
    await expect(template).toHaveCount(1);
    await expect(template.getByLabel('Slot 1 name')).toHaveValue('Rectangle');
    await template.getByLabel('Slot 1 name').fill('Target');
    await template.getByLabel('Slot 1 name').press('Enter');
    await expect(template.locator('.template-steps')).toContainText('Change {Target} to Normal');
    await expect(template.getByTestId('template-uses')).toHaveText('Not used yet.');
    await dialog.getByRole('button', { name: 'Close' }).click();

    // Used on the second button, with the second rectangle as its Target.
    await chooseRow(page, button2!);
    await page.getByRole('tab', { name: 'Triggers', exact: true }).click();
    await page.getByRole('button', { name: 'New trigger' }).click();
    await wizard(page).getByLabel('Action', { exact: true }).selectOption({ label: 'Reveal' });
    await wizard(page).getByLabel('Action Target').selectOption(box2!);
    await expect(page.getByTestId('trigger-sentence')).toHaveText(
      'Run “Reveal” with Target as Rectangle when the learner clicks Button',
    );
    await wizard(page).getByRole('button', { name: 'Add trigger' }).click();
    await expect(items(page)).toHaveCount(2);

    // In the course: each button reveals its own rectangle.
    await ribbonTab(page, 'Home');
    const [preview] = await Promise.all([
      app.waitForEvent('window'),
      previewFrom(page, 'This Slide'),
    ]);
    const shown = (id: string) =>
      preview
        .locator(`[data-object-id="${id}"]`)
        .evaluate((e: HTMLElement) => e.style.display !== 'none');
    await expect(preview.locator(`[data-object-id="${button2}"]`)).toBeVisible({ timeout: 30_000 });
    await preview.locator(`[data-object-id="${button2}"]`).click();
    await expect.poll(() => shown(box2!)).toBe(true);
    expect(await shown(box1!)).toBe(false);
    await preview.close();

    // Counted as used; a JavaScript one added; deleting Reveal takes its use with it.
    await page.getByRole('button', { name: 'Custom Triggers (1)' }).click();
    await expect(template.getByTestId('template-uses')).toHaveText('Used by 1 trigger.');
    await dialog.getByRole('button', { name: 'New JavaScript Trigger' }).click();
    await expect(dialog.getByTestId('template')).toHaveCount(2);
    const script = dialog.getByTestId('template').last();
    await expect(script.getByLabel('Step 1 JavaScript')).toHaveValue(/player\.slot/);
    await expect(script.getByLabel('Slot 1 kind')).toHaveValue('object');
    await template.first().getByRole('button', { name: 'Delete…' }).click();
    await expect(template.first()).toContainText('Its trigger goes too.');
    await template.first().getByRole('button', { name: 'Delete for good' }).click();
    await expect(dialog.getByTestId('template')).toHaveCount(1);
    await dialog.getByRole('button', { name: 'Close' }).click();
    await expect(items(page)).toHaveCount(1);
  } finally {
    await app.close();
  }
});
