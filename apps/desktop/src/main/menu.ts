import { Menu, shell } from 'electron';
import type { MenuItemConstructorOptions } from 'electron';

const isMac = process.platform === 'darwin';

/**
 * Application menu skeleton. Items with `enabled: false` are placeholders whose
 * commands arrive with later work packages (file handling in P1.3, editing
 * commands in P1.2/P2.2, insert in P2.3+). `CmdOrCtrl` gives each platform its
 * own modifier.
 */
export function buildApplicationMenu(): Menu {
  const template: MenuItemConstructorOptions[] = [
    ...(isMac ? [{ role: 'appMenu' } as MenuItemConstructorOptions] : []),
    {
      label: '&File',
      submenu: [
        { label: 'New Project', accelerator: 'CmdOrCtrl+N', enabled: false },
        { label: 'Open…', accelerator: 'CmdOrCtrl+O', enabled: false },
        { type: 'separator' },
        { label: 'Save', accelerator: 'CmdOrCtrl+S', enabled: false },
        { label: 'Save As…', accelerator: 'CmdOrCtrl+Shift+S', enabled: false },
        { type: 'separator' },
        { label: 'Publish…', accelerator: 'F10', enabled: false },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    {
      label: '&Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'delete' },
        { type: 'separator' },
        { role: 'selectAll' },
      ],
    },
    {
      label: '&View',
      submenu: [
        { label: 'Story View', accelerator: 'CmdOrCtrl+1', enabled: false },
        { label: 'Slide View', accelerator: 'CmdOrCtrl+2', enabled: false },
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
        { label: 'New Slide', accelerator: 'CmdOrCtrl+M', enabled: false },
        { type: 'separator' },
        { label: 'Text Box', enabled: false },
        { label: 'Shape', enabled: false },
        { label: 'Picture…', enabled: false },
        { label: 'Button', enabled: false },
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
