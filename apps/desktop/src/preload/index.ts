import { contextBridge, ipcRenderer } from 'electron';
import type {
  EloquentApi,
  IpcArgs,
  IpcChannel,
  IpcEvent,
  IpcEvents,
  IpcResults,
} from '../shared/ipc';

function invoke<C extends IpcChannel>(channel: C, ...args: IpcArgs<C>): Promise<IpcResults[C]> {
  return ipcRenderer.invoke(channel, ...args) as Promise<IpcResults[C]>;
}

function on<E extends IpcEvent>(event: E, listener: (payload: IpcEvents[E]) => void): () => void {
  const handler = (_: unknown, payload: IpcEvents[E]) => listener(payload);
  ipcRenderer.on(event, handler);
  return () => ipcRenderer.removeListener(event, handler);
}

const api: EloquentApi = {
  app: {
    getInfo: () => invoke('app:getInfo'),
    getLaunchPath: () => invoke('app:getLaunchPath'),
  },
  project: {
    create: () => invoke('project:new'),
    open: () => invoke('project:open'),
    openPath: (path) => invoke('project:openPath', path),
    autosave: (projectJson) => invoke('project:autosave', projectJson),
    save: (projectJson) => invoke('project:save', projectJson),
    saveAs: (projectJson) => invoke('project:saveAs', projectJson),
    importAssets: () => invoke('project:importAssets'),
    listRecent: () => invoke('project:listRecent'),
    listRecoverable: () => invoke('project:listRecoverable'),
    recover: (workspaceId) => invoke('project:recover', workspaceId),
    discardRecovery: (workspaceId) => invoke('project:discardRecovery', workspaceId),
  },
  publish: {
    chooseFolder: () => invoke('publish:chooseFolder'),
    web: (request) => invoke('publish:web', request),
    cancel: () => invoke('publish:cancel'),
    view: (folder) => invoke('publish:view', folder),
  },
  preview: {
    open: (request) => invoke('preview:open', request),
  },
  settings: {
    load: () => invoke('settings:load'),
    save: (settings) => invoke('settings:save', settings),
  },
  clipboard: {
    read: () => invoke('clipboard:read'),
    write: (text) => invoke('clipboard:write', text),
  },
  events: {
    onMenuCommand: (listener) => on('event:menuCommand', listener),
    onOpenRequest: (listener) => on('event:openRequest', listener),
    onPreviewEdit: (listener) => on('event:previewEdit', listener),
    onPublishProgress: (listener) => on('event:publishProgress', listener),
  },
};

contextBridge.exposeInMainWorld('eloquent', api);
