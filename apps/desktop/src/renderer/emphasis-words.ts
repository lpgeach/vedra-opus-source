/** The emphasis kinds in words (B38), for the Animations tab, the timeline and triggers. */
import type { Emphasis, EmphasisKind, SceneObject } from '@vedraopus/model';

export const EMPHASIS_WORDS: Record<EmphasisKind, string> = {
  pulse: 'Pulse',
  wobble: 'Wobble',
  grow: 'Grow and Shrink',
  spin: 'Spin',
  flash: 'Colour Flash',
};

/** An object's emphasis by name: its kind, numbered when the object has two of that kind. */
export function emphasisName(object: SceneObject, emphasis: Emphasis): string {
  const same = object.animations.emphasis.filter((each) => each.kind === emphasis.kind);
  const word = EMPHASIS_WORDS[emphasis.kind];
  return same.length > 1 ? `${word} ${same.indexOf(emphasis) + 1}` : word;
}
