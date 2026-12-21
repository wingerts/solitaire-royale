/**
 * Preload script - exposes safe IPC to the renderer.
 */

import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('solitaireAPI', {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  setSettings: (settings: any) => ipcRenderer.invoke('settings:set', settings),
  getVersion: () => ipcRenderer.invoke('app:version'),
  newGame: (settings?: any) => ipcRenderer.invoke('game:new', settings),
  getState: () => ipcRenderer.invoke('game:state'),
  move: (from: any, to: any) => ipcRenderer.invoke('game:move', from, to),
  draw: () => ipcRenderer.invoke('game:draw'),
  undo: () => ipcRenderer.invoke('game:undo'),
  autoCollect: () => ipcRenderer.invoke('game:autocollect'),
  hint: () => ipcRenderer.invoke('game:hint'),
  tick: () => ipcRenderer.invoke('game:tick'),
  checkStuck: () => ipcRenderer.invoke('game:stuck')
});