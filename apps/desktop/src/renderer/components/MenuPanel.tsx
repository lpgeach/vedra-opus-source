/**
 * A right-click menu drawn in the page (B33): the stage's, the Slides panel's and the timeline's.
 * Built in the page rather than as a native menu so it can be tested, drawn and dismissed like
 * the ribbon's menus. It opens at the point given, kept inside the window (scrolling if the
 * window is shorter than it), focuses its first item, and is worked by Up, Down, Home, End,
 * Enter and Escape.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { ariaKeys, showKeys } from '../../shared/shortcuts';

/** Whether this is a Mac, which writes its shortcuts with ⌘ and ⇧. */
export const IS_MAC = /Mac/.test(navigator.userAgent);

/** This computer, for the keyboard shortcuts' list (B34). */
export const KEYS_PLATFORM: 'mac' | 'windows' | 'linux' = IS_MAC
  ? 'mac'
  : /Windows/.test(navigator.userAgent)
    ? 'windows'
    : 'linux';

export interface Shortcut {
  /** As shown beside the item. */
  shown: string;
  /** For screen readers (`aria-keyshortcuts`). */
  aria: string;
}

/** A shortcut, from its Electron accelerator, as this computer writes it (B34). */
export const keysFor = (accelerator: string): Shortcut => ({
  shown: showKeys(accelerator, IS_MAC),
  aria: ariaKeys(accelerator, IS_MAC),
});

/** The command key with a letter: ⌘X on a Mac, Ctrl+X elsewhere. */
export const commandKey = (letter: string): Shortcut => keysFor(`CmdOrCtrl+${letter}`);

export const DELETE_KEY: Shortcut = { shown: IS_MAC ? '⌫' : 'Delete', aria: 'Delete' };

export interface MenuEntry {
  label: string;
  onChoose: () => void;
  /** Dimmed when false. */
  enabled?: boolean;
  shortcut?: Shortcut;
}

/** `null` draws a line between groups of items. */
export type MenuEntries = readonly (MenuEntry | null)[];

export function MenuPanel({
  at,
  label,
  testId,
  entries,
  onClose,
}: {
  /** Where it opens, in client pixels. */
  at: { x: number; y: number };
  /** The menu's name, for screen readers. */
  label: string;
  testId: string;
  entries: MenuEntries;
  onClose: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{ left: number; top: number; maxHeight?: number }>({
    left: at.x,
    top: at.y,
  });
  useLayoutEffect(() => {
    const box = menu.current?.getBoundingClientRect();
    if (!box) return;
    const margin = 8;
    const room = window.innerHeight - 2 * margin;
    setPlace({
      left: Math.max(margin, Math.min(at.x, window.innerWidth - box.width - margin)),
      top: Math.max(margin, Math.min(at.y, window.innerHeight - box.height - margin)),
      maxHeight: box.height > room ? room : undefined,
    });
  }, [at.x, at.y]);

  // The latest `onClose`, so the effect below runs once, when the menu opens.
  const close = useRef(onClose);
  useLayoutEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) close.current();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close.current();
    };
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = [
      ...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
        []),
    ];
    if (items.length === 0) return;
    const now = items.indexOf(document.activeElement as HTMLButtonElement);
    const to =
      event.key === 'ArrowDown'
        ? (now + 1) % items.length
        : event.key === 'ArrowUp'
          ? (now - 1 + items.length) % items.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : -1;
    if (to < 0) return;
    event.preventDefault();
    event.stopPropagation();
    items[to]!.focus();
  };

  return (
    <div
      ref={menu}
      className="menu-panel context-menu"
      role="menu"
      aria-label={label}
      data-testid={testId}
      style={{
        left: place.left,
        top: place.top,
        maxHeight: place.maxHeight,
        overflowY: place.maxHeight ? 'auto' : undefined,
      }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={onKeyDown}
    >
      {entries.map((entry, index) =>
        entry === null ? (
          <div key={`line-${index}`} className="menu-separator" role="separator" />
        ) : (
          <button
            key={entry.label}
            role="menuitem"
            className="menu-item"
            aria-label={entry.label}
            aria-keyshortcuts={entry.shortcut?.aria}
            disabled={entry.enabled === false}
            onClick={() => {
              entry.onChoose();
              close.current();
            }}
          >
            <span>{entry.label}</span>
            {entry.shortcut && (
              <span className="menu-shortcut" aria-hidden="true">
                {entry.shortcut.shown}
              </span>
            )}
          </button>
        ),
      )}
    </div>
  );
}

/** The point to open a menu at from the keyboard: the middle of this element. */
export function middleOf(element: Element): { x: number; y: number } {
  const box = element.getBoundingClientRect();
  return { x: Math.round(box.left + box.width / 2), y: Math.round(box.top + box.height / 2) };
}

/** Shift+F10 or the Menu key: the keys that open a right-click menu. */
export const opensMenu = (event: { key: string; shiftKey: boolean }) =>
  event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10');
