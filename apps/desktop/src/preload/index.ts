import { contextBridge, ipcRenderer } from 'electron';
import type { EloquentApi, IpcArgs, IpcChannel, IpcResults } from '../shared/ipc';

function invoke<C extends IpcChannel>(channel: C, ...args: IpcArgs<C>): Promise<IpcResults[C]> {
  return ipcRenderer.invoke(channel, ...args) as Promise<IpcResults[C]>;
}

const api: EloquentApi = {
  app: {
    getInfo: () => invoke('app:getInfo'),
  },
};

contextBridge.exposeInMainWorld('eloquent', api);
