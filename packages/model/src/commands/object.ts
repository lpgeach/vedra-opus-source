import { findLayer, findObject, idsInObject, triggerReferencesAny } from '../find';
import { sceneObjectSchema } from '../schema';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import { assertIdsAreNew, assertValid, insertionIndex, moveWithin, requireObject } from './util';

type ObjectCommands = Pick<
  CommandHandlers,
  'object.add' | 'object.remove' | 'object.update' | 'object.reorder' | 'object.rename'
>;

export const objectCommands: ObjectCommands = {
  'object.add': (draft, { layerId, object, index }) => {
    const found = findLayer(draft, layerId);
    if (!found) throw new CommandError(`No layer with id "${layerId}"`);
    assertValid(sceneObjectSchema, object, 'object');
    assertIdsAreNew(draft, idsInObject(object));
    const { objects } = found.layer;
    objects.splice(insertionIndex(index, objects.length), 0, object);
  },

  'object.remove': (draft, { objectIds }) => {
    // Resolve everything before removing anything, so one bad id rejects the whole command.
    const targets = objectIds.map((id) => requireObject(draft, id));
    const removedIds = new Set(targets.flatMap(({ object }) => idsInObject(object)));

    for (const { object, slide } of targets) {
      // Removing a group may already have taken this object with it.
      const location = findObject(draft, object.id);
      location?.siblings.splice(location.index, 1);
      if (slide) {
        slide.triggers = slide.triggers.filter(
          (trigger) => !triggerReferencesAny(trigger, removedIds),
        );
      }
    }
  },

  'object.update': (draft, { objectId, changes }) => {
    const { object } = requireObject(draft, objectId);
    const { frame, timing, a11y, props, ...rest } = changes;
    Object.assign(object, rest);
    if (frame) Object.assign(object.frame, frame);
    if (timing) Object.assign(object.timing, timing);
    if (a11y) Object.assign(object.a11y, a11y);
    if (props) {
      if (object.type === 'group') throw new CommandError('A group has no props to update');
      Object.assign(object.props, props);
    }
    assertValid(sceneObjectSchema, object, `changes to object "${objectId}"`);
  },

  'object.reorder': (draft, { objectId, index }) => {
    const { siblings, index: from } = requireObject(draft, objectId);
    moveWithin(siblings, from, index);
  },

  'object.rename': (draft, { objectId, name }) => {
    if (name.length === 0) throw new CommandError('An object name cannot be empty');
    requireObject(draft, objectId).object.name = name;
  },
};
