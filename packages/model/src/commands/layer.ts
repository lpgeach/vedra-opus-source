import { allLayers, triggerReferencesAny } from '../find';
import { cuePointSchema } from '../schema';
import type { Project } from '../schema';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import { assertIdsAreNew, assertValid } from './util';

function requireLayer(project: Project, layerId: string) {
  const found = allLayers(project).find(({ layer }) => layer.id === layerId);
  if (!found) throw new CommandError(`No layer with id "${layerId}"`);
  return found;
}

function requireCuePoint(project: Project, cuePointId: string) {
  for (const location of allLayers(project)) {
    const index = location.layer.timeline.cuePoints.findIndex((cue) => cue.id === cuePointId);
    if (index >= 0) return { ...location, index, cue: location.layer.timeline.cuePoints[index]! };
  }
  throw new CommandError(`No cue point with id "${cuePointId}"`);
}

function assertTime(time: number, duration: number): void {
  if (!Number.isFinite(time) || time < 0 || time > duration) {
    throw new CommandError(`A cue point must lie within the timeline (0–${duration} s)`);
  }
}

export const layerCommands: Pick<
  CommandHandlers,
  'layer.setDuration' | 'cuePoint.add' | 'cuePoint.update' | 'cuePoint.remove'
> = {
  'layer.setDuration': (draft, { layerId, duration }) => {
    const { layer } = requireLayer(draft, layerId);
    if (!Number.isFinite(duration) || duration <= 0) {
      throw new CommandError('A timeline must be longer than zero seconds');
    }
    layer.timeline.duration = duration;
    // Cue points cannot sit beyond the end; they move back to it.
    for (const cue of layer.timeline.cuePoints) cue.time = Math.min(cue.time, duration);
  },

  'cuePoint.add': (draft, { layerId, cuePoint }) => {
    const { layer } = requireLayer(draft, layerId);
    assertValid(cuePointSchema, cuePoint, 'cue point');
    assertIdsAreNew(draft, [cuePoint.id]);
    assertTime(cuePoint.time, layer.timeline.duration);
    layer.timeline.cuePoints.push(cuePoint);
  },

  'cuePoint.update': (draft, { cuePointId, changes }) => {
    const { cue, layer } = requireCuePoint(draft, cuePointId);
    if (changes.name !== undefined) {
      if (changes.name.length === 0) throw new CommandError('A cue point name cannot be empty');
      cue.name = changes.name;
    }
    if (changes.time !== undefined) {
      assertTime(changes.time, layer.timeline.duration);
      cue.time = changes.time;
    }
  },

  'cuePoint.remove': (draft, { cuePointId }) => {
    const { layer, slide, index } = requireCuePoint(draft, cuePointId);
    layer.timeline.cuePoints.splice(index, 1);
    if (slide) {
      const gone = new Set([cuePointId]);
      slide.triggers = slide.triggers.filter((trigger) => !triggerReferencesAny(trigger, gone));
    }
  },
};
