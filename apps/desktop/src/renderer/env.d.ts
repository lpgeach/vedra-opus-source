import type { EloquentApi } from '../shared/ipc';

declare global {
  interface Window {
    /** Typed bridge to the main process, exposed by the preload script. */
    readonly eloquent: EloquentApi;
  }
}
