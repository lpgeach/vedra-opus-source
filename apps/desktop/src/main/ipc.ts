import { app, ipcMain } from 'electron';
import { ipcChannels } from '../shared/ipc';
import type { IpcArgs, IpcChannel, IpcResults } from '../shared/ipc';

type Handlers = {
  [C in IpcChannel]: (...args: IpcArgs<C>) => IpcResults[C] | Promise<IpcResults[C]>;
};

const handlers: Handlers = {
  'app:getInfo': () => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
  }),
};

function register<C extends IpcChannel>(channel: C): void {
  const handler = handlers[channel] as (...args: unknown[]) => unknown;
  ipcMain.handle(channel, (_event, ...rawArgs: unknown[]) => {
    // Never trust the renderer: reject anything that does not match the contract.
    const args = ipcChannels[channel].args.parse(rawArgs);
    return handler(...args);
  });
}

export function registerIpcHandlers(): void {
  for (const channel of Object.keys(ipcChannels) as IpcChannel[]) {
    register(channel);
  }
}
