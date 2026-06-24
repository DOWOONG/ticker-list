import { contextBridge, ipcRenderer } from 'electron';
import type { DisplaySettings, TickerQuote } from './tickerFetch';

export interface ElectronAPI {
  getSettings: () => Promise<unknown>;
  getSettingsPath: () => Promise<string>;
  saveSettings: (settings: unknown) => Promise<unknown>;
  openSettingsFile: () => Promise<void>;
  exportSettings: () => Promise<boolean>;
  importSettings: () => Promise<boolean>;
  resetPanelPosition: () => Promise<void>;
  sendTelegramTest: () => Promise<void>;
  sendTelegramTestSymbol: (symbol: string) => Promise<void>;
  checkForUpdates: () => Promise<string>;
  fetchQuotes: (settings: unknown) => Promise<unknown>;
  subscribeTicker: () => Promise<TickerQuote[]>;
  resizePanel: (height: number) => void;
  showContextMenu: () => void;
  onPassthroughChange: (callback: (active: boolean) => void) => () => void;
  onHoldProgress: (callback: (progress: number) => void) => () => void;
  onQuotesUpdate: (callback: (quotes: TickerQuote[]) => void) => () => void;
  onDisplayUpdate: (callback: (display: DisplaySettings) => void) => () => void;
  onRefresh: (callback: () => void) => () => void;
  onAppToast: (callback: (message: string) => void) => () => void;
  quit: () => void;
}

const electronAPI: ElectronAPI = {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  getSettingsPath: () => ipcRenderer.invoke('settings:getPath'),
  saveSettings: (settings) => ipcRenderer.invoke('settings:save', settings),
  openSettingsFile: () => ipcRenderer.invoke('settings:openFile'),
  exportSettings: () => ipcRenderer.invoke('settings:export') as Promise<boolean>,
  importSettings: () => ipcRenderer.invoke('settings:import') as Promise<boolean>,
  resetPanelPosition: () => ipcRenderer.invoke('settings:resetPosition') as Promise<void>,
  sendTelegramTest: () => ipcRenderer.invoke('telegram:test'),
  sendTelegramTestSymbol: (symbol) => ipcRenderer.invoke('telegram:testSymbol', symbol),
  checkForUpdates: () => ipcRenderer.invoke('app:checkUpdates') as Promise<string>,
  fetchQuotes: (settings) => ipcRenderer.invoke('ticker:fetchQuotes', settings),
  subscribeTicker: () => ipcRenderer.invoke('ticker:subscribe') as Promise<TickerQuote[]>,
  resizePanel: (height) => ipcRenderer.send('ticker:resize', height),
  showContextMenu: () => ipcRenderer.send('context-menu:show'),
  onPassthroughChange: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, active: boolean) => callback(active);
    ipcRenderer.on('ticker:passthrough', handler);
    return () => ipcRenderer.removeListener('ticker:passthrough', handler);
  },
  onHoldProgress: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, progress: number) => callback(progress);
    ipcRenderer.on('ticker:hold-progress', handler);
    return () => ipcRenderer.removeListener('ticker:hold-progress', handler);
  },
  onQuotesUpdate: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, quotes: TickerQuote[]) => callback(quotes);
    ipcRenderer.on('ticker:quotes', handler);
    return () => ipcRenderer.removeListener('ticker:quotes', handler);
  },
  onDisplayUpdate: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, display: DisplaySettings) => callback(display);
    ipcRenderer.on('ticker:display', handler);
    return () => ipcRenderer.removeListener('ticker:display', handler);
  },
  onRefresh: (callback: () => void) => {
    const handler = () => callback();
    ipcRenderer.on('ticker:refresh', handler);
    return () => ipcRenderer.removeListener('ticker:refresh', handler);
  },
  onAppToast: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, message: string) => callback(message);
    ipcRenderer.on('app:toast', handler);
    return () => ipcRenderer.removeListener('app:toast', handler);
  },
  quit: () => ipcRenderer.send('app:quit'),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
