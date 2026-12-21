/**
 * Electron main process - window management and IPC.
 */

import { app, BrowserWindow, ipcMain } from 'electron';
import * as path from 'path';
import { UserSettings, DEFAULT_SETTINGS } from '../shared/types';
import { createEngine } from '../shared';
import { GameEngine } from '../shared/engine';
import { loadSettings, saveSettings } from './settings';

let mainWindow: BrowserWindow | null = null;
let currentEngine: GameEngine | null = null;
let settings: UserSettings = DEFAULT_SETTINGS;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    },
    title: 'Solitaire Royale',
    backgroundColor: '#1a5c2a',
    show: false
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// --- IPC Handlers ---

ipcMain.handle('settings:get', () => {
  return settings;
});

ipcMain.handle('settings:set', (_event, newSettings: Partial<UserSettings>) => {
  settings = saveSettings(newSettings);
  if (newSettings.variant) {
    currentEngine = createEngine(settings);
    currentEngine.newGame();
  }
  return settings;
});

ipcMain.handle('app:version', () => {
  return app.getVersion();
});

ipcMain.handle('game:new', (_event, gameSettings?: Partial<UserSettings>) => {
  const merged = { ...settings, ...gameSettings };
  currentEngine = createEngine(merged);
  currentEngine.newGame();
  return currentEngine.getState();
});

ipcMain.handle('game:state', () => {
  if (!currentEngine) {
    currentEngine = createEngine(settings);
    currentEngine.newGame();
  }
  return currentEngine.getState();
});

ipcMain.handle('game:move', (_event, from: any, to: any) => {
  if (!currentEngine) return { success: false, message: 'No game in progress' };
  const result = currentEngine.move(from, to);
  return { ...result, state: currentEngine.getState() };
});

ipcMain.handle('game:draw', () => {
  if (!currentEngine) return { success: false, message: 'No game in progress' };
  const result = currentEngine.drawFromStock();
  return { ...result, state: currentEngine.getState() };
});

ipcMain.handle('game:undo', () => {
  if (!currentEngine) return { success: false, message: 'No game in progress' };
  const result = currentEngine.undo();
  return { ...result, state: currentEngine.getState() };
});

ipcMain.handle('game:autocollect', () => {
  if (!currentEngine) return { success: false, moved: 0 };
  const moved = currentEngine.autoCollect();
  return { success: true, moved, state: currentEngine.getState() };
});

ipcMain.handle('game:hint', () => {
  if (!currentEngine) return null;
  const moves = currentEngine.getLegalMoves();
  return moves.length > 0 ? moves[0] : null;
});

ipcMain.handle('game:tick', () => {
  if (!currentEngine) return null;
  currentEngine.tick();
  return currentEngine.getState();
});

ipcMain.handle('game:stuck', () => {
  if (!currentEngine) return false;
  return currentEngine.checkStuck();
});

app.whenReady().then(() => {
  settings = loadSettings();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});