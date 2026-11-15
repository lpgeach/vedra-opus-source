/**
 * The open project as the renderer sees it: the document's edit history, what
 * main says about the file on disk, and where the author is looking (which
 * view, which slide). React reads it through `useEditor`.
 *
 * How the panels are arranged is separate, in ui-store.ts: that belongs to the
 * installation, this belongs to the open project.
 */
import {
  allSlides,
  createHistory,
  createSlide,
  findSlide,
  serializeProject,
} from '@eloquent/model';
import type { History, Project, Scene, Slide } from '@eloquent/model';
import { useSyncExternalStore } from 'react';
import type { OpenResult, SessionInfo } from '../shared/ipc';
import { ui } from './ui-store';

export interface OpenProject {
  history: History;
  project: Project;
  session: SessionInfo;
}

export type EditorView = 'slide' | 'overview';

export interface EditorState {
  open: OpenProject | null;
  view: EditorView;
  /**
   * The slide the author last chose. It may no longer exist (undo can remove
   * it), so read the slide being edited through `currentSlide`, not this.
   */
  selectedSlideId: string | null;
  /** A message for the author about the last thing that went wrong, if any. */
  error: string | null;
}

let state: EditorState = { open: null, view: 'slide', selectedSlideId: null, error: null };
const listeners = new Set<() => void>();
let stopWatchingHistory: (() => void) | undefined;

function setState(next: Partial<EditorState>): void {
  state = { ...state, ...next };
  for (const listener of listeners) listener();
}

function setSession(session: SessionInfo): void {
  // Ignore news about a project that has since been replaced.
  if (state.open?.session.workspaceId !== session.workspaceId) return;
  setState({ open: { ...state.open, session } });
}

function adopt(project: Project, session: SessionInfo): void {
  stopWatchingHistory?.();
  const history = createHistory(project, { validate: import.meta.env.DEV });

  let sendQueued = false;
  stopWatchingHistory = history.subscribe(() => {
    setState({ open: { history, project: history.project, session: state.open!.session } });
    // Several changes in one tick (a multi-command action) go to main as one message.
    if (sendQueued) return;
    sendQueued = true;
    queueMicrotask(() => {
      sendQueued = false;
      void window.eloquent.project.autosave(serializeProject(history.project)).then(setSession);
    });
  });
  setState({
    open: { history, project: history.project, session },
    view: 'slide',
    selectedSlideId: null,
    error: null,
  });
}

/** Apply the outcome of anything that opens a project. */
function settle(result: OpenResult): void {
  if (result.status === 'opened') adopt(result.project, result.session);
  else if (result.status === 'failed') setState({ error: result.message });
}

const current = () => serializeProject(state.open!.history.project);

export const editor = {
  newProject: async () => settle(await window.eloquent.project.create()),
  openProject: async () => settle(await window.eloquent.project.open()),
  openPath: async (path: string) => settle(await window.eloquent.project.openPath(path)),
  recover: async (workspaceId: string) =>
    settle(await window.eloquent.project.recover(workspaceId)),

  async save(as = false): Promise<void> {
    if (!state.open) return;
    const { project } = window.eloquent;
    const result = await (as ? project.saveAs(current()) : project.save(current()));
    if (result.status === 'saved') setSession(result.session);
  },

  async importAssets(): Promise<void> {
    const open = state.open;
    if (!open) return;
    const { imported, rejected } = await window.eloquent.project.importAssets();
    if (imported.length > 0) {
      open.history.beginGesture('Import media');
      for (const asset of imported) open.history.execute('asset.add', asset);
      open.history.commitGesture();
      // Show the author what they just brought in.
      ui.showLeftTab('media');
    }
    setState({ error: rejected.length > 0 ? rejected.join(' ') : null });
  },

  setView: (view: EditorView) => setState({ view }),

  selectSlide: (slideId: string) => setState({ selectedSlideId: slideId }),

  /** Open a slide for editing, from wherever the author is. */
  editSlide: (slideId: string) => setState({ selectedSlideId: slideId, view: 'slide' }),

  /** Add a blank slide after the current one and make it current. */
  addSlide(): void {
    const open = state.open;
    if (!open) return;
    const current = currentSlide(open.project, state.selectedSlideId);
    // With no slide to follow (every slide deleted), start the first scene off.
    const sceneId = current?.scene.id ?? open.project.scenes[0]?.id;
    if (!sceneId) return;
    const slide = createSlide();
    open.history.execute('slide.add', { sceneId, slide, index: current ? current.index + 1 : 0 });
    setState({ selectedSlideId: slide.id });
  },

  dismissError: () => setState({ error: null }),
};

export interface CurrentSlide {
  slide: Slide;
  scene: Scene;
  /** Position within its scene. */
  index: number;
  /** Position within the whole project, counting from 1. */
  number: number;
  /** Slides in the whole project. */
  total: number;
}

/**
 * The slide being edited: the selected one if it still exists, otherwise the
 * project's first. Undefined only for a project with no slides at all.
 */
export function currentSlide(
  project: Project,
  selectedSlideId: string | null,
): CurrentSlide | undefined {
  const slides = allSlides(project);
  const found = selectedSlideId ? findSlide(project, selectedSlideId) : undefined;
  const slide = found?.slide ?? slides[0]?.slide;
  if (!slide) return undefined;
  const location = found ?? findSlide(project, slide.id)!;
  return {
    slide,
    scene: location.scene,
    index: location.index,
    number: slides.findIndex((each) => each.slide.id === slide.id) + 1,
    total: slides.length,
  };
}

export function useEditor(): EditorState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

/** URL the renderer can load an asset of the open project from. */
export function assetUrl(session: SessionInfo, hash: string): string {
  return `eloquent-asset://${session.workspaceId}/${hash}`;
}

/** Each slide's number in the project, counting from 1 across scenes. */
export function slideNumbers(project: Project): Map<string, number> {
  return new Map(allSlides(project).map(({ slide }, index) => [slide.id, index + 1]));
}
