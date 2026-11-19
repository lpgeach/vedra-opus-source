import { triggerReferencesAny } from '@eloquent/model';
import type { Project } from '@eloquent/model';

export type PreviewScope =
  { kind: 'project' } | { kind: 'scene'; sceneId: string } | { kind: 'slide'; slideId: string };

/**
 * The part of a project a preview plays: all of it, one scene or one slide.
 * Triggers that pointed at slides left out are dropped, so the result is a
 * valid project on its own. An id that does not exist gives the whole project.
 */
export function scopeProject(project: Project, scope: PreviewScope): Project {
  if (scope.kind === 'project') return project;
  // A question bank's slide plays on its own, as the course's only slide (P7.6).
  const banked =
    scope.kind === 'slide'
      ? project.banks.flatMap((bank) => bank.slides).find((slide) => slide.id === scope.slideId)
      : undefined;
  if (banked) {
    const others = new Set(
      [...project.scenes, ...project.banks]
        .flatMap((scene) => scene.slides.map((slide) => slide.id))
        .filter((id) => id !== banked.id),
    );
    return {
      ...project,
      scenes: [
        {
          id: project.scenes[0]?.id ?? 'scene_preview',
          title: 'Preview',
          slides: [
            {
              ...banked,
              triggers: banked.triggers.filter((trigger) => !triggerReferencesAny(trigger, others)),
            },
          ],
        },
      ],
      banks: [],
    };
  }
  const scenes = project.scenes
    .map((scene) => {
      if (scope.kind === 'scene') return scene.id === scope.sceneId ? scene : null;
      const slides = scene.slides.filter((slide) => slide.id === scope.slideId);
      return slides.length > 0 ? { ...scene, slides } : null;
    })
    .filter((scene) => scene !== null);
  if (scenes.length === 0) return project;

  const kept = new Set(scenes.flatMap((scene) => scene.slides.map((slide) => slide.id)));
  const removed = new Set(
    project.scenes
      .flatMap((scene) => scene.slides.map((slide) => slide.id))
      .filter((id) => !kept.has(id)),
  );
  return {
    ...project,
    scenes: scenes.map((scene) => ({
      ...scene,
      slides: scene.slides.map((slide) => ({
        ...slide,
        triggers: slide.triggers.filter((trigger) => !triggerReferencesAny(trigger, removed)),
      })),
    })),
  };
}
