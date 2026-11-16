import type { Editor } from '@tiptap/core';

let current: Editor | null = null;
const listeners = new Set<() => void>();

export function setActiveTextEditor(editor: Editor | null): void {
  if (current === editor) return;
  current = editor;
  for (const listener of listeners) listener();
}

export function getActiveTextEditor(): Editor | null {
  return current;
}

export function subscribeActiveTextEditor(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
