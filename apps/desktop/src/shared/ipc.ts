/**
 * The single source of truth for IPC between renderer and main.
 *
 * Every channel is listed here with a Zod schema for its arguments. Main
 * validates arguments against the schema before running the handler; preload
 * derives `window.eloquent` from the same table. To add a channel: add an
 * entry to `ipcChannels` and `IpcResults`, add its handler in main/ipc.ts
 * (the compiler flags a missing one), and expose it in preload/index.ts.
 *
 * Preload must import this file for types only: it is sandboxed and cannot
 * carry Zod.
 */
import type { AssetMeta, Project, ProjectIssue } from '@eloquent/model';
import { z } from 'zod';
import { settingsSchema } from './settings';
import type { Settings } from './settings';

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
}

/** The project currently open in the window, as main sees it. */
export interface SessionInfo {
  /** Also the host of this project's asset URLs: `eloquent-asset://<workspaceId>/<hash>`. */
  workspaceId: string;
  /** The `.eloquent` file on disk, or null if the project has never been saved. */
  sourcePath: string | null;
  /** True when there are changes not yet written to `sourcePath`. */
  dirty: boolean;
}

export type OpenResult =
  | { status: 'opened'; session: SessionInfo; project: Project }
  /** The author backed out of a dialog, or chose to keep the project that was already open. */
  | { status: 'cancelled' }
  /** `message` is written for the author; `issues` carries detail for a "more info" view. */
  | { status: 'failed'; message: string; issues: ProjectIssue[] };

export type SaveResult = { status: 'saved'; session: SessionInfo } | { status: 'cancelled' };

export interface ImportedAsset {
  hash: string;
  meta: AssetMeta;
}

export interface ImportResult {
  imported: ImportedAsset[];
  /** Messages, written for the author, for files that could not be imported. */
  rejected: string[];
}

export interface RecentFile {
  path: string;
  name: string;
}

/** A project left over from a session that did not close cleanly. */
export type PublishResult =
  { status: 'done'; folder: string; files: number } | { status: 'cancelled' };

export interface RecoverableProject {
  workspaceId: string;
  title: string;
  sourcePath: string | null;
  modifiedAt: string;
}

const none = z.tuple([]);
/** A serialised project (the text of project.json). */
const projectJson = z.tuple([z.string().min(2)]);
const workspaceId = z.tuple([z.string().regex(/^[0-9a-f]{32}$/)]);

export const ipcChannels = {
  'app:getInfo': { args: none },
  /** A project file the OS asked the app to open at launch, if any. */
  'app:getLaunchPath': { args: none },

  'project:new': { args: none },
  /** Shows the open dialog. */
  'project:open': { args: none },
  'project:openPath': { args: z.tuple([z.string().min(1)]) },
  /** Hand main the latest document. It becomes the crash-recovery copy. */
  'project:autosave': { args: projectJson },
  /** Save to the project's file, asking for a location first if it has none. */
  'project:save': { args: projectJson },
  'project:saveAs': { args: projectJson },
  /** Shows the file dialog and copies the chosen files into the project. */
  'project:importAssets': { args: none },
  'project:listRecent': { args: none },
  'project:listRecoverable': { args: none },
  'project:recover': { args: workspaceId },
  'project:discardRecovery': { args: workspaceId },

  /** Shows a folder dialog; the path chosen, or null when cancelled. */
  'publish:chooseFolder': { args: none },
  /** Publish the project as a web course into a folder of its own inside `folder`. */
  'publish:web': {
    args: z.tuple([
      z.strictObject({
        workspaceId: z.string().regex(/^[0-9a-f]{32}$/),
        projectJson: z.string().min(2),
        folder: z.string().min(1),
        title: z.string().min(1).max(200),
      }),
    ]),
  },
  /** Play the project, one scene or one slide in the preview window. */
  'preview:open': {
    args: z.tuple([
      z.strictObject({
        workspaceId: z.string().regex(/^[0-9a-f]{32}$/),
        projectJson: z.string().min(2),
        scope: z.discriminatedUnion('kind', [
          z.strictObject({ kind: z.literal('project') }),
          z.strictObject({ kind: z.literal('scene'), sceneId: z.string().min(1) }),
          z.strictObject({ kind: z.literal('slide'), slideId: z.string().min(1) }),
        ]),
      }),
    ]),
  },
  /** Stop a publish in progress. */
  'publish:cancel': { args: none },
  /** Open a published course's page in the default browser. */
  'publish:view': { args: z.tuple([z.string().min(1)]) },

  'settings:load': { args: none },
  /** Replace the stored settings. Main also applies the theme to native UI. */
  'settings:save': { args: z.tuple([settingsSchema]) },

  /** The text on the system clipboard, or an empty string when there is none. */
  'clipboard:read': { args: none },
  /** Replace the system clipboard's text. */
  'clipboard:write': { args: z.tuple([z.string().max(8_000_000)]) },
} as const;

