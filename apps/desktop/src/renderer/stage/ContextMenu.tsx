/**
 * The menu a right-click on the stage opens (B33 part A), drawn by `MenuPanel`.
 */
import type { SceneObject } from '@vedraopus/model';
import { commandKey, DELETE_KEY, keysFor, MenuPanel } from '../components/MenuPanel';
import type { MenuEntry } from '../components/MenuPanel';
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
  | 'replace';

/** Replace's name for a picture, a video or a sound (B33); other objects have none. */
export function replaceLabel(object: SceneObject | undefined): string | undefined {
  if (object?.type === 'image') return 'Replace Picture…';
  if (object?.type === 'video') return 'Replace Video…';
  if (object?.type === 'audio') return 'Replace Sound…';
  return undefined;
}

interface ContextMenuProps {
  /** Where the right-click was, in client pixels. */
  at: Point;
  selection: readonly SceneObject[];
  onAction: (action: ContextAction) => void;
  onClose: () => void;
}

export function ContextMenu({ at, selection, onAction, onClose }: ContextMenuProps) {
  const editable = selection.filter((object) => !object.locked);
  const any = editable.length > 0;
  const one = selection.length === 1 ? selection[0] : undefined;
  const replace = replaceLabel(one);
  const item = (
    label: string,
    action: ContextAction,
    enabled = any,
    shortcut?: MenuEntry['shortcut'],
  ): MenuEntry => ({ label, onChoose: () => onAction(action), enabled, shortcut });

  return (
    <MenuPanel
      at={at}
      label="Stage"
      testId="stage-context-menu"
      onClose={onClose}
      entries={[
        item('Cut', 'cut', any, commandKey('X')),
        item('Copy', 'copy', any, commandKey('C')),
        item('Paste', 'paste', true, commandKey('V')),
        item('Duplicate', 'duplicate', any, commandKey('D')),
        item('Delete', 'delete', any, DELETE_KEY),
        null,
        item('Bring to Front', 'front', any, keysFor('CmdOrCtrl+Shift+]')),
        item('Bring Forward', 'forward', any, keysFor('CmdOrCtrl+]')),
        item('Send Backward', 'backward', any, keysFor('CmdOrCtrl+[')),
        item('Send to Back', 'back', any, keysFor('CmdOrCtrl+Shift+[')),
        null,
        item('Group', 'group', editable.length >= 2, commandKey('G')),
        item(
          'Ungroup',
          'ungroup',
          selection.some((object) => object.type === 'group'),
          keysFor('CmdOrCtrl+Shift+G'),
        ),
        item('Lock', 'lock'),
        null,
        item('New Trigger…', 'trigger', !!one),
        item('States', 'states', !!one),
        item('Timing', 'timing'),
        item('Animations', 'animations'),
        null,
        item('Alt Text…', 'altText', !!one),
        item('Size and Position…', 'sizePosition', !!one),
        // A picture, video or sound names its own kind; anything else keeps Picture, dimmed.
        item(replace ?? 'Replace Picture…', 'replace', !!replace && !one?.locked),
      ]}
    />
  );
}
