import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * The views on the View tab (docs/briefs/B31-view-tab-views.md): Overview, Slide View, Master
 * View and Feedback Master, one marked at a time, so an author who changes view there can come
 * back from there; and Zoom to Fit and Zoom to 100%.
 */

async function viewTab(page: Page): Promise<void> {
  await page.getByTestId('ribbon').getByRole('tab', { name: 'View', exact: true }).click();
}

test('every view can be chosen from the View tab, and the one showing is marked there and in the title bar', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    // A slide master, from Master View, and a question, which brings the feedback master.
    await page.getByRole('button', { name: 'Master View', exact: true }).click();
    await page.getByRole('button', { name: 'Add master', exact: true }).click();
    await page.getByRole('button', { name: 'Slide View', exact: true }).click();
    await page.getByTestId('ribbon').getByRole('tab', { name: 'Slides', exact: true }).click();
    await page.getByRole('button', { name: 'Question', exact: true }).click();
    await page.getByRole('menuitem', { name: 'True or False', exact: true }).click();
    await expect(page.getByTestId('question-form')).toBeVisible();
    await viewTab(page);
    const views = page.getByRole('radiogroup', { name: 'Views', exact: true });
    const choice = (name: string) => views.getByRole('radio', { name, exact: true });
    // The views under the title, in the ribbon's tab row (Luke, 2026-11-28).
    const titleBar = page
      .getByTestId('ribbon-tab-row')
      .getByRole('group', { name: 'View', exact: true });
    const marked = (name: string) => titleBar.getByRole('button', { name, exact: true });

    await expect(views.getByRole('radio')).toHaveText([
      'Overview',
      'Slide View',
      'Master View',
      'Feedback Master',
    ]);
    await expect(choice('Slide View')).toBeChecked();
    await expect(views.getByRole('radio', { checked: true })).toHaveCount(1);

    // Into the feedback master and straight back to Slide View, from the tab.
    await choice('Feedback Master').click();
    await expect(page.getByTestId('project-status')).toContainText('Master View');
    await expect(choice('Feedback Master')).toBeChecked();
    await expect(choice('Master View')).not.toBeChecked();
    await expect(marked('Master View')).toHaveAttribute('aria-pressed', 'true');
    await choice('Slide View').click();
    // The new question slide is the one selected, so Slide View shows its Form View.
    await expect(page.getByTestId('question-form')).toBeVisible();
    await expect(choice('Slide View')).toBeChecked();
    await expect(marked('Slide View')).toHaveAttribute('aria-pressed', 'true');

    // From the feedback master to the Overview, and to Master View.
    await choice('Feedback Master').click();
    await expect(choice('Feedback Master')).toBeChecked();
    await choice('Overview').click();
    await expect(page.getByTestId('overview')).toBeVisible();
    await expect(choice('Overview')).toBeChecked();
    await expect(marked('Overview')).toHaveAttribute('aria-pressed', 'true');
    await choice('Master View').click();
    await expect(choice('Master View')).toBeChecked();
    await expect(choice('Feedback Master')).not.toBeChecked();
    await expect(marked('Master View')).toHaveAttribute('aria-pressed', 'true');

    // The title bar's choice is reflected on the tab.
    await marked('Slide View').click();
    await expect(choice('Slide View')).toBeChecked();
  } finally {
    await app.close();
  }
});

test('Zoom to Fit and Zoom to 100% on the View tab set the zoom as the stage toolbar does', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    await viewTab(page);
    const fit = page.getByRole('button', { name: 'Zoom to Fit', exact: true });
    const actual = page.getByRole('button', { name: 'Zoom to 100%', exact: true });
    await expect(fit).toHaveAttribute('aria-pressed', 'true');

    await actual.click();
    await expect(page.getByTestId('zoom-level')).toHaveText('100%');
    await expect(actual).toHaveAttribute('aria-pressed', 'true');
    await expect(fit).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: '100%', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await fit.click();
    await expect(fit).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: 'Fit', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  } finally {
    await app.close();
  }
});
