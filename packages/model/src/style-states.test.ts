import { describe, expect, it } from 'vitest';
import {
  createButtonObject,
  createEmptyProject,
  createHistory,
  createShapeObject,
  lookOf,
  migrateToCurrent,
  parseProject,
  styledChanges,
  styledStates,
} from './index';
import type { ButtonObject, Project, StyleLook } from './index';

/** Styles with states (docs/briefs/B60-style-states.md). */

const red = { kind: 'solid', color: '#cc0000' } as const;
const blue = { kind: 'solid', color: '#0044cc' } as const;
const green = { kind: 'solid', color: '#00aa44' } as const;

/** A button whose Hover is blue and Down red: the look a style is saved from. */
function source(): ButtonObject {
  const button = createButtonObject('Source');
  button.states.push(
    { id: 'hover', name: 'Hover', overrides: { appearance: { fill: blue } } },
    { id: 'down', name: 'Down', overrides: { appearance: { fill: red }, frame: { y: 2 } } },
  );
  return button;
}

function course() {
  const project: Project = createEmptyProject();
  const a = source();
  const b = createButtonObject('B');
  project.scenes[0]!.slides[0]!.baseLayer.objects.push(a, b);
  const look = lookOf(a)!;
  project.styles.push({ id: 'style_primary', name: 'Primary', look });
  const history = createHistory(project);
  const button = (id: string) =>
    history.project.scenes[0]!.slides[0]!.baseLayer.objects.find(
      (o) => o.id === id,
    ) as ButtonObject;
  const link = (id: string) =>
    history.execute('object.update', {
      objectId: id,
      changes: { props: styledChanges(button(id), look)!, style: { id: 'style_primary', own: [] } },
    });
  const state = (id: string, stateId: string) =>
    button(id).states.find((each) => each.id === stateId);
  return { history, a, b, button, look, link, state };
}

describe('styles with states', () => {
  it('keep how the object looks in its states, only what a state changes of its look', () => {
    const look = lookOf(source())!;
    // Down also moves the button: not a look, so not the style's.
    expect(look.states).toEqual({ hover: { fill: blue }, down: { fill: red } });
    // A button whose states change nothing of its look gives a style without states, as before.
    expect(lookOf(createButtonObject('Plain'))!.states).toBeUndefined();
  });

  it('give an object following them their states, keeping what else its states change', () => {
    const { history, b, link, state } = course();
    history.execute('state.add', {
      objectId: b.id,
      state: { id: 'down', name: 'Pushed', overrides: { frame: { y: 4 } } },
    });
    link(b.id);
    expect(state(b.id, 'hover')).toEqual({
      id: 'hover',
      name: 'Hover',
      overrides: { appearance: { fill: blue } },
    });
    // Its own Down keeps its name and its move, and takes the style's fill.
    expect(state(b.id, 'down')).toEqual({
      id: 'down',
      name: 'Pushed',
      overrides: { frame: { y: 4 }, appearance: { fill: red } },
    });
    // Nothing else is added.
    expect(state(b.id, 'visited')).toBeUndefined();
  });

  it('change every object following them when the style changes, in one undo step', () => {
    const { history, a, b, link, look, state } = course();
    link(a.id);
    link(b.id);
    history.execute('style.update', {
      styleId: 'style_primary',
      look: {
        ...look,
        states: { ...look.states, hover: { fill: green }, disabled: { opacity: 0.4 } },
      },
    });
    for (const id of [a.id, b.id]) {
      expect(state(id, 'hover')!.overrides.appearance).toEqual({ fill: green });
      expect(state(id, 'disabled')!.overrides.appearance).toEqual({ opacity: 0.4 });
    }
    history.undo();
    expect(state(b.id, 'hover')!.overrides.appearance).toEqual({ fill: blue });
    expect(state(b.id, 'disabled')).toBeUndefined();
  });

  it('leave a state changed or removed by hand as the object’s own, until it is reset', () => {
    const { history, a, b, link, look, state, button } = course();
    link(a.id);
    link(b.id);
    // B's Hover by hand, through the Format panel while its Hover is edited.
    history.execute('object.update', {
      objectId: b.id,
      stateId: 'hover',
      changes: { props: { appearance: { ...button(b.id).props.appearance, fill: green } } },
    });
    expect(button(b.id).style!.own).toEqual(['hover']);
    // A's Down removed by hand.
    history.execute('state.remove', { objectId: a.id, stateId: 'down' });
    expect(button(a.id).style!.own).toEqual(['down']);

    const changed: StyleLook = { ...look, states: { hover: { fill: red }, down: { fill: blue } } };
    history.execute('style.update', { styleId: 'style_primary', look: changed });
    expect(state(b.id, 'hover')!.overrides.appearance).toEqual({ fill: green });
    expect(state(b.id, 'down')!.overrides.appearance).toEqual({ fill: blue });
    expect(state(a.id, 'hover')!.overrides.appearance).toEqual({ fill: red });
    expect(state(a.id, 'down')).toBeUndefined();

    // Reset to the style: its states again, nothing its own.
    history.execute('object.update', {
      objectId: b.id,
      changes: {
        props: styledChanges(button(b.id), changed)!,
        style: { id: 'style_primary', own: [] },
      },
    });
    expect(state(b.id, 'hover')!.overrides.appearance).toEqual({ fill: red });
    expect(button(b.id).style!.own).toEqual([]);
  });

  it('mark nothing for a state the style does not have, as before', () => {
    const { history, b, button, link } = course();
    link(b.id);
    // Visited: not one of the style's states.
    history.execute('state.add', {
      objectId: b.id,
      state: { id: 'visited', name: 'Visited', overrides: {} },
    });
    history.execute('state.update', {
      objectId: b.id,
      stateId: 'visited',
      changes: { overrides: { appearance: { fill: green } } },
    });
    expect(button(b.id).style!.own).toEqual([]);
    history.execute('state.update', {
      objectId: b.id,
      stateId: 'hover',
      changes: { overrides: { appearance: { fill: green } } },
    });
    expect(button(b.id).style!.own).toEqual(['hover']);
  });

  it('fit shapes too, and nothing else', () => {
    const look = lookOf(source())!;
    const shape = createShapeObject({ kind: 'rect' }, {}, 'Box');
    expect(styledStates(shape, look)!.map((each) => each.id)).toEqual(['normal', 'hover', 'down']);
    expect(styledStates(shape, { appearance: look.appearance! })).toBeNull();
  });

  it('load from files of format 50, which have none', () => {
    const project = createEmptyProject();
    const old = JSON.parse(JSON.stringify(project)) as Record<string, unknown>;
    old['formatVersion'] = 50;
    expect(parseProject(migrateToCurrent(old)).styles).toEqual([]);
  });
});
