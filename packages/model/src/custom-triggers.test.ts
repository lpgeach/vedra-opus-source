import { describe, expect, it } from 'vitest';
import {
  createEmptyProject,
  createHistory,
  createShapeObject,
  parseProject,
  ProjectValidationError,
} from './index';
import type { Project } from './index';

const issues = (project: Project): string[] => {
  try {
    parseProject(JSON.parse(JSON.stringify(project)));
    return [];
  } catch (error) {
    if (error instanceof ProjectValidationError) return error.issues.map((issue) => issue.message);
    throw error;
  }
};

function setup() {
  const project = createEmptyProject('Triggers');
  const slide = project.scenes[0]!.slides[0]!;
  const a = createShapeObject({ kind: 'rect' }, { x: 0, y: 0, width: 100, height: 40 }, 'A');
  const b = createShapeObject({ kind: 'rect' }, { x: 120, y: 0, width: 100, height: 40 }, 'B');
  slide.baseLayer.objects.push(a, b);
  return { project, slide, a, b };
}

describe('custom triggers', () => {
  it('keeps uses valid when a slot is added to the template', () => {
    const { project, slide, a } = setup();
    const history = createHistory(parseProject(project), { validate: true });
    history.execute('template.add', {
      template: {
        id: 'tpl_1',
        name: 'Bounce In',
        slots: [{ id: 'slot_target', name: 'Target', kind: 'object' }],
        steps: [
          {
            action: { type: 'changeState', object: 'slot_target', state: 'normal' },
            conditions: null,
            otherwise: null,
          },
        ],
      },
    });
    history.execute('trigger.add', {
      slideId: slide.id,
      trigger: {
        id: 'trg_1',
        owner: { kind: 'slide', id: slide.id },
        event: { type: 'timelineStart', layer: slide.baseLayer.id },
        action: { type: 'runTemplate', template: 'tpl_1', slots: { slot_target: a.id } },
        conditions: null,
        otherwise: null,
        enabled: true,
      },
    });
    expect(issues(history.project)).toEqual([]);

    // Add a second slot to the template (as the editor can).
    history.execute('template.update', {
      templateId: 'tpl_1',
      changes: {
        slots: [
          { id: 'slot_target', name: 'Target', kind: 'object' },
          { id: 'slot_other', name: 'Object 2', kind: 'object' },
        ],
        steps: [
          {
            action: { type: 'changeState', object: 'slot_target', state: 'normal' },
            conditions: null,
            otherwise: null,
          },
          {
            action: { type: 'changeState', object: 'slot_other', state: 'normal' },
            conditions: null,
            otherwise: null,
          },
        ],
      },
    });

    // Existing uses must remain valid (no missing slot value).
    expect(issues(history.project)).toEqual([]);
    const action = history.project.scenes[0]!.slides[0]!.triggers[0]!.action;
    if (action.type !== 'runTemplate') throw new Error('expected a custom trigger use');
    expect(action.slots.slot_target).toBe(a.id);
    expect(typeof action.slots.slot_other).toBe('string');
  });

  it('fills a slot whose kind changed with a value of the new kind', () => {
    const { project, slide, a } = setup();
    const history = createHistory(parseProject(project), { validate: true });
    history.execute('template.add', {
      template: {
        id: 'tpl_3',
        name: 'Show',
        slots: [{ id: 'slot_target', name: 'Target', kind: 'layer' }],
        steps: [
          {
            action: { type: 'showLayer', layer: 'slot_target' },
            conditions: null,
            otherwise: null,
          },
        ],
      },
    });
    history.execute('trigger.add', {
      slideId: slide.id,
      trigger: {
        id: 'trg_3',
        owner: { kind: 'slide', id: slide.id },
        event: { type: 'timelineStart', layer: slide.baseLayer.id },
        action: {
          type: 'runTemplate',
          template: 'tpl_3',
          slots: { slot_target: slide.baseLayer.id },
        },
        conditions: null,
        otherwise: null,
        enabled: true,
      },
    });
    // The slot becomes an object slot, with a step that takes an object.
    history.execute('template.update', {
      templateId: 'tpl_3',
      changes: {
        slots: [{ id: 'slot_target', name: 'Target', kind: 'object' }],
        steps: [
          {
            action: { type: 'changeState', object: 'slot_target', state: 'normal' },
            conditions: null,
            otherwise: null,
          },
        ],
      },
    });
    const action = history.project.scenes[0]!.slides[0]!.triggers[0]!.action;
    if (action.type !== 'runTemplate') throw new Error('expected a custom trigger use');
    // A layer id cannot fill an object slot, so the first object on the slide does.
    expect(action.slots.slot_target).toBe(a.id);
    expect(issues(history.project)).toEqual([]);
  });

  it('drops a use when a new slot has no possible value on the slide', () => {
    const { project, slide, a } = setup();
    const history = createHistory(parseProject(project), { validate: true });
    history.execute('template.add', {
      template: {
        id: 'tpl_4',
        name: 'Bounce In',
        slots: [{ id: 'slot_target', name: 'Target', kind: 'object' }],
        steps: [
          {
            action: { type: 'changeState', object: 'slot_target', state: 'normal' },
            conditions: null,
            otherwise: null,
          },
        ],
      },
    });
    history.execute('trigger.add', {
      slideId: slide.id,
      trigger: {
        id: 'trg_4',
        owner: { kind: 'slide', id: slide.id },
        event: { type: 'timelineStart', layer: slide.baseLayer.id },
        action: { type: 'runTemplate', template: 'tpl_4', slots: { slot_target: a.id } },
        conditions: null,
        otherwise: null,
        enabled: true,
      },
    });
    // The course has no variables, so the new variable slot cannot be filled.
    history.execute('template.update', {
      templateId: 'tpl_4',
      changes: {
        slots: [
          { id: 'slot_target', name: 'Target', kind: 'object' },
          { id: 'slot_score', name: 'Score', kind: 'variable' },
        ],
        steps: [
          {
            action: { type: 'changeState', object: 'slot_target', state: 'normal' },
            conditions: null,
            otherwise: null,
          },
          {
            action: {
              type: 'setVariable',
              variable: 'slot_score',
              operator: 'assign',
              operand: { kind: 'literal', value: 1 },
            },
            conditions: null,
            otherwise: null,
          },
        ],
      },
    });
    expect(history.project.scenes[0]!.slides[0]!.triggers).toHaveLength(0);
    expect(issues(history.project)).toEqual([]);
  });

  it('drops a use when a referenced object is removed', () => {
    const { project, slide, a } = setup();
    const history = createHistory(parseProject(project), { validate: true });
    history.execute('template.add', {
      template: {
        id: 'tpl_2',
        name: 'Go',
        slots: [{ id: 'slot_target', name: 'Target', kind: 'object' }],
        steps: [
          {
            action: { type: 'changeState', object: 'slot_target', state: 'normal' },
            conditions: null,
            otherwise: null,
          },
        ],
      },
    });
    history.execute('trigger.add', {
      slideId: slide.id,
      trigger: {
        id: 'trg_2',
        owner: { kind: 'slide', id: slide.id },
        event: { type: 'timelineStart', layer: slide.baseLayer.id },
        action: { type: 'runTemplate', template: 'tpl_2', slots: { slot_target: a.id } },
        conditions: null,
        otherwise: null,
        enabled: true,
      },
    });
    history.execute('object.remove', { objectIds: [a.id] });
    expect(history.project.scenes[0]!.slides[0]!.triggers).toHaveLength(0);
    expect(issues(history.project)).toEqual([]);
  });
});
