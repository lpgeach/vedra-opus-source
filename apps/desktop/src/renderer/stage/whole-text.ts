import type { RichText } from '@eloquent/model';
import { Editor } from '@tiptap/core';
import { richTextExtensions } from './textExtensions';

let hidden: Editor | null = null;
let loaded: RichText | null = null;

/**
 * An editor that is never shown, holding `doc` with all of it selected. It
 * lets the ribbon format a whole text box that is selected but not being
 * edited: run a command on it, then save `getJSON()` to the object.
 */
export function wholeTextEditor(doc: RichText): Editor {
  hidden ??= new Editor({
    element: document.createElement('div'),
    extensions: richTextExtensions(),
  });
  if (loaded !== doc) {
    hidden.commands.setContent(doc, false);
    loaded = doc;
  }
  hidden.commands.selectAll();
  return hidden;
}

/** Call after saving the hidden editor's content, so the next read reloads the stored document. */
export function forgetWholeText(): void {
  loaded = null;
}
