// Named imports only: in TipTap 3 some packages' default export is another extension
// (`@tiptap/extension-font-family`'s is the TextStyle kit).
import { Color } from '@tiptap/extension-color';
import { FontFamily } from '@tiptap/extension-font-family';
import { Link } from '@tiptap/extension-link';
import { TextAlign } from '@tiptap/extension-text-align';
import { Underline } from '@tiptap/extension-underline';
import { StarterKit } from '@tiptap/starter-kit';
import { TextStyle } from '@tiptap/extension-text-style';
import { Paragraph } from '@tiptap/extension-paragraph';
import { BulletList, OrderedList } from '@tiptap/extension-list';

/** Extend TextStyle to carry font size and line height in marks' attrs. */
export const TextStyleExtended = TextStyle.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      fontSize: {
        default: null,
        parseHTML: (element) => element.style.fontSize || null,
        renderHTML: (attributes) =>
          attributes.fontSize ? { style: `font-size: ${attributes.fontSize}` } : {},
      },
      lineHeight: {
        default: null,
        parseHTML: (element) => element.style.lineHeight || null,
        renderHTML: (attributes) =>
          attributes.lineHeight ? { style: `line-height: ${attributes.lineHeight}` } : {},
      },
    };
  },
});

/** Paragraph with alignment/spacing/line-height attributes compatible with our serializer. */
export const ParagraphExtended = Paragraph.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      textAlign: {
        default: null,
        parseHTML: (element) => element.style.textAlign || null,
        renderHTML: (attributes) =>
          attributes.textAlign ? { style: `text-align: ${attributes.textAlign}` } : {},
      },
      lineHeight: {
        default: null,
        parseHTML: (element) => element.style.lineHeight || null,
        renderHTML: (attributes) =>
          attributes.lineHeight ? { style: `line-height: ${attributes.lineHeight}` } : {},
      },
      spaceBefore: {
        default: null,
        parseHTML: () => null,
        renderHTML: (attributes) =>
          typeof attributes.spaceBefore === 'number'
            ? { style: `margin-top: ${attributes.spaceBefore}px` }
            : {},
      },
      spaceAfter: {
        default: null,
        parseHTML: () => null,
        renderHTML: (attributes) =>
          typeof attributes.spaceAfter === 'number'
            ? { style: `margin-bottom: ${attributes.spaceAfter}px` }
            : {},
      },
    };
  },
});

/**
 * A list's bullets or numbers in a colour of their own (B54, a tester's report: "Can't change
 * the color of the bullet points or numbered list"). Kept as the list's `markerColor` and drawn
 * through `--vo-marker-color`, which `li::marker` reads (index.css, player.css).
 */
const markerColor = {
  markerColor: {
    default: null,
    parseHTML: (element: HTMLElement) =>
      element.style.getPropertyValue('--vo-marker-color') || null,
    renderHTML: (attributes: Record<string, unknown>) =>
      typeof attributes['markerColor'] === 'string'
        ? { style: `--vo-marker-color: ${attributes['markerColor']}` }
        : {},
  },
};
export const BulletListExtended = BulletList.extend({
  addAttributes() {
    return { ...this.parent?.(), ...markerColor };
  },
});
export const OrderedListExtended = OrderedList.extend({
  addAttributes() {
    return { ...this.parent?.(), ...markerColor };
  },
});

/**
 * Every extension rich text uses. The on-stage editor and the hidden editor
 * that formats a whole box (`whole-text.ts`) must agree, so both take it from here.
 */
export function richTextExtensions() {
  return [
    StarterKit.configure({
      paragraph: false,
      heading: false,
      code: false,
      codeBlock: false,
      blockquote: false,
      horizontalRule: false,
      // TipTap 3's kit also brings these. Link and Underline are added below with our own
      // settings; a trailing paragraph and the list keys would change documents and keys
      // from what authors had with TipTap 2.
      link: false,
      underline: false,
      trailingNode: false,
      listKeymap: false,
      // Added below, with their markers' colour (B54).
      bulletList: false,
      orderedList: false,
    }),
    ParagraphExtended,
    BulletListExtended,
    OrderedListExtended,
    Underline,
    TextStyleExtended,
    Color,
    FontFamily,
    Link.configure({ openOnClick: false, autolink: true, linkOnPaste: true }),
    TextAlign.configure({ types: ['paragraph'] }),
  ];
}
