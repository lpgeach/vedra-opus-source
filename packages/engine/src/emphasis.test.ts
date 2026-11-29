import {
  createEmphasis,
  createEmptyProject,
  createId,
  createScene,
  createShapeObject,
  createSlide,
} from '@vedraopus/model';
import type { SceneObject, Trigger } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { createEngine } from './index';

/** Emphasis animations (docs/briefs/B38-emphasis.md). */

const play = (object: SceneObject, emphasis: string, on: SceneObject = object): Trigger => ({
  id: createId('trigger'),
  owner: { kind: 'object', id: on.id },
  event: { type: 'click', object: on.id },
  action: { type: 'playEmphasis', object: object.id, emphasis },
  conditions: null,
  otherwise: null,
  enabled: true,
});

/** A 10 s slide with `objects`; `at(s)` moves the clock on. */
function setup(objects: SceneObject[], triggers: Trigger[] = []) {
  const project = createEmptyProject('Emphasis');
  const slide = createSlide('One');
  slide.baseLayer.timeline.duration = 10;
  slide.baseLayer.objects.push(...objects);
  slide.triggers.push(...triggers);
  project.scenes = [{ ...createScene(), slides: [slide, createSlide('Two')] }];
  const engine = createEngine(project);
  let now = 0;
  engine.tick(now);
  const at = (seconds: number) => {
    now += seconds * 1000;
    engine.tick(now);
  };
  const view = (id: string) =>
    engine
      .getView()
      .layers.flatMap((layer) => layer.objects)
      .find((each) => each.id === id)!;
  return { engine, slide, at, view };
}

describe('an emphasis on the timeline', () => {
  it('plays from its start for its length times its plays, and follows the playhead when seeking', () => {
    const box = createShapeObject({ kind: 'rect' });
    const pulse = { ...createEmphasis('pulse', 2), duration: 0.5, repeat: 2 };
    box.animations.emphasis = [pulse];
    const { engine, slide, at, view } = setup([box]);
    at(1.5);
    expect(view(box.id).emphasis).toBeUndefined();
    at(0.75); // 2.25 s: 0.25 s in
    expect(view(box.id).emphasis!.id).toBe(pulse.id);
    expect(view(box.id).emphasis!.time).toBeCloseTo(0.25);
    at(0.5); // 2.75 s: in its second play
    expect(view(box.id).emphasis!.time).toBeCloseTo(0.75);
    at(0.5); // 3.25 s: over (2 × 0.5 s from 2 s)
    expect(view(box.id).emphasis).toBeUndefined();
    engine.seek(slide.baseLayer.id, 2.4);
    expect(view(box.id).emphasis!.time).toBeCloseTo(0.4);
  });

  it('a trigger-only emphasis does not play on the timeline', () => {
    const box = createShapeObject({ kind: 'rect' });
    box.animations.emphasis = [createEmphasis('spin', null)];
    const { at, view } = setup([box]);
    for (let i = 0; i < 20; i++) {
      at(0.5);
      expect(view(box.id).emphasis).toBeUndefined();
    }
  });
});

describe('Play emphasis', () => {
  it('plays when its trigger fires, moves on with the clock and ends after its length', () => {
    const box = createShapeObject({ kind: 'rect' });
    const button = createShapeObject({ kind: 'ellipse' });
    const wobble = { ...createEmphasis('wobble', null), duration: 1 };
    box.animations.emphasis = [wobble];
    const { engine, at, view } = setup([box, button], [play(box, wobble.id, button)]);
    at(1);
    expect(engine.pointer('click', button.id)).toBe(true);
    expect(view(box.id).emphasis).toEqual({ id: wobble.id, time: 0 });
    at(0.4);
    expect(view(box.id).emphasis!.time).toBeCloseTo(0.4);
    at(0.7);
    expect(view(box.id).emphasis).toBeUndefined();
  });

  it('wins over one on the timeline while it lasts, and pauses with its layer', () => {
    const box = createShapeObject({ kind: 'rect' });
    const onTimeline = { ...createEmphasis('pulse', 0), duration: 10 };
    const flash = { ...createEmphasis('flash', null), duration: 2 };
    box.animations.emphasis = [onTimeline, flash];
    const { engine, slide, at, view } = setup([box], [play(box, flash.id)]);
    at(1);
    expect(view(box.id).emphasis!.id).toBe(onTimeline.id);
    engine.pointer('click', box.id);
    at(0.5);
    expect(view(box.id).emphasis).toEqual({ id: flash.id, time: 0.5 });
    engine.setPaused(slide.baseLayer.id, true);
    at(1);
    expect(view(box.id).emphasis!.time).toBeCloseTo(0.5);
    engine.setPaused(slide.baseLayer.id, false);
    at(2);
    expect(view(box.id).emphasis!.id).toBe(onTimeline.id);
  });
});
