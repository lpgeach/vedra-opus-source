import { describe, expect, it } from 'vitest';
import {
  cloneSlide,
  createEmphasis,
  createEmptyProject,
  createHistory,
  createId,
  createShapeObject,
  migrateToCurrent,
  parseProject,
  ProjectValidationError,
} from './index';
import type { Project, SceneObject, Trigger } from './index';

/** Emphasis animations in the saved format (docs/briefs/B38-emphasis.md). */

const play = (object: SceneObject, emphasis: string): Trigger => ({
  id: createId('trigger'),
  owner: { kind: 'object', id: object.id },
  event: { type: 'click', object: object.id },
  action: { type: 'playEmphasis', object: object.id, emphasis },
  conditions: null,
  otherwise: null,
  enabled: true,
});

function projectWith(object: SceneObject, triggers: Trigger[] = []): Project {
  const project = createEmptyProject('Emphasis');
  const slide = project.scenes[0]!.slides[0]!;
  slide.baseLayer.objects.push(object);
  slide.triggers.push(...triggers);
  return project;
}

const issues = (project: Project): string[] => {
  try {
    parseProject(JSON.parse(JSON.stringify(project)));
    return [];
  } catch (error) {
    if (error instanceof ProjectValidationError) return error.issues.map((issue) => issue.message);
    throw error;
  }
};

describe('emphasis in the saved format', () => {
  it('keeps each kind, on the timeline or only by a trigger', () => {
    const box = createShapeObject({ kind: 'rect' });
    box.animations.emphasis = [
      createEmphasis('pulse', 1.5),
      createEmphasis('wobble'),
      createEmphasis('grow', null),
      { ...createEmphasis('spin'), duration: 2, repeat: 3 },
      createEmphasis('flash'),
    ];
    expect(issues(projectWith(box))).toEqual([]);
  });

  it('refuses a length, a count of plays or a start out of range', () => {
    for (const bad of [
      { duration: 0 },
      { duration: 11 },
      { repeat: 0 },
      { repeat: 1.5 },
      { start: -1 },
    ]) {
      const box = createShapeObject({ kind: 'rect' });
      box.animations.emphasis = [{ ...createEmphasis('pulse'), ...bad }];
      expect(issues(projectWith(box)).length).toBeGreaterThan(0);
    }
  });

  it('gives every object of an older project an empty list (migration 41 to 42)', () => {
    const project = projectWith(createShapeObject({ kind: 'rect' }));
    const old = JSON.parse(JSON.stringify({ ...project, formatVersion: 41 })) as {
      scenes: { slides: { baseLayer: { objects: { animations: Record<string, unknown> }[] } }[] }[];
    };
    delete old.scenes[0]!.slides[0]!.baseLayer.objects[0]!.animations['emphasis'];
    const migrated = parseProject(migrateToCurrent(old));
    expect(migrated.scenes[0]!.slides[0]!.baseLayer.objects[0]!.animations.emphasis).toEqual([]);
  });

  it('checks that a Play emphasis trigger names an emphasis the object has', () => {
    const box = createShapeObject({ kind: 'rect' });
    const pulse = createEmphasis('pulse');
    box.animations.emphasis = [pulse];
    expect(issues(projectWith(box, [play(box, pulse.id)]))).toEqual([]);
    expect(issues(projectWith(box, [play(box, 'emphasis_nope')])).join(' ')).toContain(
      'has no emphasis "emphasis_nope"',
    );
  });
});

describe('emphasis and commands', () => {
  it('removes the triggers that play an emphasis when it is deleted, and undo brings both back', () => {
    const box = createShapeObject({ kind: 'rect' });
    const pulse = createEmphasis('pulse');
    const spin = createEmphasis('spin');
    box.animations.emphasis = [pulse, spin];
    const history = createHistory(
      parseProject(projectWith(box, [play(box, pulse.id), play(box, spin.id)])),
      {
        validate: true,
      },
    );
    const slide = () => history.project.scenes[0]!.slides[0]!;
    history.execute('object.update', {
      objectId: box.id,
      changes: { animations: { ...box.animations, emphasis: [spin] } },
    });
    expect(slide().triggers.map((each) => each.action)).toEqual([
      { type: 'playEmphasis', object: box.id, emphasis: spin.id },
    ]);
    history.undo();
    expect(slide().triggers).toHaveLength(2);
  });

  it('gives a copied slide’s emphases new ids, and its triggers follow them', () => {
    const box = createShapeObject({ kind: 'rect' });
    const pulse = createEmphasis('pulse');
    box.animations.emphasis = [pulse];
    const project = projectWith(box, [play(box, pulse.id)]);
    const copy = cloneSlide(project.scenes[0]!.slides[0]!);
    const copied = copy.baseLayer.objects[0]!;
    expect(copied.animations.emphasis[0]!.id).not.toBe(pulse.id);
    expect(copy.triggers[0]!.action).toEqual({
      type: 'playEmphasis',
      object: copied.id,
      emphasis: copied.animations.emphasis[0]!.id,
    });
  });
});
