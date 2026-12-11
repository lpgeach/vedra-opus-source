/**
 * Text formatting as a look (format 52): what the Format Painter and named styles copy from a
 * text box's words. The first run's font, size, colour and marks, and the first paragraph's
 * alignment and spacing, applied to the whole of another box's text.
 */
import type { RichText, RichTextNode, TextLook } from './schema';

const BOLD = new Set(['bold', 'strong']);
const ITALIC = new Set(['italic', 'em']);

function firstText(node: RichText | RichTextNode): RichTextNode | null {
  if (node.type === 'text') return node;
  for (const child of node.content ?? []) {
    const found = firstText(child);
    if (found) return found;
  }
  return null;
}

function firstParagraph(node: RichText | RichTextNode): RichTextNode | null {
  if (node.type === 'paragraph') return node;
  for (const child of node.content ?? []) {
    const found = firstParagraph(child);
    if (found) return found;
  }
  return null;
}

const hasMark = (node: RichTextNode, types: ReadonlySet<string>): boolean =>
  (node.marks ?? []).some((mark) => types.has(mark.type));

const textStyleOf = (node: RichTextNode): Record<string, unknown> =>
  (node.marks ?? []).find((mark) => mark.type === 'textStyle')?.attrs ?? {};

/**
 * The formatting of a text box's first run and first paragraph, or null when there is no text
 * to read a look from.
 */
export function textLookOf(text: RichText | null): TextLook | null {
  if (!text) return null;
  const run = firstText(text);
  if (!run) return null;
  const style = textStyleOf(run);
  const look: TextLook = {
    bold: hasMark(run, BOLD),
    italic: hasMark(run, ITALIC),
    underline: hasMark(run, new Set(['underline'])),
    strike: hasMark(run, new Set(['strike'])),
  };
  if (typeof style['fontFamily'] === 'string') look.fontFamily = style['fontFamily'];
  if (typeof style['fontSize'] === 'string' || typeof style['fontSize'] === 'number') {
    look.fontSize = style['fontSize'];
  }
  // Tiptap writes every attribute, so an unset colour is null; an imported run may hold any CSS
  // colour ("rgb(...)", "currentColor"), which the renderer takes as it is.
  if (typeof style['color'] === 'string' && style['color'] !== '') look.color = style['color'];
  const paragraph = firstParagraph(text);
  const attrs = paragraph?.attrs ?? {};
  if (typeof attrs['textAlign'] === 'string') {
    look.align = attrs['textAlign'] as TextLook['align'];
  }
  if (typeof attrs['lineHeight'] === 'string' || typeof attrs['lineHeight'] === 'number') {
    look.lineHeight = attrs['lineHeight'];
  }
  if (typeof attrs['spaceBefore'] === 'number') look.spaceBefore = attrs['spaceBefore'];
  if (typeof attrs['spaceAfter'] === 'number') look.spaceAfter = attrs['spaceAfter'];
  return look;
}

function setMark(marks: RichTextNode['marks'], types: ReadonlySet<string>, on: boolean) {
  const present = (marks ?? []).some((mark) => types.has(mark.type));
  if (present === on) return marks;
  const kept = (marks ?? []).filter((mark) => !types.has(mark.type));
  if (on) kept.push({ type: [...types][0]! });
  return kept;
}

function withTextStyle(marks: RichTextNode['marks'], look: TextLook) {
  const wanted: Record<string, unknown> = {};
  if (look.fontFamily !== undefined) wanted['fontFamily'] = look.fontFamily;
  if (look.fontSize !== undefined) wanted['fontSize'] = look.fontSize;
  if (look.color !== undefined) wanted['color'] = look.color;
  if (look.lineHeight !== undefined) wanted['lineHeight'] = look.lineHeight;
  if (Object.keys(wanted).length === 0) return marks;
  const existing = (marks ?? []).find((mark) => mark.type === 'textStyle');
  const others = (marks ?? []).filter((mark) => mark.type !== 'textStyle');
  const attrs = { ...(existing?.attrs ?? {}), ...wanted };
  return [...others, { type: 'textStyle', attrs }];
}

function applyToNode(node: RichTextNode, look: TextLook): RichTextNode {
  let next: RichTextNode = node;
  if (node.type === 'text') {
    let marks = node.marks;
    if (look.bold !== undefined) marks = setMark(marks, BOLD, look.bold);
    if (look.italic !== undefined) marks = setMark(marks, ITALIC, look.italic);
    if (look.underline !== undefined)
      marks = setMark(marks, new Set(['underline']), look.underline);
    if (look.strike !== undefined) marks = setMark(marks, new Set(['strike']), look.strike);
    marks = withTextStyle(marks, look);
    next = { ...node, marks };
  }
  if (node.type === 'paragraph') {
    const changes: Record<string, unknown> = {};
    if (look.align !== undefined) changes['textAlign'] = look.align;
    if (look.lineHeight !== undefined) changes['lineHeight'] = look.lineHeight;
    if (look.spaceBefore !== undefined) changes['spaceBefore'] = look.spaceBefore;
    if (look.spaceAfter !== undefined) changes['spaceAfter'] = look.spaceAfter;
    if (Object.keys(changes).length > 0) {
      next = { ...next, attrs: { ...(node.attrs ?? {}), ...changes } };
    }
  }
  if (node.content) {
    next = { ...next, content: node.content.map((child) => applyToNode(child, look)) };
  }
  return next;
}

/** The text with `look` applied to every run and paragraph (null stays null: no words to set). */
export function applyTextLook(text: RichText | null, look: TextLook): RichText | null {
  if (!text) return null;
  return applyToNode(text as RichTextNode, look) as RichText;
}
