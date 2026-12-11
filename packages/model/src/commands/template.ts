/**
 * Custom triggers (docs/briefs/B58-custom-triggers.md): added, changed and removed. A use runs the
 * template as it is, so changing it changes every use; removing it removes the triggers using it,
 * as removing a motion path removes the triggers that run it.
 */
import { allSlides } from '../traverse';
import { triggerTemplateSchema } from '../schema';
import type { TemplateSlotKind, TriggerAction } from '../schema';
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

    // Keep existing uses valid when slots are added or removed (B58/A11.1).
    const slotIds = new Set(template.slots.map((slot) => slot.id));
    const variableIds = new Set(draft.variables.map((variable) => variable.id));
    const slideIds = new Set(
      draft.scenes.flatMap((scene) => scene.slides.map((slide) => slide.id)),
    );
    const firstVariable = draft.variables[0]?.id;
    const firstSlide = draft.scenes[0]?.slides[0]?.id;
    for (const { slide } of allSlides(draft)) {
      const objectIds = new Set<string>();
      for (const layer of [slide.baseLayer, ...slide.layers]) {
        for (const object of layer.objects) objectIds.add(object.id);
      }
      const layerIds = new Set([slide.baseLayer.id, ...slide.layers.map((layer) => layer.id)]);
      const firstObject = [...objectIds][0];
      const valueFor = (kind: TemplateSlotKind): string | undefined => {
        if (kind === 'object') return firstObject;
        if (kind === 'layer') return slide.baseLayer.id;
        if (kind === 'variable') return firstVariable;
        return firstSlide;
      };
      const valid = (kind: TemplateSlotKind, value: string): boolean => {
        if (kind === 'object') return objectIds.has(value);
        if (kind === 'layer') return layerIds.has(value);
        if (kind === 'variable') return variableIds.has(value);
        return slideIds.has(value);
      };
      const reconcile = (action: TriggerAction): TriggerAction => {
        if (action.type !== 'runTemplate') return action;
        for (const key of Object.keys(action.slots)) {
          if (!slotIds.has(key)) delete action.slots[key];
        }
        for (const slot of template.slots) {
          const current = action.slots[slot.id];
          if (current !== undefined && valid(slot.kind, current)) continue;
          const value = valueFor(slot.kind);
          if (value === undefined) delete action.slots[slot.id];
          else action.slots[slot.id] = value;
        }
        return action;
      };
      const needsValue = (action: TriggerAction | null): boolean =>
        !!action &&
        action.type === 'runTemplate' &&
        action.template === templateId &&
        template.slots.some((slot) => action.slots[slot.id] === undefined);
      slide.triggers = slide.triggers.filter((trigger) => {
        if (trigger.action.type === 'runTemplate' && trigger.action.template === templateId) {
          reconcile(trigger.action);
          // No value of a required kind exists here: drop the use rather than save an invalid one.
          if (needsValue(trigger.action)) return false;
        }
        if (
          trigger.otherwise?.type === 'runTemplate' &&
          trigger.otherwise.template === templateId
        ) {
          reconcile(trigger.otherwise);
          if (needsValue(trigger.otherwise)) trigger.otherwise = null;
        }
        return true;
      });
    }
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
