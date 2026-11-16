import { createEngine } from '@eloquent/engine';
import type { Project } from '@eloquent/model';

/**
 * The ids of the base-layer objects the engine shows on `slideId` with the
 * playhead at `seconds`. This asks the real engine, so the stage while
 * scrubbing matches preview and published courses by construction.
 * Null when the slide is not in the project.
 */
export function visibleAt(project: Project, slideId: string, seconds: number): Set<string> | null {
  const engine = createEngine(project);
  try {
    engine.jumpToSlide(slideId);
  } catch {
    return null;
  }
  const base = engine.getView().layers[0];
  if (!base) return null;
  engine.seek(base.id, seconds);
  const after = engine.getView().layers[0]!;
  return new Set(after.objects.filter((object) => object.visible).map((object) => object.id));
}
