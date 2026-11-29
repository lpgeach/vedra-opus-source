/**
 * Named styles (docs/briefs/B39-named-styles.md): added, renamed, removed, and chosen for the
 * kinds of new objects. Objects are not linked to a style, so none of these changes an object.
 */
import { STYLED_KINDS, styleSchema } from '../schema';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import { assertIdsAreNew, assertValid, insertionIndex } from './util';

export const styleCommands: Pick<
  CommandHandlers,
  'style.add' | 'style.rename' | 'style.remove' | 'style.setDefault'
> = {
  'style.add': (draft, { style, index }) => {
    assertValid(styleSchema, style, 'style');
    assertIdsAreNew(draft, [style.id]);
    if (draft.styles.some((each) => each.id === style.id)) {
      throw new CommandError(`A style "${style.id}" already exists`);
    }
    if (draft.styles.length >= 200) throw new CommandError('A course keeps at most 200 styles');
    draft.styles.splice(insertionIndex(index, draft.styles.length), 0, style);
  },

  'style.rename': (draft, { styleId, name }) => {
    const style = draft.styles.find((each) => each.id === styleId);
    if (!style) throw new CommandError(`No style "${styleId}"`);
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 100) throw new CommandError('A style needs a name');
    style.name = trimmed;
  },

  'style.remove': (draft, { styleId }) => {
    const index = draft.styles.findIndex((each) => each.id === styleId);
    if (index < 0) throw new CommandError(`No style "${styleId}"`);
    draft.styles.splice(index, 1);
    // New objects no longer start with it.
    for (const kind of STYLED_KINDS) {
      if (draft.defaultStyles[kind] === styleId) draft.defaultStyles[kind] = null;
    }
  },

  'style.setDefault': (draft, { kind, styleId }) => {
    if (styleId !== null && !draft.styles.some((each) => each.id === styleId)) {
      throw new CommandError(`No style "${styleId}"`);
    }
    draft.defaultStyles[kind] = styleId;
  },
};
