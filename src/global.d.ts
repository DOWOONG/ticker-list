import type { TickerQuote } from '@/types/ticker';
import type { DisplaySettings } from '@/types/ticker';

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

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};
