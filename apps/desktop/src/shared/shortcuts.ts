/**
 * Every keyboard shortcut in the editor, for the Keyboard Shortcuts window (B34) and the
 * right-click menus. Keys are written as Electron accelerators ("CmdOrCtrl+Shift+S"), and shown
 * as this computer writes them: "⇧⌘S" on a Mac, "Ctrl+Shift+S" elsewhere.
 *
 * The menu bar's accelerators are in `main/menu.ts`; an e2e test fails if one of them is missing
 * here. The others are handled by the stage, the timeline and the text editor.
 */

/** The computer, as its shortcuts differ. */
export type KeysPlatform = 'mac' | 'windows' | 'linux';

export interface ShortcutEntry {
  /** What it does, as the menus name it. */
  label: string;
  /**
   * Electron accelerators; more than one when keys share a job (Delete and Backspace), none
   * when it has no shortcut on this computer (Quit on Windows).
   */
  keys: (platform: KeysPlatform) => readonly string[];
}

export interface ShortcutGroup {
  title: string;
  entries: readonly ShortcutEntry[];
}

const one = (accelerator: string) => () => [accelerator];

export const SHORTCUT_GROUPS: readonly ShortcutGroup[] = [
  {
    title: 'File',
    entries: [
      { label: 'New Project', keys: one('CmdOrCtrl+N') },
      { label: 'Open', keys: one('CmdOrCtrl+O') },
      { label: 'Save', keys: one('CmdOrCtrl+S') },
      { label: 'Save As', keys: one('CmdOrCtrl+Shift+S') },
      { label: 'Publish', keys: one('F10') },
      { label: 'Preview', keys: one('F12') },
      { label: 'Settings', keys: one('CmdOrCtrl+,') },
    ],
  },
  {
    title: 'Edit',
    entries: [
      { label: 'Undo', keys: one('CmdOrCtrl+Z') },
      { label: 'Redo', keys: (platform) => [platform === 'mac' ? 'Shift+Cmd+Z' : 'Ctrl+Y'] },
      { label: 'Cut', keys: one('CmdOrCtrl+X') },
      { label: 'Copy', keys: one('CmdOrCtrl+C') },
      { label: 'Paste', keys: one('CmdOrCtrl+V') },
      { label: 'Duplicate', keys: one('CmdOrCtrl+D') },
      { label: 'Select All', keys: one('CmdOrCtrl+A') },
      { label: 'Find a Command or Slide', keys: one('CmdOrCtrl+K') },
      { label: 'Delete', keys: () => ['Delete', 'Backspace'] },
    ],
  },
  {
    title: 'Views and slides',
    entries: [
      { label: 'Overview', keys: one('CmdOrCtrl+1') },
      { label: 'Slide View', keys: one('CmdOrCtrl+2') },
      { label: 'New Slide', keys: one('CmdOrCtrl+M') },
    ],
  },
  {
    title: 'On the stage',
    entries: [
      { label: 'Move the selection a little', keys: () => ['Up', 'Down', 'Left', 'Right'] },
      {
        label: 'Move the selection further',
        keys: () => ['Shift+Up', 'Shift+Down', 'Shift+Left', 'Shift+Right'],
      },
      { label: 'Clear the selection', keys: one('Escape') },
      { label: 'Group', keys: one('CmdOrCtrl+G') },
      { label: 'Ungroup', keys: one('CmdOrCtrl+Shift+G') },
      { label: 'Bring Forward', keys: one('CmdOrCtrl+]') },
      { label: 'Bring to Front', keys: one('CmdOrCtrl+Shift+]') },
      { label: 'Send Backward', keys: one('CmdOrCtrl+[') },
      { label: 'Send to Back', keys: one('CmdOrCtrl+Shift+[') },
      { label: 'Zoom to Fit', keys: one('CmdOrCtrl+0') },
      { label: 'Zoom In', keys: one('CmdOrCtrl+=') },
      { label: 'Zoom Out', keys: one('CmdOrCtrl+-') },
      { label: 'Pan (hold, and drag)', keys: one('Space') },
      { label: 'Right-click menu', keys: () => ['Shift+F10', 'Menu'] },
    ],
  },
  {
    title: 'Timeline',
    entries: [
      { label: 'Play or pause the slide', keys: one('Space') },
      { label: 'Add a cue point while playing', keys: one('C') },
    ],
  },
  {
    title: 'Text',
    entries: [
      { label: 'Bold', keys: one('CmdOrCtrl+B') },
      { label: 'Italic', keys: one('CmdOrCtrl+I') },
      { label: 'Underline', keys: one('CmdOrCtrl+U') },
    ],
  },
  {
    // The system's own items, with the keys Electron gives them on each computer.
    title: 'Window',
    entries: [
      { label: 'Close Window', keys: (platform) => (platform === 'mac' ? ['CmdOrCtrl+W'] : []) },
      { label: 'Quit', keys: (platform) => (platform === 'windows' ? [] : ['CmdOrCtrl+Q']) },
      { label: 'Hide Vedra Opus', keys: (platform) => (platform === 'mac' ? ['Cmd+H'] : []) },
      { label: 'Hide Others', keys: (platform) => (platform === 'mac' ? ['Alt+Cmd+H'] : []) },
      {
        label: 'Full Screen',
        keys: (platform) => [platform === 'mac' ? 'Ctrl+Cmd+F' : 'F11'],
      },
      { label: 'Reload', keys: one('CmdOrCtrl+R') },
      {
        label: 'Developer Tools',
        keys: (platform) => [platform === 'mac' ? 'Alt+Cmd+I' : 'Ctrl+Shift+I'],
      },
    ],
  },
  {
    title: 'Help',
    entries: [{ label: 'Send a Test Report', keys: one('F5') }],
  },
];

