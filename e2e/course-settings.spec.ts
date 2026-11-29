import { expect, test } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B21 (docs/briefs/B21-course-settings.md): Course Settings as a page, with the Tracking and
 * Player settings saved as from their windows, marks, totals, Find a setting and a way back.
 */

async function chooseMenuItem(app: ElectronApplication, id: string): Promise<void> {
  await app.evaluate(({ Menu }, menuId) => {
    Menu.getApplicationMenu()!.getMenuItemById(menuId)!.click();
  }, id);
}

const ribbon = (page: Page) => page.getByTestId('ribbon');

async function openCourseSettings(page: Page): Promise<void> {
  await ribbon(page).getByRole('tab', { name: 'Design', exact: true }).click();
  await ribbon(page).getByRole('button', { name: 'Course Settings', exact: true }).click();
  await expect(page.getByTestId('course-settings')).toBeVisible();
}

test('Course Settings: totals, tracking and player saved as from their windows, marks, find, and back', async () => {
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { message: [1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await openCourseSettings(page);
    const settings = page.getByTestId('course-settings');
    const sections = settings.getByRole('navigation', { name: 'Course settings sections' });
    const section = (name: string) => sections.getByRole('button', { name, exact: true });

    // Totals, following the course as it changes and as changes are undone.
    const total = (name: string) =>
      settings.getByTestId('course-totals').locator('div').filter({ hasText: name }).locator('dd');
    await expect(total('Slides')).toHaveText('1');
    await expect(total('Objects')).toHaveText('0');
    await expect(total('Questions')).toHaveText('0');
    await chooseMenuItem(app, 'insert.newSlide');
    await expect(total('Slides')).toHaveText('2');
    await chooseMenuItem(app, 'edit.undo');
    await expect(total('Slides')).toHaveText('1');

    // The course's title, renamed here, is the title bar's.
    const courseTitle = settings.getByRole('textbox', { name: 'Course title' });
    await courseTitle.fill('Settings Course');
    await courseTitle.press('Enter');
    await expect(page.getByTestId('project-title')).toHaveValue('Settings Course');

    // Tracking: a course completed only by a trigger, with none, needs attention.
    await section('Tracking').click();
    await expect(section('Tracking')).toHaveAttribute('aria-current', 'page');
    await expect(settings.getByTestId('course-mark-tracking')).toHaveCount(0);
    await settings.getByRole('radio', { name: 'Only when a trigger completes it' }).check();
    await settings.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(settings.getByTestId('course-mark-tracking')).toBeVisible();
    await expect(section('Tracking')).toHaveAccessibleDescription('needs attention');
    await expect(settings.getByRole('status')).toContainText('no trigger completes it');

    // The Tracking window shows the same, and its change shows here: the mark goes.
    await ribbon(page).getByRole('button', { name: 'Tracking', exact: true }).click();
    const trackingWindow = page.getByTestId('tracking-dialog');
    await expect(
      trackingWindow.getByRole('radio', { name: 'Only when a trigger completes it' }),
    ).toBeChecked();
    await trackingWindow.getByRole('radio', { name: 'Every slide has been seen' }).check();
    await trackingWindow.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(trackingWindow).toBeHidden();
    await expect(settings.getByTestId('course-mark-tracking')).toHaveCount(0);
    await expect(settings.getByRole('radio', { name: 'Every slide has been seen' })).toBeChecked();

    // Player: a change here is the Player window's.
    await section('Player').click();
    const titleShown = settings.getByRole('checkbox', { name: 'Course title' });
    const before = await titleShown.isChecked();
    await titleShown.setChecked(!before);
    await ribbon(page).getByRole('button', { name: 'Player…', exact: true }).click();
    const playerWindow = page.getByTestId('player-dialog');
    await expect(playerWindow.getByRole('checkbox', { name: 'Course title' })).toBeChecked({
      checked: !before,
    });
    await playerWindow.getByRole('button', { name: 'Close', exact: true }).click();

    // Find a setting.
    const find = settings.getByRole('searchbox', { name: 'Find a setting' });
    await find.fill('seek bar');
    await expect(sections.getByRole('listitem')).toHaveCount(1);
    await expect(section('Player')).toHaveAttribute('aria-current', 'page');
    await find.fill('resume');
    await expect(section('Tracking')).toHaveAttribute('aria-current', 'page');
    await expect(page.getByTestId('course-section-tracking')).toBeVisible();
    await find.fill('nothing like this');
    await expect(settings.getByText('No setting matches.')).toBeVisible();
    await find.fill('');
    await expect(sections.getByRole('listitem')).toHaveCount(6);

    // Back to the slides: the button, and Escape.
    await settings.getByRole('button', { name: 'Back to Slides' }).click();
    await expect(settings).toBeHidden();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
    await openCourseSettings(page);
    await section('Overview').focus();
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
    await expect(page.getByTestId('stage-canvas')).toBeVisible();
  } finally {
    await app.close();
  }
});
