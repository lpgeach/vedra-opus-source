import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import yauzl from 'yauzl';
import { answerDialogs, launchApp } from './launch';

/**
 * B41 part A (docs/briefs/B41-script-data-review.md): Export Script… writes a Word document of
 * the course's words and notes; Export Course Data… a spreadsheet of its slides, objects,
 * triggers and variables.
 */

/** The text of one entry of a zip (a .docx). */
function entryText(path: string, name: string): Promise<string> {
  return new Promise((resolve, reject) => {
    yauzl.open(path, { lazyEntries: true }, (error, zip) => {
      if (error || !zip) return reject(error);
      zip.on('entry', (entry: yauzl.Entry) => {
        if (entry.fileName !== name) return zip.readEntry();
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError || !stream) return reject(streamError);
          const chunks: Buffer[] = [];
          stream.on('data', (chunk: Buffer) => chunks.push(chunk));
          stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
        });
      });
      zip.on('end', () => reject(new Error(`${name} is not in ${path}`)));
      zip.readEntry();
    });
  });
}

async function chooseFromFilePanel(page: Page, name: string): Promise<void> {
  await page.getByTestId('file-button').click();
  await page.getByTestId('file-panel').getByRole('button', { name, exact: true }).click();
}

test('the script and the course data, exported from the File panel', async () => {
  const work = mkdtempSync(join(tmpdir(), 'vedraopus-export-'));
  const script = join(work, 'script.docx');
  const data = join(work, 'data');
  const { app, page } = await launchApp();
  try {
    await answerDialogs(app, { save: [script, data], message: [1] });
    await page.getByRole('button', { name: 'Explore the Demo Course' }).click();
    const firstTitle = (await page
      .getByTestId('slide-list')
      .locator('.slide-item .slide-name')
      .first()
      .textContent())!;

    await chooseFromFilePanel(page, 'Export Script…');
    await expect
      .poll(() => entryText(script, 'word/document.xml').catch(() => ''))
      .toContain('Notes (script)');
    const document = await entryText(script, 'word/document.xml');
    expect(document).toContain(`1. ${firstTitle}`);

    // The extension is added when the chosen name has none.
    await chooseFromFilePanel(page, 'Export Course Data…');
    await expect.poll(() => existsSync(`${data}.csv`), { timeout: 5000 }).toBe(true);
    const csv = readFileSync(`${data}.csv`, 'utf8');
    expect(csv.startsWith('\uFEFFType,Scene,Slide number,Slide,')).toBe(true);
    const types = new Set(
      csv
        .split('\r\n')
        .slice(1, -1)
        .map((line) => line.split(',')[0]),
    );
    expect([...types].sort()).toEqual(['Object', 'Slide', 'Trigger', 'Variable']);
  } finally {
    await app.close();
  }
});
