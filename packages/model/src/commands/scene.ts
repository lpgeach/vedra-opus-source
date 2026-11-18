import { idsInScene, idsInSlide, triggerReferencesAny } from '../find';
import type { Project } from '../schema';
import { questionPartIds } from '../questions';
import { sceneSchema, slideSchema } from '../schema';
import { allSlides } from '../traverse';
import { CommandError } from './types';
import type { CommandHandlers } from './types';
import {
  assertIdsAreNew,
  assertValid,
  insertionIndex,
  moveWithin,
  requireScene,
  requireSlide,
} from './util';

/**
 * After slides have been taken out of the project, drop every remaining
 * trigger that depended on them (in practice: jumps to a removed slide), so
 * the project never holds a reference to something that is gone.
 */
function removeTriggersReferencing(project: Project, removedIds: ReadonlySet<string>): void {
  for (const { slide } of allSlides(project)) {
    if (!slide.triggers.some((trigger) => triggerReferencesAny(trigger, removedIds))) continue;
    slide.triggers = slide.triggers.filter((trigger) => !triggerReferencesAny(trigger, removedIds));
  }
}

type SceneCommands = Pick<
  CommandHandlers,
  | 'scene.add'
  | 'scene.remove'
  | 'scene.rename'
  | 'scene.move'
  | 'slide.add'
  | 'slide.remove'
  | 'slide.rename'
  | 'slide.setQuestion'
  | 'slide.setProperties'
  | 'slide.move'
>;

export const sceneCommands: SceneCommands = {
  'scene.add': (draft, { scene, index }) => {
    assertValid(sceneSchema, scene, 'scene');
    assertIdsAreNew(draft, idsInScene(scene));
    draft.scenes.splice(insertionIndex(index, draft.scenes.length), 0, scene);
  },

  'scene.remove': (draft, { sceneId }) => {
    const { scene, index } = requireScene(draft, sceneId);
    if (draft.scenes.length === 1) throw new CommandError('A project must keep at least one scene');
    const removedIds = new Set(idsInScene(scene));
    draft.scenes.splice(index, 1);
    removeTriggersReferencing(draft, removedIds);
  },

  'scene.rename': (draft, { sceneId, title }) => {
    requireScene(draft, sceneId).scene.title = title;
  },

  'scene.move': (draft, { sceneId, index }) => {
    moveWithin(draft.scenes, requireScene(draft, sceneId).index, index);
  },

  'slide.add': (draft, { sceneId, slide, index }) => {
    const { scene } = requireScene(draft, sceneId);
    assertValid(slideSchema, slide, 'slide');
    assertIdsAreNew(draft, idsInSlide(slide));
    scene.slides.splice(insertionIndex(index, scene.slides.length), 0, slide);
  },

  'slide.remove': (draft, { slideId }) => {
    const { slide, scene, index } = requireSlide(draft, slideId);
    const removedIds = new Set(idsInSlide(slide));
    scene.slides.splice(index, 1);
    removeTriggersReferencing(draft, removedIds);
  },

  'slide.rename': (draft, { slideId, title }) => {
    requireSlide(draft, slideId).slide.title = title;
  },

  'slide.setQuestion': (draft, { slideId, question }) => {
    const { slide } = requireSlide(draft, slideId);
    if (question) {
      const before = new Set(slide.question ? questionPartIds(slide.question) : []);
      assertIdsAreNew(
        draft,
        questionPartIds(question).filter((id) => !before.has(id)),
      );
    }
    slide.question = question;
    assertValid(slideSchema, slide, `slide "${slide.title}"`);
  },

  'slide.setProperties': (draft, { slideId, properties }) => {
    const { slide } = requireSlide(draft, slideId);
    const { controls, ...rest } = properties;
    Object.assign(slide.properties, rest);
    if (controls) Object.assign(slide.properties.controls, controls);
    assertValid(slideSchema, slide, `slide "${slide.title}"`);
  },

  'slide.move': (draft, { slideId, sceneId, index }) => {
    const from = requireSlide(draft, slideId);
    const { scene: target } = requireScene(draft, sceneId);
    if (from.scene.id === target.id) {
      moveWithin(target.slides, from.index, index);
      return;
    }
    const position = insertionIndex(index, target.slides.length);
    const [slide] = from.scene.slides.splice(from.index, 1);
    target.slides.splice(position, 0, slide!);
  },
};
