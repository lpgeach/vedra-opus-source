import { app, clipboard, dialog, ipcMain, shell } from 'electron';
import { join, resolve } from 'node:path';
import { parseProject } from '@eloquent/model';
import { pathToFileURL } from 'node:url';
import type { BrowserWindow } from 'electron';
import { ipcChannels } from '../shared/ipc';
import type { IpcArgs, IpcChannel, IpcEvent, IpcEvents, IpcResults } from '../shared/ipc';
import { findPlayerDir, publishToFolder } from './publish';
import { workspaceDir } from './project/workspace';
import type { ProjectSessions } from './project/session';
import type { SettingsStore } from './settings';

type Handlers = {
  [C in IpcChannel]: (...args: IpcArgs<C>) => IpcResults[C] | Promise<IpcResults[C]>;
};

export interface IpcContext {
  sessions: ProjectSessions;
  settings: SettingsStore;
  getWindow: () => BrowserWindow | undefined;
  /** A project file passed on the command line or by the OS at launch. */
  launchPath: string | null;
}

export function registerIpcHandlers(context: IpcContext): void {
  const { sessions, settings } = context;
  let publishing: { aborted: boolean } | null = null;
  const handlers: Handlers = {
    'app:getInfo': () => ({
      name: app.getName(),
      version: app.getVersion(),
      platform: process.platform,
    }),
    'app:getLaunchPath': () => context.launchPath,

    'project:new': () => sessions.newProject(),
    'project:open': () => sessions.openWithDialog(),
    'project:openPath': (path) => sessions.openPath(path),
    'project:autosave': (json) => sessions.autosave(json),
    'project:save': (json) => sessions.save(json),
    'project:saveAs': (json) => sessions.saveAs(json),
    'project:importAssets': () => sessions.importAssets(),
    'project:listRecent': () => sessions.listRecent(),
    'project:listRecoverable': () => sessions.listRecoverable(),
    'project:recover': (workspaceId) => sessions.recover(workspaceId),
    'project:discardRecovery': (workspaceId) => sessions.discardRecovery(workspaceId),

    'publish:chooseFolder': async () => {
      const window = context.getWindow();
      const options = {
        title: 'Choose where to publish the course',
        properties: ['openDirectory', 'createDirectory'] as Array<
          'openDirectory' | 'createDirectory'
        >,
      };
      const result = window
        ? await dialog.showOpenDialog(window, options)
        : await dialog.showOpenDialog(options);
      return result.canceled ? null : (result.filePaths[0] ?? null);
    },
    'publish:web': async ({ workspaceId, projectJson, folder, title }) => {
      if (publishing) throw new Error('A course is already being published.');
      const signal = { aborted: false };
      publishing = signal;
      try {
        const playerDir = findPlayerDir([
          join(import.meta.dirname, '../player'),
          resolve(import.meta.dirname, '../../../../packages/player/dist'),
        ]);
        return await publishToFolder({
          project: parseProject(JSON.parse(projectJson)),
          workspaceDir: workspaceDir(sessions.workspacesRoot, workspaceId),
          parentFolder: folder,
          title,
          playerDir,
          signal,
          onProgress: (done, total) =>
            sendToRenderer(context.getWindow(), 'event:publishProgress', { done, total }),
        });
      } finally {
        publishing = null;
      }
    },
    'publish:cancel': () => {
      if (publishing) publishing.aborted = true;
    },
    'publish:view': async (folder) => {
      await shell.openExternal(pathToFileURL(join(folder, 'index.html')).href);
    },

    'settings:load': () => settings.current,
    'settings:save': (next) => settings.save(next),

    'clipboard:read': () => clipboard.readText(),
    'clipboard:write': (text) => clipboard.writeText(text),
  };

  for (const channel of Object.keys(ipcChannels) as IpcChannel[]) {
    const handler = handlers[channel] as (...args: unknown[]) => unknown;
    ipcMain.handle(channel, (event, ...rawArgs: unknown[]) => {
      // Only the editor window's own page may call in — not a frame it embeds.
      const window = context.getWindow();
      if (!window || event.senderFrame !== window.webContents.mainFrame) {
        throw new Error(`Rejected ${channel} from an unexpected sender`);
      }
      // Never trust the renderer: reject anything that does not match the contract.
      const args = ipcChannels[channel].args.parse(rawArgs);
      return handler(...args);
    });
  }
}

/** Push a typed event to the renderer. */
export function sendToRenderer<E extends IpcEvent>(
  window: BrowserWindow | undefined,
  event: E,
  payload: IpcEvents[E],
): void {
  if (window && !window.isDestroyed()) window.webContents.send(event, payload);
}
