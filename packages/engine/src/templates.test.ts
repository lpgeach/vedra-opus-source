import {
  createButtonObject,
  createEmptyProject,
  createId,
  createScene,
  createShapeObject,
  createSlide,
  findReferenceIssues,
  fillTemplate,
  templateFromTriggers,
} from '@vedraopus/model';
import type { SceneObject, Trigger, TriggerTemplate, Variable } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { createEngine } from './index';

/** Custom triggers (docs/briefs/B58-custom-triggers.md). */

function always(object: SceneObject): SceneObject {
  object.timing = { start: 0, duration: 'untilEnd' };
  return object;
}

/** Two buttons and two boxes (each with a Lit state), a template, and a counting variable. */
function setup(template: TriggerTemplate) {
  const project = createEmptyProject('Templates');
  const slide = createSlide('One');
  const buttons = [always(createButtonObject('Go A')), always(createButtonObject('Go B'))];
  const boxes = [
    always(createShapeObject({ kind: 'rect' })),
    always(createShapeObject({ kind: 'rect' })),
  ];
  boxes.forEach((box, index) => {
    box.name = `Box ${index === 0 ? 'A' : 'B'}`;
    box.states.push({ id: 'lit', name: 'Lit', overrides: {} });
  });
  slide.baseLayer.objects.push(...buttons, ...boxes);
  const counter: Variable = { id: 'var_count', name: 'Count', type: 'number', default: 0 };
  project.variables.push(counter);
  project.scenes = [{ ...createScene(), slides: [slide, createSlide('Two')] }];
  project.triggerTemplates.push(template);
  const use = (button: SceneObject, box: SceneObject): Trigger => ({
    id: createId('trigger'),
    owner: { kind: 'object', id: button.id },
    event: { type: 'click', object: button.id },
    action: {
      type: 'runTemplate',
      template: template.id,
      slots: { slot_target: box.id, slot_count: counter.id },
    },
    conditions: null,
    otherwise: null,
    enabled: true,
  });
  slide.triggers.push(use(buttons[0]!, boxes[0]!), use(buttons[1]!, boxes[1]!));
  return { project, slide, buttons, boxes, counter };
}

const lightTemplate = (): TriggerTemplate => ({
  id: 'template_light',
  name: 'Light up and count',
  slots: [
    { id: 'slot_target', name: 'Target', kind: 'object' },
    { id: 'slot_count', name: 'Counter', kind: 'variable' },
  ],
  steps: [
    {
      action: { type: 'changeState', object: 'slot_target', state: 'lit' },
      conditions: null,
      otherwise: null,
    },
    {
      action: {
        type: 'setVariable',
        variable: 'slot_count',
        operator: 'add',
        operand: { kind: 'literal', value: 1 },
      },
      conditions: null,
      otherwise: null,
    },
  ],
});

describe('custom triggers', () => {
  it('fills a template’s slots with what a use chose, leaving anything else', () => {
    const steps = fillTemplate(lightTemplate(), {
      slot_target: 'box_1',
      slot_count: 'var_1',
      slot_other: 'x',
    });
    expect(steps[0]!.action).toEqual({ type: 'changeState', object: 'box_1', state: 'lit' });
    expect(steps[1]!.action).toMatchObject({ variable: 'var_1' });
  });

  it('runs a template’s steps for each use with its own objects, and a change to it changes both', () => {
    const { project, buttons, boxes } = setup(lightTemplate());
    expect(findReferenceIssues(project)).toEqual([]);
    const engine = createEngine(project);
    engine.tick(0);
    const state = (box: SceneObject) =>
      engine.getView().layers[0]!.objects.find((each) => each.id === box.id)!.state;
    engine.pointer('click', buttons[0]!.id);
    expect(state(boxes[0]!)).toBe('lit');
    expect(state(boxes[1]!)).toBe('normal');
    engine.pointer('click', buttons[1]!.id);
    expect(state(boxes[1]!)).toBe('lit');
    expect(engine.getVariable('Count')).toBe(2);

    // The template changed: both uses do the new thing.
    project.triggerTemplates[0]!.steps[1]!.action = {
      type: 'setVariable',
      variable: 'slot_count',
      operator: 'add',
      operand: { kind: 'literal', value: 10 },
    };
    const again = createEngine(project);
    again.tick(0);
    again.pointer('click', buttons[0]!.id);
    again.pointer('click', buttons[1]!.id);
    expect(again.getVariable('Count')).toBe(20);
  });

  it('gives a script step its slots: the object and the variable chosen', () => {
    const template = lightTemplate();
    template.steps = [
      {
        action: {
          type: 'executeJavaScript',
          code: 'api.slot("target").setState("lit"); api.setVar(api.slotVar("Counter"), 5);',
        },
        conditions: null,
        otherwise: null,
      },
    ];
    const { project, buttons, boxes } = setup(template);
    const engine = createEngine(project, {
      runScript: (code, api) => new Function('api', code)(api) as void,
    });
    engine.tick(0);
    engine.pointer('click', buttons[1]!.id);
    expect(
      engine.getView().layers[0]!.objects.find((each) => each.id === boxes[1]!.id)!.state,
    ).toBe('lit');
    expect(engine.getVariable('Count')).toBe(5);
  });

  it('a use must fill each slot with something of its kind on its slide', () => {
    const { project, slide, counter } = setup(lightTemplate());
    const use = slide.triggers[0]!;
    if (use.action.type !== 'runTemplate') throw new Error('not a use');
    use.action.slots = { slot_target: counter.id };
    const issues = findReferenceIssues(project).map((issue) => issue.message);
    expect(issues).toContain(`no object with id "${counter.id}" on this slide`);
    expect(issues).toContain('"Light up and count" needs its Counter');
    use.action.template = 'template_gone';
    expect(findReferenceIssues(project).map((issue) => issue.message)).toContain(
      'no custom trigger "template_gone"',
    );
  });
});

