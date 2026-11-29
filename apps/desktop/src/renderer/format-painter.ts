import { useSyncExternalStore } from 'react';
import { changesForLook, lookOf } from '@vedraopus/model';
import type { Animations, SceneObject, StyleLook } from '@vedraopus/model';

/** An object's look (shared with named styles, B39), or the Animation Painter's copy. */
interface CopiedFormat extends StyleLook {
  /** The Animation Painter's copy (B17): an object's entrance and exit. */
  animations?: Pick<Animations, 'entrance' | 'exit'>;
}

let copied: CopiedFormat | null = null;
let armed = false;
let locked = false;
let snapshot = { copied: false, armed: false, locked: false, animations: false };
const listeners = new Set<() => void>();

function emit(): void {
  snapshot = { copied: copied !== null, armed, locked, animations: armed && !!copied?.animations };
  for (const l of listeners) l();
}

export function subscribeFormatPainter(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function getFormatPainterState(): {
  copied: boolean;
  armed: boolean;
  locked: boolean;
  /** Armed with animations (the Animation Painter), not formatting. */
  animations: boolean;
} {
  return snapshot;
}

/**
 * The Animation Painter (B17): copy an object's entrance and exit, to put on the next object
 * clicked; `lock` (a double-click) keeps it on until Escape, as the Format Painter does.
 */
export function pickAnimations(object: SceneObject, lock = false): void {
  const { entrance, exit } = object.animations;
  copied = { animations: structuredClone({ entrance, exit }) };
  armed = true;
  locked = lock;
  emit();
}

export function useFormatPainter() {
  return useSyncExternalStore(subscribeFormatPainter, getFormatPainterState, getFormatPainterState);
}

/** Whether the painter can copy formatting from this kind of object. */
export function canPickFormat(object: SceneObject | undefined): boolean {
  return (
    object?.type === 'shape' ||
    object?.type === 'button' ||
    object?.type === 'image' ||
    object?.type === 'text'
  );
}

export function pickFormat(object: SceneObject, lock = false): void {
  const look = lookOf(object);
  if (!look) return;
  copied = look;
  armed = true;
  locked = lock;
  emit();
}

export function cancelFormatPainter(): void {
  armed = false;
  locked = false;
  emit();
}

export function clearFormatPainter(): void {
  copied = null;
  armed = false;
  locked = false;
  emit();
}

/**
 * Returns the changes to apply to `object`, or null if nothing copied applies
 * to its kind. A single-use painter stays armed until it lands on something it
 * can format, so a click on an unsuitable object does not waste it.
 */
export function consumeFormatFor(object: SceneObject): Record<string, unknown> | null {
  if (!armed || !copied) return null;
  let changes: Record<string, unknown> | null = null;
  if (copied.animations) {
    changes = { animations: { ...object.animations, ...structuredClone(copied.animations) } };
  } else {
    const props = changesForLook(object, copied);
    if (props) changes = { props };
  }
  if (changes && !locked) armed = false;
  emit();
  return changes;
}
