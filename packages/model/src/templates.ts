import { createId } from './ids';
import type {
  Project,
  SceneObject,
  Slide,
  TemplateSlot,
  TemplateSlotKind,
  TemplateStep,
  Trigger,
  TriggerAction,
  TriggerTemplate,
} from './schema';
import { forEachObject } from './traverse';

/**
 * Custom triggers (docs/briefs/B58-custom-triggers.md): a template's steps name a slot by the
 * slot's id wherever they name an object, variable, slide or layer. A use fills them in.
 */

/** A copy of `value` with every string that is one of the slots' ids replaced by its value. */
function fill<T>(value: T, slots: Readonly<Record<string, string>>): T {
  if (typeof value === 'string') return (slots[value] ?? value) as T;
  if (Array.isArray(value)) return value.map((each) => fill(each, slots)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, each]) => [key, fill(each, slots)]),
    ) as T;
  }
  return value;
}

/** The template's steps with its slots filled in as a use chose (slots left out stay as they are). */
export function fillTemplate(
  template: Pick<TriggerTemplate, 'slots' | 'steps'>,
  values: Readonly<Record<string, string>>,
): TemplateStep[] {
  const known = new Set(template.slots.map((slot) => slot.id));
  const slots = Object.fromEntries(Object.entries(values).filter(([id]) => known.has(id)));
  return template.steps.map((step) => fill(step, slots));
}

/**
 * A custom trigger made from triggers on a slide (B58): their actions, conditions and otherwises,
 * in order, as its steps; each object, variable, slide or layer they name becomes a slot, named
 * after it. Their events are not part of it: each use has its own. Triggers that run a custom
 * trigger themselves are left out.
 */
export function templateFromTriggers(
  project: Pick<Project, 'variables' | 'scenes'>,
  slide: Slide,
  triggers: readonly Trigger[],
  name: string,
): TriggerTemplate {
  const layers = [slide.baseLayer, ...slide.layers];
  const objects = new Map<string, SceneObject>();
  for (const layer of layers)
    forEachObject(layer.objects, (object) => objects.set(object.id, object));
  const slides = project.scenes.flatMap((scene) => scene.slides);
  const slots: TemplateSlot[] = [];
  const slotFor = new Map<string, string>();
  const taken = new Set<string>();
  const add = (id: string, kind: TemplateSlotKind) => {
    if (slotFor.has(id)) return;
    const named =
      kind === 'object'
        ? objects.get(id)?.name
        : kind === 'variable'
          ? project.variables.find((each) => each.id === id)?.name
          : kind === 'slide'
            ? slides.find((each) => each.id === id)?.title
            : id === slide.baseLayer.id
              ? 'Slide'
              : layers.find((each) => each.id === id)?.name;
    let unique = (named || kind.charAt(0).toUpperCase() + kind.slice(1)).slice(0, 56);
    for (let n = 2; taken.has(unique.toLowerCase()); n += 1)
      unique = `${named || kind} ${n}`.slice(0, 60);
    taken.add(unique.toLowerCase());
    const slot: TemplateSlot = { id: createId('slot'), name: unique, kind };
    slots.push(slot);
    slotFor.set(id, slot.id);
  };
  const named = (action: TriggerAction | null) => {
    if (!action) return;
    switch (action.type) {
      case 'changeState':
      case 'playMedia':
      case 'pauseMedia':
      case 'stopMedia':
      case 'moveAlongPath':
      case 'playEmphasis':
      case 'setFocus':
        add(action.object, 'object');
        break;
      case 'showLayer':
      case 'hideLayer':
      case 'pauseTimeline':
      case 'resumeTimeline':
      case 'seekTimeline':
        add(action.layer, 'layer');
        break;
      case 'setVariable':
        add(action.variable, 'variable');
        if (action.operand.kind === 'variable') add(action.operand.variable, 'variable');
        break;
      case 'toggleVariable':
        add(action.variable, 'variable');
        break;
      case 'jumpToSlide':
        if (action.target.kind === 'slide') add(action.target.slide, 'slide');
        break;
      case 'openLightbox':
        add(action.slide, 'slide');
        break;
      default:
        break;
    }
  };
  const usable = triggers.filter(
    (trigger) => trigger.action.type !== 'runTemplate' && trigger.otherwise?.type !== 'runTemplate',
  );
  for (const trigger of usable) {
    named(trigger.action);
    named(trigger.otherwise);
    for (const condition of trigger.conditions?.items ?? []) {
      if (condition.subject === 'variable') {
        add(condition.variable, 'variable');
        if (condition.value.kind === 'variable') add(condition.value.variable, 'variable');
      } else add(condition.object, 'object');
    }
  }
  const ids = Object.fromEntries(slotFor);
  const steps = usable.map((trigger) =>
    fill(
      { action: trigger.action, conditions: trigger.conditions, otherwise: trigger.otherwise },
      ids,
    ),
  ) as TemplateStep[];
  return {
    id: createId('template'),
    name: name.trim().slice(0, 100) || 'Custom trigger',
    slots,
    steps,
  };
}
