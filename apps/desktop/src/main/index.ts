import { app, BrowserWindow, Menu, shell } from 'electron';
import { join } from 'node:path';
import { registerIpcHandlers } from './ipc';
import { buildApplicationMenu } from './menu';
import { loadWindowState, trackWindowState } from './window-state';

// Tests point this at a throwaway directory so they never touch real settings.
const userDataOverride = process.env['ELOQUENT_USER_DATA'];
if (userDataOverride) app.setPath('userData', userDataOverride);

function createMainWindow(): BrowserWindow {
  const { maximized, ...bounds } = loadWindowState();
  const window = new BrowserWindow({
    ...bounds,
    minWidth: 960,
    minHeight: 600,
    show: false,
    title: 'Eloquent',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  if (maximized) window.maximize();
  trackWindowState(window);
  window.once('ready-to-show', () => window.show());

  // The editor never navigates away from itself and never opens child windows;
  // external links go to the system browser.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  window.webContents.on('will-navigate', (event) => event.preventDefault());

  const devServerUrl = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devServerUrl) {
    void window.loadURL(devServerUrl);
  } else {
    void window.loadFile(join(import.meta.dirname, '../renderer/index.html'));
  }
  return window;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (!window) return;
    if (window.isMinimized()) window.restore();
    window.focus();
  });

  void app.whenReady().then(() => {
    registerIpcHandlers();
    Menu.setApplicationMenu(buildApplicationMenu());
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
