import { createEngine } from '@eloquent/engine';
import type { Project } from '@eloquent/model';

/**
 * The ids of the objects the engine shows on one of a slide's layers with that
 * layer's playhead at `seconds` (the base layer unless `layerId` names an
 * overlay). This asks the real engine, so the stage while scrubbing matches
 * preview and published courses by construction. Null when the slide or layer
 * is not in the project.
 */
export function visibleAt(
  project: Project,
  slideId: string,
  seconds: number,
  layerId?: string,
): Set<string> | null {
  const engine = createEngine(project);
  try {
    engine.jumpToSlide(slideId);
    if (layerId) engine.showLayer(layerId);
  } catch {
    return null;
  }
  const wanted = (layers: ReturnType<typeof engine.getView>['layers']) =>
    layerId ? layers.find((layer) => layer.id === layerId) : layers[0];
  const layer = wanted(engine.getView().layers);
  if (!layer) return null;
  engine.seek(layer.id, seconds);
  const after = wanted(engine.getView().layers)!;
  return new Set(after.objects.filter((object) => object.visible).map((object) => object.id));
}
