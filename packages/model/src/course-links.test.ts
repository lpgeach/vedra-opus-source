import { describe, expect, it } from 'vitest';
import { createEmptyProject, createSlide, createTextObject } from './index';
import type { JumpTarget, Project, Slide, Trigger } from './index';
import { courseLinks, unresolvedLinks } from './links';

/** The Overview's link types and unresolved jumps (docs/briefs/B25-overview.md). */

function jump(slide: Slide, id: string, event: Trigger['event'], target: JumpTarget): Trigger {
  return {
    id,
    owner: { kind: 'slide', id: slide.id },
    event,
    action: { type: 'jumpToSlide', target },
    conditions: null,
    otherwise: null,
    enabled: true,
  };
}

function course(): { project: Project; a: Slide; b: Slide; c: Slide } {
  const project = createEmptyProject();
  const a = project.scenes[0]!.slides[0]!;
  const b = createSlide('B');
  const c = createSlide('C');
  project.scenes[0]!.slides.push(b, c);
  for (const slide of [a, b, c]) {
    slide.properties.controls = { previous: false, next: false };
  }
  return { project, a, b, c };
}

describe('courseLinks', () => {
  it('sorts links into the player’s next, a click, and any other jump', () => {
    const { project, a, b, c } = course();
    a.properties.controls.next = true;
    const button = createTextObject('Go');
    b.baseLayer.objects.push(button);
    b.triggers.push(
      jump(
        b,
        'trigger_click',
        { type: 'click', object: button.id },
        { kind: 'slide', slide: a.id },
      ),
      jump(b, 'trigger_time', { type: 'timelineEnd', layer: b.baseLayer.id }, { kind: 'next' }),
    );
    c.properties.advance = 'auto';
    expect(courseLinks(project)).toEqual([
      { from: a.id, to: b.id, type: 'next' },
      { from: b.id, to: a.id, type: 'click' },
      { from: b.id, to: c.id, type: 'jump' },
    ]);
  });
});

describe('unresolvedLinks', () => {
  it('lists jumps with nowhere to go: next from the last slide, previous from the first', () => {
    const { project, a, c } = course();
    a.triggers.push(
      jump(a, 'trigger_back', { type: 'timelineEnd', layer: a.baseLayer.id }, { kind: 'previous' }),
    );
    c.triggers.push(
      jump(c, 'trigger_on', { type: 'timelineEnd', layer: c.baseLayer.id }, { kind: 'next' }),
    );
    expect(unresolvedLinks(project)).toEqual([
      { from: a.id, trigger: 'trigger_back' },
      { from: c.id, trigger: 'trigger_on' },
    ]);
    expect(courseLinks(project)).toEqual([]);
  });
});