describe('custom trigger commands', () => {
  it('adds, changes and removes a custom trigger; removing it removes the triggers using it', async () => {
    const { createHistory } = await import('@vedraopus/model');
    const { project } = setup(lightTemplate());
    project.triggerTemplates = [];
    const history = createHistory(project);
    // The setup's uses name a template not added yet: the commands work on the draft as it is.
    history.execute('template.add', { template: lightTemplate() });
    history.execute('template.update', { templateId: 'template_light', changes: { name: 'Glow' } });
    expect(history.project.triggerTemplates[0]!.name).toBe('Glow');
    expect(() =>
      history.execute('template.update', {
        templateId: 'template_light',
        changes: {
          steps: [
            {
              action: { type: 'runTemplate', template: 'template_light', slots: {} },
              conditions: null,
              otherwise: null,
            },
          ],
        },
      }),
    ).toThrow();
    expect(history.project.scenes[0]!.slides[0]!.triggers).toHaveLength(2);
    history.execute('template.remove', { templateId: 'template_light' });
    expect(history.project.triggerTemplates).toHaveLength(0);
    expect(history.project.scenes[0]!.slides[0]!.triggers).toHaveLength(0);
    history.undo();
    expect(history.project.scenes[0]!.slides[0]!.triggers).toHaveLength(2);
    // Its ids are taken: another with the same is refused.
    expect(() => history.execute('template.add', { template: lightTemplate() })).toThrow();
  });
});

describe('a custom trigger made from triggers', () => {
  it('turns what the triggers name into slots, named after them, and their actions into steps', () => {
    const { project, slide, boxes, counter } = setup(lightTemplate());
    const made: Trigger[] = [
      {
        id: 'trigger_a',
        owner: { kind: 'slide', id: slide.id },
        event: { type: 'timelineStart', layer: slide.baseLayer.id },
        action: { type: 'changeState', object: boxes[0]!.id, state: 'lit' },
        conditions: {
          combine: 'and',
          items: [
            {
              subject: 'variable',
              variable: counter.id,
              operator: '<',
              value: { kind: 'literal', value: 3 },
            },
          ],
        },
        otherwise: null,
        enabled: true,
      },
      {
        id: 'trigger_b',
        owner: { kind: 'slide', id: slide.id },
        event: { type: 'timelineStart', layer: slide.baseLayer.id },
        action: { type: 'toggleVariable', variable: counter.id },
        conditions: null,
        otherwise: null,
        enabled: true,
      },
      // Runs a custom trigger itself: left out.
      slide.triggers[0]!,
    ];
    const template = templateFromTriggers(project, slide, made, '  Light it  ');
    expect(template.name).toBe('Light it');
    expect(template.slots.map((slot) => [slot.name, slot.kind])).toEqual([
      ['Box A', 'object'],
      ['Count', 'variable'],
    ]);
    expect(template.steps).toHaveLength(2);
    const [box, count] = template.slots;
    expect(template.steps[0]!.action).toEqual({
      type: 'changeState',
      object: box!.id,
      state: 'lit',
    });
    expect(template.steps[0]!.conditions!.items[0]).toMatchObject({ variable: count!.id });
    expect(template.steps[1]!.action).toEqual({ type: 'toggleVariable', variable: count!.id });
    // Filled with the second box, it lights that one.
    expect(fillTemplate(template, { [box!.id]: boxes[1]!.id })[0]!.action).toMatchObject({
      object: boxes[1]!.id,
    });
  });
});