const MODIFIERS = ['Ctrl', 'Alt', 'Shift', 'Cmd'] as const;
const MAC_SYMBOLS: Record<string, string> = { Ctrl: '⌃', Alt: '⌥', Shift: '⇧', Cmd: '⌘' };
const KEY_NAMES: Record<string, string> = {
  Up: '↑',
  Down: '↓',
  Left: '←',
  Right: '→',
  Backspace: '⌫',
};

/** An accelerator's parts for this computer: modifiers in a fixed order, then the key. */
function parts(accelerator: string, mac: boolean): { modifiers: string[]; key: string } {
  const pieces = accelerator.split('+');
  // "CmdOrCtrl+=" splits cleanly; "Ctrl++" would not, and is not used.
  const key = pieces.pop()!;
  const named = pieces.map((piece) =>
    piece === 'CmdOrCtrl' || piece === 'CommandOrControl'
      ? mac
        ? 'Cmd'
        : 'Ctrl'
      : piece === 'Command' || piece === 'Meta'
        ? 'Cmd'
        : piece === 'Control'
          ? 'Ctrl'
          : piece === 'Option'
            ? 'Alt'
            : piece,
  );
  const modifiers = MODIFIERS.filter((each) => named.includes(each));
  return { modifiers, key };
}

/** The same shortcut, written one way, whatever order or names the accelerator used. */
export function canonicalKeys(accelerator: string, mac: boolean): string {
  const { modifiers, key } = parts(accelerator, mac);
  return [...modifiers, key.length === 1 ? key.toUpperCase() : key].join('+');
}

/** As shown to the author: "⇧⌘S" on a Mac, "Ctrl+Shift+S" elsewhere. */
export function showKeys(accelerator: string, mac: boolean): string {
  const { modifiers, key } = parts(accelerator, mac);
  const name = KEY_NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key);
  if (mac) {
    // A Mac writes ⌃⌥⇧⌘ in that order, run together.
    const order = ['Ctrl', 'Alt', 'Shift', 'Cmd'];
    return order
      .filter((each) => modifiers.includes(each))
      .map((each) => MAC_SYMBOLS[each])
      .join('')
      .concat(name === 'Delete' ? '⌦' : name);
  }
  return [...modifiers, name].join('+');
}

/** For screen readers (`aria-keyshortcuts`): "Meta+Shift+S" on a Mac, "Control+Shift+S" elsewhere. */
export function ariaKeys(accelerator: string, mac: boolean): string {
  const { modifiers, key } = parts(accelerator, mac);
  const aria: Record<string, string> = { Ctrl: 'Control', Cmd: 'Meta', Alt: 'Alt', Shift: 'Shift' };
  // The command key first, as screen readers and the ARIA examples write them.
  const order = ['Cmd', 'Ctrl', 'Alt', 'Shift'];
  modifiers.sort((a, b) => order.indexOf(a) - order.indexOf(b));
  const keyName: Record<string, string> = {
    Up: 'ArrowUp',
    Down: 'ArrowDown',
    Left: 'ArrowLeft',
    Right: 'ArrowRight',
    Menu: 'ContextMenu',
  };
  return [...modifiers.map((each) => aria[each]), keyName[key] ?? key].join('+');
}
