import { describe, expect, it } from 'vitest';
import {
  createBank,
  createEmptyProject,
  createGroupObject,
  createId,
  createLayer,
  createQuestionSlide,
  createResultSlide,
  createShapeObject,
  createSlide,
} from './index';
import { courseTotals, trackingAttention } from './course-totals';

/** The Course Settings page's totals and marks (docs/briefs/B21-course-settings.md). */

const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

describe('courseTotals', () => {
  it('counts slides, objects (inside groups and on layers too), triggers, variables and media', () => {
    const project = createEmptyProject();
    const first = project.scenes[0]!.slides[0]!;
    first.baseLayer.objects.push(
      createShapeObject({ kind: 'rect' }),
      createGroupObject([
        createShapeObject({ kind: 'rect' }),
        createShapeObject({ kind: 'ellipse' }),
      ]),
    );
    const layer = createLayer('Pop-up');
    layer.objects.push(createShapeObject({ kind: 'rect' }));
    first.layers.push(layer);
    // Two triggers, borrowed from a result slide's own.
    first.triggers.push(...copy(createResultSlide(project.stage).triggers.slice(0, 2)));
    project.scenes[0]!.slides.push(createSlide());
    project.variables.push({ id: createId('var'), name: 'Score', type: 'number', default: 0 });
    project.assets['a'.repeat(64)] = {
      kind: 'image',
      fileName: 'picture.png',
      ext: 'png',
      mimeType: 'image/png',
      byteLength: 10,
    };
    expect(courseTotals(project)).toEqual({
      slides: 2,
      // A shape, a group and its two, and one on the layer.
      objects: 5,
      triggers: 2,
      variables: 1,
      questions: 0,
      media: 1,
    });
  });

  it('counts question slides in the scenes and in the banks', () => {
    const project = createEmptyProject();
    project.scenes[0]!.slides.push(createQuestionSlide('trueFalse', project.stage));
    // A new bank starts with one question; a second added.
    const bank = createBank('Bank', project.stage);
    bank.slides.push(createQuestionSlide('multipleChoice', project.stage));
    project.banks.push(bank);
    expect(courseTotals(project).questions).toBe(3);
    // The banks' slides are not the course's slides.
    expect(courseTotals(project).slides).toBe(2);
  });
});

describe('trackingAttention', () => {
  it('is empty for a new course', () => {
    expect(trackingAttention(createEmptyProject())).toEqual([]);
  });

  it('marks completion by a result slide the course no longer has', () => {
    const project = createEmptyProject();
    const result = createResultSlide(project.stage);
    project.scenes[0]!.slides.push(result);
    project.tracking.completion = { kind: 'result', slide: result.id };
    expect(trackingAttention(project)).toEqual([]);
    project.scenes[0]!.slides.pop();
    expect(trackingAttention(project)).toEqual(['missingResultSlide']);
  });

  it('marks completion only by a trigger when no trigger completes the course', () => {
    const project = createEmptyProject();
    project.tracking.completion = { kind: 'trigger' };
    expect(trackingAttention(project)).toEqual(['noCompletingTrigger']);
    // A trigger that completes it, borrowed from a result slide's own and changed.
    const result = createResultSlide(project.stage);
    const trigger = copy(result.triggers[0]!);
    trigger.action = { type: 'completeCourse' };
    project.scenes[0]!.slides[0]!.triggers.push(trigger);
    expect(trackingAttention(project)).toEqual([]);
  });
});
