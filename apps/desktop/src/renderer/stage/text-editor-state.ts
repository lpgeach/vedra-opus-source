import type { Editor } from '@tiptap/core';

let current: Editor | null = null;
const listeners = new Set<() => void>();
/** Goes up whenever the active editor, its content or its selection changes. */
let version = 0;

export function setActiveTextEditor(editor: Editor | null): void {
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
