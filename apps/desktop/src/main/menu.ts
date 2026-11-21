import { Menu, shell } from 'electron';
import type { MenuItemConstructorOptions } from 'electron';
import type { IpcEvents } from '../shared/ipc';

const isMac = process.platform === 'darwin';

/**
 * Application menu. Items with a `click` are carried out by the renderer.
 * Items with `enabled: false` are placeholders whose commands arrive with
 * later work packages (editing commands in P2.2, insert in P2.3+, publish in
 * P3.5). `CmdOrCtrl` gives each platform its own modifier.
 */
export function buildApplicationMenu(
  onCommand: (command: IpcEvents['event:menuCommand']) => void,
): Menu {
  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' } as MenuItemConstructorOptions] : []),
    {
      label: '&File',
      submenu: [
        { label: 'New Project', accelerator: 'CmdOrCtrl+N', click: () => onCommand('new') },
        { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: () => onCommand('open') },
        { type: 'separator' },
        { label: 'Save', accelerator: 'CmdOrCtrl+S', click: () => onCommand('save') },
        {
          id: 'file.saveAs',
          label: 'Save As…',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => onCommand('saveAs'),
        },
        { type: 'separator' },
        {
          id: 'file.translation',
          label: 'Translation…',
          click: () => onCommand('translation'),
        },
        {
          id: 'file.publish',
          label: 'Publish…',
          accelerator: 'F10',
          click: () => onCommand('publish'),
        },
        {
          id: 'file.preview',
          label: 'Preview Project',
          accelerator: 'F12',
          click: () => onCommand('preview'),
        },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: '&Edit',
      submenu: [
        // Not the built-in roles: those only undo typing in a text field. The
        // renderer decides between that and the document's own history.
        {
          id: 'edit.undo',
          label: 'Undo',
          accelerator: 'CmdOrCtrl+Z',
          click: () => onCommand('undo'),
        },
        {
          id: 'edit.redo',
          label: 'Redo',
          accelerator: isMac ? 'Shift+Cmd+Z' : 'Ctrl+Y',
          click: () => onCommand('redo'),
        },
        { type: 'separator' },
        // Also not roles: the renderer cuts and copies objects on the stage,
        // and hands the work to the browser when a text field has focus.
        {
          id: 'edit.cut',
          label: 'Cut',
          accelerator: 'CmdOrCtrl+X',
          click: () => onCommand('cut'),
        },
        {
          id: 'edit.copy',
          label: 'Copy',
          accelerator: 'CmdOrCtrl+C',
          click: () => onCommand('copy'),
        },
        {
          id: 'edit.paste',
          label: 'Paste',
          accelerator: 'CmdOrCtrl+V',
          click: () => onCommand('paste'),
        },
        {
          id: 'edit.duplicate',
          label: 'Duplicate',
          accelerator: 'CmdOrCtrl+D',
          click: () => onCommand('duplicate'),
        },
        { id: 'edit.delete', label: 'Delete', click: () => onCommand('delete') },
        { type: 'separator' },
        {
          id: 'edit.selectAll',
          label: 'Select All',
          accelerator: 'CmdOrCtrl+A',
          click: () => onCommand('selectAll'),
        },
      ],
    },
    {
      label: '&View',
      submenu: [
        {
          id: 'view.overview',
          label: 'Overview',
          accelerator: 'CmdOrCtrl+1',
          click: () => onCommand('overview'),
        },
        {
          id: 'view.slide',
          label: 'Slide View',
          accelerator: 'CmdOrCtrl+2',
          click: () => onCommand('slideView'),
        },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' },
      ],
    },
    {
      label: '&Insert',
      submenu: [
        {
          id: 'insert.newSlide',
          label: 'New Slide',
          accelerator: 'CmdOrCtrl+M',
          click: () => onCommand('newSlide'),
        },
        { type: 'separator' },
        { id: 'insert.textBox', label: 'Text Box', click: () => onCommand('insertTextBox') },
        { id: 'insert.shape', label: 'Rectangle', click: () => onCommand('insertShape') },
        { id: 'insert.picture', label: 'Picture…', click: () => onCommand('insertPicture') },
        { id: 'insert.button', label: 'Button', click: () => onCommand('insertButton') },
      ],
    },
    {
      role: 'help',
      submenu: [
        {
          label: 'Project Repository',
          click: () => void shell.openExternal('https://github.com/lpgeach/project-eloquent'),
        },
      ],
    },
  ];
  return Menu.buildFromTemplate(template);
}
