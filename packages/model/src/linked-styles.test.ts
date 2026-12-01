import { describe, expect, it } from 'vitest';
import {
  createButtonObject,
  createEmptyProject,
  createHistory,
  lookOf,
  styledChanges,
} from './index';
import type { ButtonObject, Project, StyleLook } from './index';

/** Linked styles (docs/briefs/B57-linked-styles.md). */

const red = { kind: 'solid', color: '#cc0000' } as const;
const blue = { kind: 'solid', color: '#0044cc' } as const;

function course() {
  const project: Project = createEmptyProject();
  const a = createButtonObject('A');
  const b = createButtonObject('B');
  project.scenes[0]!.slides[0]!.baseLayer.objects.push(a, b);
  const look = lookOf(a)!;
  project.styles.push({ id: 'style_primary', name: 'Primary', look });
  const history = createHistory(project);
  const link = (id: string) =>
    history.execute('object.update', {
      objectId: id,
      changes: { props: styledChanges(a, look)!, style: { id: 'style_primary', own: [] } },
    });
  link(a.id);
  link(b.id);
  const button = (id: string) =>
    history.project.scenes[0]!.slides[0]!.baseLayer.objects.find(
      (o) => o.id === id,
    ) as ButtonObject;
  const newLook = (changes: Partial<StyleLook>): StyleLook => ({ ...look, ...changes });
  return { history, a, b, button, look, newLook };
}

describe('linked styles', () => {
  it('changes every object following the style, but what each changed by hand', () => {
    const { history, a, b, button, look, newLook } = course();
    // B's corners by hand: its own from now on.
    history.execute('object.update', { objectId: b.id, changes: { props: { cornerRadius: 20 } } });
    expect(button(b.id).style).toEqual({ id: 'style_primary', own: ['cornerRadius'] });
    expect(button(a.id).style!.own).toEqual([]);

    history.execute('style.update', {
      styleId: 'style_primary',
      look: newLook({ appearance: { ...look.appearance!, fill: red }, cornerRadius: 2 }),
    });
    expect(button(a.id).props.appearance.fill).toEqual(red);
    expect(button(b.id).props.appearance.fill).toEqual(red);
    expect(button(a.id).props.cornerRadius).toBe(2);
    expect(button(b.id).props.cornerRadius).toBe(20);

    // One undo puts the style and every object back.
    history.undo();
    expect(button(a.id).props.appearance.fill).not.toEqual(red);
    expect(button(a.id).props.cornerRadius).toBe(look.cornerRadius);
  });

  it('marks nothing as the object’s own when the change is the style’s, the same value, or in a state', () => {
    const { history, a, button, look } = course();
    history.execute('object.update', {
      objectId: a.id,
      changes: { props: { cornerRadius: look.cornerRadius } },
    });
    expect(button(a.id).style!.own).toEqual([]);
    history.execute('state.add', {
      objectId: a.id,
      state: { id: 'hover', name: 'Hover', overrides: {} },
    });
    history.execute('object.update', {
      objectId: a.id,
      stateId: 'hover',
      changes: { props: { appearance: { ...button(a.id).props.appearance, fill: blue } } },
    });
    expect(button(a.id).style!.own).toEqual([]);
    // Reset to the style: its look again, nothing its own.
    history.execute('object.update', { objectId: a.id, changes: { props: { cornerRadius: 30 } } });
    history.execute('object.update', {
      objectId: a.id,
      changes: {
        props: styledChanges(button(a.id), look)!,
        style: { id: 'style_primary', own: [] },
      },
    });
    expect(button(a.id).props.cornerRadius).toBe(look.cornerRadius);
    expect(button(a.id).style!.own).toEqual([]);
  });

  it('removing a style leaves its objects as they are, following none; a link to no style is refused', () => {
    const { history, a, button } = course();
    const fill = button(a.id).props.appearance.fill;
    history.execute('style.remove', { styleId: 'style_primary' });
    expect(button(a.id).style).toBeUndefined();
    expect(button(a.id).props.appearance.fill).toEqual(fill);
    expect(() =>
      history.execute('object.update', {
        objectId: a.id,
        changes: { style: { id: 'style_gone', own: [] } },
      }),
    ).toThrow(/No style/);
  });

  it('detaching keeps the look and follows no style', () => {
    const { history, a, button } = course();
    history.execute('object.update', { objectId: a.id, changes: { style: null } });
    expect(button(a.id).style).toBeUndefined();
  });

  it('an object from another course, following a style this one has not, follows none', () => {
    const { history } = course();
    const pasted = createButtonObject('Pasted');
    pasted.style = { id: 'style_elsewhere', own: [] };
    const layerId = history.project.scenes[0]!.slides[0]!.baseLayer.id;
    history.execute('object.add', { layerId, object: pasted });
    const added = history.project.scenes[0]!.slides[0]!.baseLayer.objects.at(-1)!;
    expect(added.id).toBe(pasted.id);
    expect(added.style).toBeUndefined();
  });
});
