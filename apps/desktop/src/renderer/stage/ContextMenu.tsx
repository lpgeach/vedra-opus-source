/**
 * The menu a right-click on the stage opens. Built in the page rather than as a
 * native menu so it can be tested, drawn and dismissed like the ribbon's menus.
 */
import type { SceneObject } from '@vedraopus/model';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Point } from './geometry';

export type ContextAction =
  | 'cut'
  | 'copy'
  | 'paste'
  | 'duplicate'
  | 'delete'
  | 'front'
  | 'forward'
  | 'backward'
  | 'back'
  | 'group'
  | 'ungroup'
  | 'lock'
  | 'trigger'
  | 'states'
  | 'timing'
  | 'animations'
  | 'altText'
  | 'sizePosition'
  | 'replacePicture';

/** ⌘ on a Mac, Ctrl elsewhere, as the menu bar writes it (B33). */
const MAC = /Mac/.test(navigator.userAgent);
const SHORTCUTS: Partial<Record<ContextAction, { shown: string; aria: string }>> = {
  cut: MAC ? { shown: '⌘X', aria: 'Meta+X' } : { shown: 'Ctrl+X', aria: 'Control+X' },
  copy: MAC ? { shown: '⌘C', aria: 'Meta+C' } : { shown: 'Ctrl+C', aria: 'Control+C' },
  paste: MAC ? { shown: '⌘V', aria: 'Meta+V' } : { shown: 'Ctrl+V', aria: 'Control+V' },
  duplicate: MAC ? { shown: '⌘D', aria: 'Meta+D' } : { shown: 'Ctrl+D', aria: 'Control+D' },
  delete: { shown: MAC ? '⌫' : 'Delete', aria: 'Delete' },
};

interface ContextMenuProps {
  /** Where the right-click was, in client pixels. */
  at: Point;
  selection: readonly SceneObject[];
  onAction: (action: ContextAction) => void;
  onClose: () => void;
}

export function ContextMenu({ at, selection, onAction, onClose }: ContextMenuProps) {
  const menu = useRef<HTMLDivElement>(null);
  // Where it is drawn: at the click, moved in so the whole menu is inside the window, measured
  // once drawn (B33: the menu grew past a guessed height). Taller than the window, it scrolls.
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

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node)) onClose();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    // The first item that can be chosen takes focus, so the keys work at once (B33).
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const editable = selection.filter((object) => !object.locked);
  const any = editable.length > 0;
  const canGroup = editable.length >= 2;
  const canUngroup = selection.some((object) => object.type === 'group');
  const one = selection.length === 1 ? selection[0] : undefined;
  const picture = one?.type === 'image' && !one.locked;

  /** Up and Down move through the items that can be chosen; Home and End go to the ends. */
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const items = [
      ...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ??
        []),
    ];
    if (items.length === 0) return;
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const to =
      event.key === 'ArrowDown'
        ? (at + 1) % items.length
        : event.key === 'ArrowUp'
          ? (at - 1 + items.length) % items.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : -1;
    if (to < 0) return;
    event.preventDefault();
    items[to]!.focus();
  };

  const choice = (label: string, action: ContextAction, enabled = any) => {
    const shortcut = SHORTCUTS[action];
    return (
      <button
        key={label}
        role="menuitem"
        className="menu-item"
        aria-label={label}
        aria-keyshortcuts={shortcut?.aria}
        disabled={!enabled}
        onClick={() => {
          onAction(action);
          onClose();
        }}
      >
        <span>{label}</span>
        {shortcut && (
          <span className="menu-shortcut" aria-hidden="true">
            {shortcut.shown}
          </span>
        )}
      </button>
    );
  };

  return (
    <div
      ref={menu}
      className="menu-panel context-menu"
      role="menu"
      aria-label="Stage"
      data-testid="stage-context-menu"
      style={{
        left: place.left,
        top: place.top,
        maxHeight: place.maxHeight,
        overflowY: place.maxHeight ? 'auto' : undefined,
      }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={onKeyDown}
    >
      {choice('Cut', 'cut')}
      {choice('Copy', 'copy')}
      {choice('Paste', 'paste', true)}
      {choice('Duplicate', 'duplicate')}
      {choice('Delete', 'delete')}
      <div className="menu-separator" role="separator" />
      {choice('Bring to Front', 'front')}
      {choice('Bring Forward', 'forward')}
      {choice('Send Backward', 'backward')}
      {choice('Send to Back', 'back')}
      <div className="menu-separator" role="separator" />
      {choice('Group', 'group', canGroup)}
      {choice('Ungroup', 'ungroup', canUngroup)}
      {choice('Lock', 'lock')}
      <div className="menu-separator" role="separator" />
      {choice('New Trigger…', 'trigger', !!one)}
      {choice('States', 'states', !!one)}
      {choice('Timing', 'timing', any)}
      {choice('Animations', 'animations', any)}
      <div className="menu-separator" role="separator" />
      {choice('Alt Text…', 'altText', !!one)}
      {choice('Size and Position…', 'sizePosition', !!one)}
      {choice('Replace Picture…', 'replacePicture', picture)}
    </div>
  );
}
