/**
 * Named styles (docs/briefs/B39-named-styles.md): added, renamed, removed, and chosen for the
 * kinds of new objects. Linked since B57: objects follow a style, so changing its look changes
 * them, and removing it leaves them as they are, following none.
 */
import { allLayers } from '../find';
import { STYLED_KINDS, styleLookSchema, styleSchema } from '../schema';
import { styledChanges, styledStates } from '../styles';
import { forEachObject } from '../traverse';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import { assertIdsAreNew, assertValid, insertionIndex } from './util';

export const styleCommands: Pick<
  CommandHandlers,
  'style.add' | 'style.rename' | 'style.remove' | 'style.setDefault' | 'style.update'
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
    // Its objects keep their look, and follow no style.
    for (const { layer } of allLayers(draft)) {
      forEachObject(layer.objects, (object) => {
        if (object.style?.id === styleId) delete object.style;
      });
    }
    // New objects no longer start with it.
    for (const kind of STYLED_KINDS) {
      if (draft.defaultStyles[kind] === styleId) draft.defaultStyles[kind] = null;
    }
  },

  'style.update': (draft, { styleId, look }) => {
    const style = draft.styles.find((each) => each.id === styleId);
    if (!style) throw new CommandError(`No style "${styleId}"`);
    assertValid(styleLookSchema, look, 'style look');
    style.look = look;
    for (const { layer } of allLayers(draft)) {
      forEachObject(layer.objects, (object) => {
        if (object.style?.id !== styleId || object.type === 'group') return;
        const props = styledChanges(object, look, object.style.own);
        if (props) Object.assign(object.props, props);
        // And its states (B60), but those it keeps as its own.
        const states = styledStates(object, look, object.style.own);
        if (states) object.states = states;
      });
    }
  },

  'style.setDefault': (draft, { kind, styleId }) => {
    if (styleId !== null && !draft.styles.some((each) => each.id === styleId)) {
      throw new CommandError(`No style "${styleId}"`);
    }
    draft.defaultStyles[kind] = styleId;
  },
};
