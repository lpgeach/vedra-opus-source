import { findLayer, findObject, idsInObject, triggerReferencesAny } from '../find';
import { sceneObjectSchema } from '../schema';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import { assertIdsAreNew, assertValid, insertionIndex, moveWithin, requireObject } from './util';

type ObjectCommands = Pick<
  CommandHandlers,
  | 'object.add'
  | 'object.remove'
  | 'object.update'
  | 'object.reorder'
  | 'object.rename'
  | 'object.group'
  | 'object.ungroup'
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

  'object.group': (draft, { objectIds, group }) => {
    if (new Set(objectIds).size !== objectIds.length) {
      throw new CommandError('The same object was listed twice');
    }
    if (objectIds.length < 2) throw new CommandError('A group needs at least two objects');
    if (group.children.length > 0) throw new CommandError('The new group must start empty');
    assertValid(sceneObjectSchema, group, 'group');
    assertIdsAreNew(draft, [group.id]);

    const members = objectIds.map((id) => requireObject(draft, id));
    const { siblings } = members[0]!;
    if (members.some((member) => member.siblings !== siblings)) {
      throw new CommandError('Only objects in the same layer or group can be grouped');
    }

    // Keep the members' z-order, and put the group where the topmost one was.
    members.sort((a, b) => a.index - b.index);
    const children = members.map((member) => member.object);
    const top = members.at(-1)!.index;
    const left = Math.min(...children.map((child) => child.frame.x));
    const topEdge = Math.min(...children.map((child) => child.frame.y));
    const right = Math.max(...children.map((child) => child.frame.x + child.frame.width));
    const bottom = Math.max(...children.map((child) => child.frame.y + child.frame.height));

    // Remove from the top down so earlier positions stay valid.
    for (const member of [...members].reverse()) siblings.splice(member.index, 1);
    siblings.splice(top - (members.length - 1), 0, {
      ...group,
      frame: { x: left, y: topEdge, width: right - left, height: bottom - topEdge, rotation: 0 },
      children,
    });
  },

  'object.ungroup': (draft, { groupId }) => {
    const { object, siblings, index, slide } = requireObject(draft, groupId);
    if (object.type !== 'group') throw new CommandError(`Object "${groupId}" is not a group`);
    siblings.splice(index, 1, ...object.children);
    if (slide) {
      const gone = new Set([groupId]);
      slide.triggers = slide.triggers.filter((trigger) => !triggerReferencesAny(trigger, gone));
    }
  },
};
