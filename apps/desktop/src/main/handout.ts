/**
 * The handout as PDF (docs/briefs/P11.3-video-and-handout.md, part A): the
 * editor's window printed, which shows only the handout when printed.
 */
import { dialog } from 'electron';
import type { BrowserWindow } from 'electron';
import { writeFile } from 'node:fs/promises';
import { extname } from 'node:path';

/** Page numbers at the foot of each page, in the page's own small type. */
const FOOTER =
  '<div style="font-size:8px;width:100%;text-align:center;color:#555"><span class="pageNumber"></span> / <span class="totalPages"></span></div>';

/** A title made safe to suggest as a file name. */
const safeName = (title: string) =>
  [...title]
    .map((char) => ('<>:"/\\|?*'.includes(char) || char.charCodeAt(0) < 32 ? ' ' : char))
    .join('')
    .trim()
    .slice(0, 100) || 'Handout';

/** Ask where to save, and print the window there as A4; the path, or null when cancelled. */
export async function exportHandout(
  window: BrowserWindow | undefined,
  defaultName: string,
): Promise<string | null> {
  if (!window) return null;
  const chosen = await dialog.showSaveDialog(window, {
    title: 'Export Handout',
    defaultPath: `${safeName(defaultName)} handout.pdf`,
    filters: [{ name: 'PDF', extensions: ['pdf'] }],
  });
  if (chosen.canceled || !chosen.filePath) return null;
  const target =
    extname(chosen.filePath).toLowerCase() === '.pdf' ? chosen.filePath : `${chosen.filePath}.pdf`;
  const pdf = await window.webContents.printToPDF({
    pageSize: 'A4',
    printBackground: true,
    margins: { top: 0.5, bottom: 0.6, left: 0.5, right: 0.5 },
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: FOOTER,
    generateTaggedPDF: true,
  });
  await writeFile(target, pdf);
  return target;
}
