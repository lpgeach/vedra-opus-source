/**
 * The course's script as a Word document (docs/briefs/B41-script-data-review.md, part A): a
 * table, a row a slide: its number, title and scene; its words on screen; its notes.
 */
import { escapeXml, writeWordDocument } from './translation-document';

export interface ScriptDocumentRow {
  number: number;
  title: string;
  scene: string;
  onScreen: string[];
  notes: string;
}

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const run = (text: string, props = '') =>
  `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${escapeXml(text)}</w:t></w:r>`;
const paragraph = (runs: string) => `<w:p>${runs}</w:p>`;
const cell = (width: number, paragraphs: string) =>
  `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/></w:tcPr>${paragraphs || '<w:p/>'}</w:tc>`;
const COLUMNS = [3200, 5300, 6300];
const BOLD = '<w:b/>';
const GREY = '<w:color w:val="666666"/><w:sz w:val="16"/>';

/** The document.xml of a script. */
export function scriptDocumentXml(title: string, rows: readonly ScriptDocumentRow[]): string {
  const header = `<w:tr><w:trPr><w:tblHeader/></w:trPr>${['Slide', 'On screen', 'Notes (script)']
    .map((text, index) => cell(COLUMNS[index]!, paragraph(run(text, BOLD))))
    .join('')}</w:tr>`;
  const body = rows
    .map((row) => {
      const slide =
        paragraph(run(`${row.number}. ${row.title || 'Untitled slide'}`, BOLD)) +
        paragraph(run(row.scene, GREY));
      const screen = row.onScreen.map((words) => paragraph(run(words))).join('');
      const notes = row.notes
        .split('\n')
        .map((line) => paragraph(run(line)))
        .join('');
      return `<w:tr>${cell(COLUMNS[0]!, slide)}${cell(COLUMNS[1]!, screen)}${cell(COLUMNS[2]!, notes)}</w:tr>`;
    })
    .join('');
  const border = (side: string) =>
    `<w:${side} w:val="single" w:sz="4" w:space="0" w:color="999999"/>`;
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    `<w:document xmlns:w="${W}"><w:body>`,
    paragraph(run(title, '<w:b/><w:sz w:val="32"/>')),
    paragraph(run(`Script: ${rows.length} ${rows.length === 1 ? 'slide' : 'slides'}.`)),
    `<w:tbl><w:tblPr><w:tblW w:w="${COLUMNS.reduce((a, b) => a + b)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(border).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${COLUMNS.map((width) => `<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid>${header}${body}</w:tbl>`,
    '<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr>',
    '</w:body></w:document>',
  ].join('');
}

/** Write the script to `path`. */
export async function writeScriptDocument(
  path: string,
  title: string,
  rows: readonly ScriptDocumentRow[],
): Promise<void> {
  await writeWordDocument(path, scriptDocumentXml(title, rows));
}
