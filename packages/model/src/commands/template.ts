/**
 * Custom triggers (docs/briefs/B58-custom-triggers.md): added, changed and removed. A use runs the
 * template as it is, so changing it changes every use; removing it removes the triggers using it,
 * as removing a motion path removes the triggers that run it.
 */
import { allSlides } from '../traverse';
import { triggerTemplateSchema } from '../schema';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import { assertIdsAreNew, assertValid, insertionIndex } from './util';

export const templateCommands: Pick<
  CommandHandlers,
  'template.add' | 'template.update' | 'template.remove'
> = {
  'template.add': (draft, { template, index }) => {
    assertValid(triggerTemplateSchema, template, 'custom trigger');
    assertIdsAreNew(draft, [template.id, ...template.slots.map((slot) => slot.id)]);
    if (draft.triggerTemplates.length >= 100) {
      throw new CommandError('A course keeps at most 100 custom triggers');
    }
    draft.triggerTemplates.splice(
      insertionIndex(index, draft.triggerTemplates.length),
      0,
      template,
    );
  },

  'template.update': (draft, { templateId, changes }) => {
    const template = draft.triggerTemplates.find((each) => each.id === templateId);
    if (!template) throw new CommandError(`No custom trigger "${templateId}"`);
    const had = new Set(template.slots.map((slot) => slot.id));
    const next = { ...template, ...changes };
    assertValid(triggerTemplateSchema, next, 'custom trigger');
    assertIdsAreNew(
      draft,
      next.slots.map((slot) => slot.id).filter((id) => !had.has(id)),
    );
    Object.assign(template, changes);
  },

  'template.remove': (draft, { templateId }) => {
    const index = draft.triggerTemplates.findIndex((each) => each.id === templateId);
    if (index < 0) throw new CommandError(`No custom trigger "${templateId}"`);
    draft.triggerTemplates.splice(index, 1);
    const uses = (action: { type: string; template?: string } | null) =>
      action?.type === 'runTemplate' && action.template === templateId;
    for (const { slide } of allSlides(draft)) {
      slide.triggers = slide.triggers.filter(
        (trigger) => !uses(trigger.action) && !uses(trigger.otherwise),
      );
    }
  },
};
