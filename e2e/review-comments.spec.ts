import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { answerDialogs, launchApp } from './launch';

/**
 * B41 part B (docs/briefs/B41b-review-comments.md): a review copy published with its comment
 * tools; reviewers' comments imported once each, on their slides; resolved and deleted.
 */
test('a review copy, and its comments brought back into the course', async () => {
  test.setTimeout(90_000);
  const work = mkdtempSync(join(tmpdir(), 'vedraopus-review-'));
  const out = join(work, 'out');
  mkdirSync(out);
  const file = join(work, 'comments.json');
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { open: [[out], [file], [file]], message: [1, 1] });
    await page.getByRole('button', { name: 'New Project', exact: true }).click();
    await page.getByTestId('project-title').fill('Reviewed');

    // Published as a review copy: the web course, with the comment tools turned on.
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const dialog = page.getByTestId('publish-dialog');
    await dialog
      .getByLabel('Publish to')
      .selectOption({ label: 'Review copy (web, with comments)' });
    await dialog.getByRole('button', { name: 'Choose folder…' }).click();
    await dialog.getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(page.getByTestId('publish-result')).toBeVisible();
    const folder = readdirSync(out)[0]!;
    expect(readFileSync(join(out, folder, 'index.html'), 'utf8')).toContain('review: true');
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();

    // A reviewer's file: a comment on this slide, and one on a slide since deleted.
    await page.getByRole('button', { name: 'Overview', exact: true }).click();
    const slideId = (await page
      .getByTestId('overview')
      .locator('[data-card-slide]')
      .first()
      .getAttribute('data-card-slide'))!;
    await page.getByRole('button', { name: 'Slide View', exact: true }).click();
    const comment = (id: string, slide: string, slideTitle: string, text: string) => ({
      id,
      slide,
      slideTitle,
      author: 'Sam',
      text,
      at: '2026-11-29T12:00:00.000Z',
      time: 1.5,
    });
    writeFileSync(
      file,
      JSON.stringify({
        kind: 'vedraopus-review-comments',
        version: 1,
        course: { id: 'project_x', title: 'Reviewed' },
        comments: [
          comment('c_first', slideId, 'Untitled Slide', 'Add a full stop.'),
          comment('c_gone', 'slide_deleted', 'An old slide', 'This slide is too long.'),
        ],
      }),
    );

    // Imported: the Comments tab opens on this slide's comment, with the deleted slide's below.
    await page.getByTestId('file-button').click();
    await page
      .getByTestId('file-panel')
      .getByRole('button', { name: 'Import Review Comments…' })
      .click();
    const panel = page.getByTestId('comments-panel');
    await expect(page.getByRole('tab', { name: 'Comments' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    const items = panel.getByTestId('review-comment');
    await expect(items).toHaveCount(2);
    await expect(items.first()).toContainText('Add a full stop.');
    await expect(
      panel.getByRole('region', { name: 'Slides no longer in the course' }),
    ).toContainText('An old slide');

    // The same file again adds nothing.
    await page.getByTestId('file-button').click();
    await page
      .getByTestId('file-panel')
      .getByRole('button', { name: 'Import Review Comments…' })
      .click();
    await expect(items).toHaveCount(2);

    // Resolve, Reopen and Delete, each one undo step.
    await items.first().getByRole('button', { name: 'Resolve' }).click();
    await expect(items.first()).toHaveAttribute('data-resolved', 'true');
    await items.first().getByRole('button', { name: 'Reopen' }).click();
    await expect(items.first()).not.toHaveAttribute('data-resolved', 'true');
    await items.first().getByRole('button', { name: 'Delete' }).click();
    await expect(items).toHaveCount(1);
    await page.getByTestId('title-bar').getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(items).toHaveCount(2);
  } finally {
    await app.close();
  }
});
