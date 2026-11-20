import {
  createButtonObject,
  createEmptyProject,
  createGroupObject,
  createId,
  createScene,
  createSlide,
} from '@vedraopus/model';
import type { Project, SceneObject, Trigger, TriggerAction, TriggerEvent } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { createEngine } from './index';

const LOG = 'var_grouplog00000000';

const trigger = (owner: SceneObject, event: TriggerEvent, action: TriggerAction): Trigger => ({
  id: createId('trigger'),
  owner: { kind: 'object', id: owner.id },
  event,
  action,
  conditions: null,
  otherwise: null,
  enabled: true,
});
const append = (text: string): TriggerAction => ({
  type: 'setVariable',
  variable: LOG,
  operator: 'append',
  operand: { kind: 'literal', value: text },
});

/** A group of two buttons, as authors make when they group a button with its label. */
function course(
  build: (parts: { a: SceneObject; b: SceneObject; group: SceneObject }) => Trigger[] = () => [],
) {
  const a = createButtonObject('A', { x: 0, y: 0 }, 'A');
  const b = createButtonObject('B', { x: 200, y: 0 }, 'B');
  for (const id of ['hover', 'selected', 'disabled']) {
    a.states.push({ id, name: id, overrides: {} });
  }
  const group = createGroupObject([a, b], 'Pair');
  group.timing = { start: 0, duration: 'untilEnd' };
  group.states.push({ id: 'hover', name: 'Hover', overrides: {} });
  const slide = createSlide('Groups');
  slide.baseLayer.objects.push(group);
  slide.triggers.push(...build({ a, b, group }));
  const project: Project = createEmptyProject();
  project.scenes = [{ ...createScene(), slides: [slide] }];
  project.variables.push({ id: LOG, name: 'Log', type: 'text', default: '' });
  const engine = createEngine(project);
  const stateOf = (id: string) => {
    const view = engine.getView().layers[0]!.objects[0]!;
    return id === view.id ? view.state : view.parts?.[id]?.state;
  };
  return { engine, a, b, group, stateOf, project };
}

describe('objects inside groups', () => {
  it('a click on a grouped object runs its own triggers, then the group’s', () => {
    const { engine, a } = course(({ a, group }) => [
      trigger(group, { type: 'click', object: group.id }, append('group')),
      trigger(a, { type: 'click', object: a.id }, append('a ')),
    ]);
    expect(engine.pointer('click', a.id)).toBe(true);
    expect(engine.getVariable('Log')).toBe('a group');
  });

  it('a grouped object has its own automatic states, and the group has its own', () => {
    const { engine, a, b, group, stateOf } = course();
    // The view reports exactly what the pointer entered: the group, then the button inside it.
    engine.pointer('enter', group.id);
    engine.pointer('enter', a.id);
    expect(stateOf(a.id)).toBe('hover');
    expect(stateOf(group.id)).toBe('hover');
    engine.pointer('click', a.id);
    engine.pointer('leave', a.id);
    expect(stateOf(a.id)).toBe('selected');
    // Still over the group, now over B: the group keeps its hover, B has none to show.
    engine.pointer('enter', b.id);
    expect(stateOf(group.id)).toBe('hover');
    expect(stateOf(b.id)).toBe('normal');
  });

  it('change state and disabled reach grouped objects', () => {
    const { engine, a, b } = course(({ a, b }) => [
      trigger(
        b,
        { type: 'click', object: b.id },
        { type: 'changeState', object: a.id, state: 'disabled' },
      ),
      trigger(a, { type: 'click', object: a.id }, append('a')),
    ]);
    engine.pointer('click', b.id);
    expect(engine.pointer('click', a.id)).toBe(false);
    expect(engine.getVariable('Log')).toBe('');
    expect(engine.setObjectState(a.id, 'normal')).toBe(true);
    engine.pointer('click', a.id);
    expect(engine.getVariable('Log')).toBe('a');
  });

  it('a script finds grouped objects by name', () => {
    const { project, a } = course();
    let seen = '';
    const scripted = createEngine(project, {
      runScript: (code, api) => {
        seen = `${api.object('A')?.state}/${api.object('Pair')?.state}`;
        api.object('A')?.hide();
        void code;
      },
    });
    project.scenes[0]!.slides[0]!.triggers.push(
      trigger(a, { type: 'click', object: a.id }, { type: 'executeJavaScript', code: 'x' }),
    );
    scripted.jumpToSlide(project.scenes[0]!.slides[0]!.id);
    scripted.pointer('click', a.id);
    expect(seen).toBe('selected/normal');
    expect(scripted.getView().layers[0]!.objects[0]!.parts?.[a.id]?.visible).toBe(false);
  });

  it('a disabled group refuses input for everything inside it', () => {
    const { engine, a, group } = course(({ a }) => [
      trigger(a, { type: 'click', object: a.id }, append('a')),
    ]);
    group.states.push({ id: 'disabled', name: 'Disabled', overrides: {} });
    engine.setObjectState(group.id, 'disabled');
    expect(engine.pointer('click', a.id)).toBe(false);
    expect(engine.getVariable('Log')).toBe('');
  });
});
