/**
 * The single source of truth for IPC between renderer and main.
 *
 * Every channel is listed here with a Zod schema for its arguments. Main
 * validates arguments against the schema before running the handler; preload
 * derives `window.eloquent` from the same table. To add a channel: add an
 * entry here, add its handler in main/ipc.ts — the compiler flags anything
 * missing.
 */
import { z } from 'zod';

export const appInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  platform: z.string(),
});
export type AppInfo = z.infer<typeof appInfoSchema>;

export const ipcChannels = {
  'app:getInfo': { args: z.tuple([]) },
} as const;

/** Result type of each channel. Kept separate so results stay plain TS types. */
export interface IpcResults {
  'app:getInfo': AppInfo;
}

export type IpcChannel = keyof typeof ipcChannels;
export type IpcArgs<C extends IpcChannel> = z.infer<(typeof ipcChannels)[C]['args']>;

/** Shape of `window.eloquent` in the renderer. */
export interface EloquentApi {
  app: {
    getInfo(): Promise<AppInfo>;
  };
}
