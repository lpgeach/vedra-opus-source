/**
 * What the author can do to the objects on the current slide, apart from
 * dragging them: the things the ribbon, the menu and the keyboard call.
 * Everything here goes through history commands, so everything is undoable.
 */
import {
  createButtonObject,
  createImageObject,
  createShapeObject,
  createTextObject,
  forEachObject,
} from '@eloquent/model';
import type { AssetHash, Frame, SceneObject, ShapeGeometry } from '@eloquent/model';
import { currentSlide, editor, getEditorState, selectedObjects } from '../project-store';
import { moveFrame } from './geometry';
import { changedOnly, transformObjects } from './transform';
import type { FrameUpdate } from './transform';

/** How far a new object is shifted when the usual spot is taken, so it does not hide the last one. */
const CASCADE = 16;
/** A picture larger than this share of the stage is scaled down when inserted. */
const MAX_PICTURE_SHARE = 0.8;

/** The project, slide and layer being edited, or null when there is nothing to edit. */
function editing() {
  const { open, selectedSlideId, selection } = getEditorState();
  if (!open) return null;
  const current = currentSlide(open.project, selectedSlideId);
  if (!current) return null;
  // Only the base layer is edited until slide layers arrive (P4.2).
  const layer = current.slide.baseLayer;
  return {
    history: open.history,
    project: open.project,
    slide: current.slide,
    layer,
    selected: selectedObjects(current.slide, selection),
  };
}

/** Run several commands as one undo step. */
function asOneStep(label: string, run: () => void): void {
  const history = getEditorState().open?.history;
  if (!history) return;
  // Already inside a drag: its own gesture collects the commands.
  if (history.inGesture) {
    run();
    return;
  }
  editor.beginGesture(label);
  try {
    run();
  } catch (error) {
    editor.cancelGesture();
    throw error;
  }
  editor.commitGesture();
}

export const stage = {
  /** Add an object in the middle of the stage, on top, and select it. */
  insert(object: SceneObject): void {
    const context = editing();
    if (!context) return;
    const { width, height } = context.project.stage;
    let x = Math.round((width - object.frame.width) / 2);
    let y = Math.round((height - object.frame.height) / 2);
    const taken = (atX: number, atY: number) =>
      context.layer.objects.some((each) => each.frame.x === atX && each.frame.y === atY);
    while (taken(x, y)) {
      x += CASCADE;
      y += CASCADE;
    }
    object.frame.x = x;
    object.frame.y = y;
    context.history.execute('object.add', { layerId: context.layer.id, object });
    editor.select([object.id]);
  },

  insertShape(geometry: ShapeGeometry, name: string): void {
    stage.insert(createShapeObject(geometry, {}, name));
  },

  insertTextBox(): void {
    stage.insert(createTextObject('Text', { width: 320, height: 60 }));
  },

  insertButton(): void {
    stage.insert(createButtonObject('Button'));
  },

  /** Put a picture from the project's media on the slide at its natural size, if it fits. */
  insertImage(hash: AssetHash): void {
    const context = editing();
    const meta = context?.project.assets[hash];
    if (!context || meta?.kind !== 'image') return;
    let width = meta.width || 320;
    let height = meta.height || 240;
    const { stage: size } = context.project;
    const scale = Math.min(
      1,
      (size.width * MAX_PICTURE_SHARE) / width,
      (size.height * MAX_PICTURE_SHARE) / height,
    );
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
    const name = meta.fileName.replace(/\.[^.]+$/, '') || 'Picture';
    stage.insert(createImageObject(hash, { width, height }, name));
  },

  /** Ask for picture files, add them to the project's media, and put them on the slide. */
  async insertPictureFromFile(): Promise<void> {
    const imported = await editor.importAssets();
    const pictures = imported.filter((asset) => asset.meta.kind === 'image');
    if (pictures.length === 0) return;
    asOneStep('Insert picture', () => {
      for (const picture of pictures) stage.insertImage(picture.hash);
    });
  },

  /** Give objects new frames. Frames that would not change produce no command. */
  applyFrames(updates: readonly FrameUpdate[]): void {
    const context = editing();
    if (!context) return;
    const now = new Map<string, Frame>();
    forEachObject(context.layer.objects, (object) => {
      now.set(object.id, object.frame);
    });
    for (const { objectId, frame } of changedOnly(updates, now)) {
      context.history.execute('object.update', { objectId, changes: { frame } });
    }
  },

  /** Move the selection by a distance in stage units. */
  nudge(dx: number, dy: number): void {
    const context = editing();
    if (!context || context.selected.length === 0) return;
    asOneStep('Nudge', () => {
      stage.applyFrames(transformObjects(context.selected, (frame) => moveFrame(frame, dx, dy)));
    });
  },

  deleteSelection(): void {
    const context = editing();
    if (!context || context.selected.length === 0) return;
    context.history.execute('object.remove', {
      objectIds: context.selected.map((object) => object.id),
    });
    editor.select([]);
  },

  selectAll(): void {
    const context = editing();
    if (context) editor.select(context.layer.objects.map((object) => object.id));
  },

  undo(): void {
    getEditorState().open?.history.undo();
  },

  redo(): void {
    getEditorState().open?.history.redo();
  },
};
