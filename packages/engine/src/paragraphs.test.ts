import {
  createEffect,
  createEmptyProject,
  createScene,
  createSlide,
  createTextObject,
} from '@vedraopus/model';
import type { SceneObject } from '@vedraopus/model';
import { describe, expect, it } from 'vitest';
import { effectLength } from './animation';
import { createEngine } from './index';

/** Timing for paragraph animations (docs/briefs/B55-paragraph-timing.md). */

/** Two slides of 10 s, `objects` on the first; `at(s)` moves the clock on. */
function setup(objects: SceneObject[]) {
  const project = createEmptyProject('Paragraphs');
  const slides = [createSlide('One'), createSlide('Two')];
  for (const slide of slides) slide.baseLayer.timeline.duration = 10;
  slides[0]!.baseLayer.objects.push(...objects);
  project.scenes = [{ ...createScene(), slides }];
  const engine = createEngine(project);
  let now = 0;
  engine.tick(now);
  const at = (seconds: number) => {
    now += seconds * 1000;
    engine.tick(now);
  };
  const view = () => engine.getView();
  const effect = (id: string) =>
    view()
      .layers.flatMap((layer) => layer.objects)
      .find((each) => each.id === id)!.effect;
  const playhead = () => view().layers[0]!.playhead;
  return { engine, slides, at, effect, playhead, view };
}

const threeParagraphs = (
  paragraphs: Partial<{ paragraphGap: number; paragraphOnClick: boolean }>,
) => {
  const text = createTextObject('First\nSecond\nThird');
  text.timing = { start: 1, duration: 'untilEnd' };
  text.animations.entrance = { ...createEffect('fade', 0.5), byParagraph: true, ...paragraphs };
  return text;
};

describe('paragraphs one after another, with a gap (B55)', () => {
  it('takes each paragraph and the gaps between them', () => {
    const text = threeParagraphs({ paragraphGap: 1 });
    // 0.5 + 1 + 0.5 + 1 + 0.5.
    expect(effectLength(text, text.animations.entrance!)).toBeCloseTo(3.5);
    expect(effectLength(threeParagraphs({}), threeParagraphs({}).animations.entrance!)).toBeCloseTo(
      1.5,
    );
    const { at, effect } = setup([text]);
    at(1 + 2);
    expect(effect(text.id)).toEqual({ phase: 'entrance', time: expect.closeTo(2, 5) });
    at(1.6);
    expect(effect(text.id)).toBeUndefined();
  });
});

describe('paragraphs on clicks (B55)', () => {
  it('waits at the object: the first paragraph with the timeline, each of the others on a click or Next', () => {
    const text = threeParagraphs({ paragraphOnClick: true, paragraphGap: 2 });
    const { engine, at, effect, playhead, view } = setup([text]);

    at(1.2);
    // The timeline stopped where the text starts, its first paragraph under way.
    expect(playhead()).toBeCloseTo(1);
    expect(effect(text.id)!.time).toBeCloseTo(0.2);
    at(3);
    // Still waiting: the first in, the second held at its start (the gap does not apply).
    expect(playhead()).toBeCloseTo(1);
    expect(effect(text.id)!.time).toBeCloseTo(0.5);
    // Not paused by the learner: the Play button stays as it was; Next is offered.
    expect(view().layers[0]!.paused).toBe(false);
    expect(view().canNext).toBe(true);

    // A click anywhere on the slide brings the second.
    expect(engine.stageClick()).toBe(true);
    at(0.25);
    expect(effect(text.id)!.time).toBeCloseTo(0.75);
    expect(playhead()).toBeCloseTo(1);

    // Next brings the last, without leaving the slide; the timeline carries on.
    const slideId = view().slideId;
    expect(engine.next()).toBe(true);
    expect(view().slideId).toBe(slideId);
    at(0.25);
    expect(effect(text.id)!.time).toBeCloseTo(1.25);
    expect(playhead()).toBeCloseTo(1.25);
    at(1);
    expect(effect(text.id)).toBeUndefined();
    // Nothing waits now: a click is just a click, and Next moves on.
    expect(engine.stageClick()).toBe(false);
    engine.next();
    expect(view().slideId).not.toBe(slideId);
  });

  it('follows the playhead again when the seekbar moves it', () => {
    const text = threeParagraphs({ paragraphOnClick: true });
    const { engine, slides, at, effect, playhead } = setup([text]);
    at(1.5);
    expect(playhead()).toBeCloseTo(1);
    engine.seek(slides[0]!.baseLayer.id, 1.75);
    expect(effect(text.id)!.time).toBeCloseTo(0.75);
    at(0.5);
    // Moved on: past where it waited, so it does not wait again.
    expect(playhead()).toBeCloseTo(2.25);
  });

  it('a single paragraph does not wait', () => {
    const text = createTextObject('Only one');
    text.timing = { start: 1, duration: 'untilEnd' };
    text.animations.entrance = {
      ...createEffect('fade', 0.5),
      byParagraph: true,
      paragraphOnClick: true,
    };
    const { at, playhead } = setup([text]);
    at(2);
    expect(playhead()).toBeCloseTo(2);
  });
});