/** Result type of each channel. Kept separate so results stay plain TS types. */
export interface IpcResults {
  'app:getInfo': AppInfo;
  'app:getLaunchPath': string | null;
  'project:new': OpenResult;
  'project:open': OpenResult;
  'project:openPath': OpenResult;
  'project:autosave': SessionInfo;
  'project:save': SaveResult;
  'project:saveAs': SaveResult;
  'project:importAssets': ImportResult;
  'project:listRecent': RecentFile[];
  'project:listRecoverable': RecoverableProject[];
  'project:recover': OpenResult;
  'project:discardRecovery': void;
  'publish:chooseFolder': string | null;
  'publish:web': PublishResult;
  'preview:open': void;
  'publish:cancel': void;
  'publish:view': void;
  'settings:load': Settings;
  'settings:save': void;
  'clipboard:read': string;
  'clipboard:write': void;
}

export type IpcChannel = keyof typeof ipcChannels;
export type IpcArgs<C extends IpcChannel> = z.infer<(typeof ipcChannels)[C]['args']>;

/** Messages main pushes to the renderer, and their payloads. */
export interface IpcEvents {
  /** An application-menu item was chosen that the renderer carries out. */
  'event:menuCommand':
    | 'new'
    | 'open'
    | 'save'
    | 'saveAs'
    | 'undo'
    | 'redo'
    | 'cut'
    | 'copy'
    | 'paste'
    | 'duplicate'
    | 'delete'
    | 'selectAll'
    | 'overview'
    | 'slideView'
    | 'newSlide'
    | 'publish'
    | 'preview'
    | 'insertTextBox'
    | 'insertShape'
    | 'insertPicture'
    | 'insertButton';
  /** The OS asked the running app to open a project file. */
  'event:openRequest': string;
  /** The author chose Edit in the preview window: show this slide. */
  'event:previewEdit': string;
  /** Files written so far by a publish in progress. */
  'event:publishProgress': { done: number; total: number };
}
export type IpcEvent = keyof IpcEvents;

type Unsubscribe = () => void;

/** Shape of `window.eloquent` in the renderer. */
export interface EloquentApi {
  app: {
    getInfo(): Promise<AppInfo>;
    getLaunchPath(): Promise<string | null>;
  };
  project: {
    create(): Promise<OpenResult>;
    open(): Promise<OpenResult>;
    openPath(path: string): Promise<OpenResult>;
    autosave(projectJson: string): Promise<SessionInfo>;
    save(projectJson: string): Promise<SaveResult>;
    saveAs(projectJson: string): Promise<SaveResult>;
    importAssets(): Promise<ImportResult>;
    listRecent(): Promise<RecentFile[]>;
    listRecoverable(): Promise<RecoverableProject[]>;
    recover(workspaceId: string): Promise<OpenResult>;
    discardRecovery(workspaceId: string): Promise<void>;
  };
  publish: {
    chooseFolder(): Promise<string | null>;
    web(request: {
      workspaceId: string;
      projectJson: string;
      folder: string;
      title: string;
    }): Promise<PublishResult>;
    cancel(): Promise<void>;
    view(folder: string): Promise<void>;
  };
  preview: {
    open(request: {
      workspaceId: string;
      projectJson: string;
      scope:
        | { kind: 'project' }
        | { kind: 'scene'; sceneId: string }
        | { kind: 'slide'; slideId: string };
    }): Promise<void>;
  };
  settings: {
    load(): Promise<Settings>;
    save(settings: Settings): Promise<void>;
  };
  clipboard: {
    read(): Promise<string>;
    write(text: string): Promise<void>;
  };
  events: {
    onMenuCommand(listener: (command: IpcEvents['event:menuCommand']) => void): Unsubscribe;
    onOpenRequest(listener: (path: string) => void): Unsubscribe;
    onPreviewEdit(listener: (slideId: string) => void): Unsubscribe;
    onPublishProgress(
      listener: (progress: IpcEvents['event:publishProgress']) => void,
    ): Unsubscribe;
  };
}
