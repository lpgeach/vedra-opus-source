/**
 * PROVISIONAL text rendering, until P2.4 brings the real rich-text
 * serializer. It draws a document's plain text in the theme's body font so
 * that text boxes, shape text and button labels are visible. Formatting marks
 * are ignored. P2.4 replaces `renderTextBlock`; nothing else should depend on
 * how it draws.
 */
import type { RichText, RichTextNode } from '@eloquent/model';
import type { RenderContext } from './context';
import { h, px } from './node';
import type { RenderNode } from './node';

function plainText(node: RichTextNode): string {
  if (node.type === 'hardBreak') return '\n';
  return (node.text ?? '') + (node.content ?? []).map(plainText).join('');
}

/** The document's text, one string per block. */
export function plainParagraphs(doc: RichText): string[] {
  return doc.content.map(plainText);
}

export interface TextBlockOptions {
  /** Space kept clear inside the box, in pixels. */
  padding: number;
  /** Centred both ways (shapes, buttons) or from the top-left (text boxes). */
  align: 'center' | 'start';
}

/** A box-filling text layer, or nothing if the document has no text at all. */
export function renderTextBlock(
  doc: RichText,
  context: RenderContext,
  { padding, align }: TextBlockOptions,
): RenderNode | null {
  const paragraphs = plainParagraphs(doc);
  if (paragraphs.every((paragraph) => paragraph === '')) return null;
  return h(
    'div',
    {
      attrs: { class: 'elo-text' },
      style: {
        position: 'absolute',
        inset: '0',
        'box-sizing': 'border-box',
        padding: px(padding),
        display: 'flex',
        'flex-direction': 'column',
        'justify-content': align === 'center' ? 'center' : 'flex-start',
        'text-align': align === 'center' ? 'center' : 'start',
        overflow: 'hidden',
        'font-family': `'${context.theme.fonts.body.replace(/['\\]/g, '')}', sans-serif`,
        'font-size': '18px',
        'line-height': '1.3',
        color: context.theme.colors.text,
        'white-space': 'pre-wrap',
        'overflow-wrap': 'break-word',
      },
    },
    // A paragraph with no text still takes a line, as a blank line does.
    paragraphs.map((paragraph) => h('p', { style: { margin: '0' } }, [paragraph || '\u00a0'])),
  );
}
