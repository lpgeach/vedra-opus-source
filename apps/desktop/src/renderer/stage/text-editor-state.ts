import type { Editor } from '@tiptap/core';

let current: Editor | null = null;
const listeners = new Set<() => void>();
/** Goes up whenever the active editor, its content or its selection changes. */
let version = 0;

/**
 * Formatting asked for before the editor existed, for the edit about to start.
 * It is applied to each editor that opens for that edit, once: in development
 * React (and the editor library with it) opens an editor, throws it away and
 * opens another, possibly a little later. It is forgotten when the edit ends.
 */
let pending: ((editor: Editor) => void) | null = null;
let appliedTo = new WeakSet<Editor>();

/** Run `change` on the text editor as soon as one opens (it is about to). */
export function whenTextEditorOpens(change: (editor: Editor) => void): void {
  pending = change;
  appliedTo = new WeakSet();
}

/** The edit has ended: nothing is waiting any more. */
export function forgetPendingTextFormat(): void {
  pending = null;
}

export function setActiveTextEditor(editor: Editor | null): void {
  if (editor && pending && !appliedTo.has(editor)) {
    appliedTo.add(editor);
    const change = pending;
    // After the editor has placed its caret: moving the caret would drop the formatting.
    queueMicrotask(() => {
      if (!editor.isDestroyed) change(editor);
    });
  }
  // Called on every transaction too: the editor is the same object, but what
  // the ribbon shows about it (bold on or off, font size) may have changed.
  current = editor;
  version += 1;
  for (const listener of listeners) listener();
}

export function getActiveTextEditor(): Editor | null {
  return current;
}

export function subscribeActiveTextEditor(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getTextEditorVersion(): number {
  return version;
}
