/**
 * The open project as the renderer sees it: the document's edit history plus
 * what main says about the file on disk. React reads it through `useEditor`.
 *
 * This is deliberately small. The real editor store (selection, view state,
 * panels) arrives with the editor in P2.1 and will wrap the same History.
 */
import { createHistory, serializeProject } from '@eloquent/model';
import type { History, Project } from '@eloquent/model';
import { useSyncExternalStore } from 'react';
import type { OpenResult, SessionInfo } from '../shared/ipc';

export interface OpenProject {
  history: History;
  project: Project;
  session: SessionInfo;
}

export interface EditorState {
  open: OpenProject | null;
  /** A message for the author about the last thing that went wrong, if any. */
  error: string | null;
}

let state: EditorState = { open: null, error: null };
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
  setState({ open: { history, project: history.project, session }, error: null });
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
    }
    setState({ error: rejected.length > 0 ? rejected.join(' ') : null });
  },

  dismissError: () => setState({ error: null }),
};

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
