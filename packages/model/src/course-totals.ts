/**
 * What the Course Settings page counts and marks (docs/briefs/B21-course-settings.md).
 */
import type { Project } from './schema';
import { allSlides, everySlide, forEachObject, slideLayers } from './traverse';

export interface CourseTotals {
  /** Slides in the scenes. */
  slides: number;
  /** Objects on those slides' layers, the objects inside groups included. */
  objects: number;
  /** Triggers on those slides. */
  triggers: number;
  variables: number;
  /** Question slides in the scenes and the question banks. */
  questions: number;
  /** Media files in the project. */
  media: number;
}

export function courseTotals(project: Project): CourseTotals {
  const slides = allSlides(project).map(({ slide }) => slide);
  let objects = 0;
  for (const slide of slides) {
    for (const { layer } of slideLayers(slide)) forEachObject(layer.objects, () => objects++);
  }
  return {
    slides: slides.length,
    objects,
    triggers: slides.reduce((sum, slide) => sum + slide.triggers.length, 0),
    variables: project.variables.length,
    questions: everySlide(project).filter(({ slide }) => slide.question !== null).length,
    media: Object.keys(project.assets).length,
  };
}

/** Why the course's tracking needs the author's attention. */
export type TrackingAttention =
  /** Completion is by a result slide the course no longer has. */
  | 'missingResultSlide'
  /** Completion is only by a trigger, and no trigger completes the course. */
  | 'noCompletingTrigger';

/** Whether any value inside holds an action of this type, however deeply nested. */
function holdsAction(value: unknown, type: string): boolean {
  if (Array.isArray(value)) return value.some((each) => holdsAction(each, type));
  if (value === null || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  if (record['type'] === type) return true;
  return Object.values(record).some((each) => holdsAction(each, type));
}

/** What in the course's tracking needs attention; empty when nothing does. */
export function trackingAttention(project: Project): TrackingAttention[] {
  const { completion } = project.tracking;
  const found: TrackingAttention[] = [];
  if (completion.kind === 'result') {
    const exists = allSlides(project).some(
      ({ slide }) => slide.id === completion.slide && slide.result?.kind === 'graded',
    );
    if (!exists) found.push('missingResultSlide');
  }
  if (completion.kind === 'trigger') {
    const completes = everySlide(project).some(({ slide }) =>
      holdsAction(slide.triggers, 'completeCourse'),
    );
    const onMasters = project.masters.some((master) => holdsAction(master, 'completeCourse'));
    if (!completes && !onMasters) found.push('noCompletingTrigger');
  }
  return found;
}
