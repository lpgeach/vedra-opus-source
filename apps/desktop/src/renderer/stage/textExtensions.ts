import { TextStyle } from '@tiptap/extension-text-style';
import Paragraph from '@tiptap/extension-paragraph';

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
