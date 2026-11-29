/**
 * The application menu's commands, run from inside the page too (B20): the File panel sends the
 * same commands as the menu bar, through the one handler `App` registers, so each does exactly
 * what its menu item does.
 */
import type { IpcEvents } from '../shared/ipc';

export type MenuCommand = IpcEvents['event:menuCommand'];

let handler: ((command: MenuCommand) => void) | null = null;

/** Set the handler for commands; returns a function that removes it. */
export function handleCommands(next: (command: MenuCommand) => void): () => void {
  handler = next;
  return () => {
    if (handler === next) handler = null;
  };
}

/** Run a command as if its menu item were chosen. */
export function runCommand(command: MenuCommand): void {
  handler?.(command);
}
