import { app, clipboard, ipcMain } from 'electron';
import type { BrowserWindow } from 'electron';
import { ipcChannels } from '../shared/ipc';
import type { IpcArgs, IpcChannel, IpcEvent, IpcEvents, IpcResults } from '../shared/ipc';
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
