import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  screen,
  shell,
} from 'electron';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fetchAllQuotes, isAppSettings, type AppSettings } from './tickerFetch';
import { TickerStreamManager } from './tickerStream';
import { getPanelWidth, positionPanelWindow } from './panelLayout';
import { PassthroughController } from './passthroughMode';
import { PriceAlertMonitor } from './priceAlertMonitor';
import { migrateSettings } from './settingsMigration';
import { TrayManager } from './trayManager';
import { checkForUpdatesManually, setupAutoUpdater } from './updater';

const isDev = !!process.env['VITE_DEV_SERVER_URL'];

function devPageUrl(page: string): string {
  const base = process.env['VITE_DEV_SERVER_URL'] ?? 'http://localhost:5173/';
  return new URL(page.replace(/^\//, ''), base.endsWith('/') ? base : `${base}/`).href;
}

function getAppIconPath(): string {
  return path.join(app.getAppPath(), 'build', 'icon.png');
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}
const INITIAL_PANEL_HEIGHT = 80;

let mainWindow: BrowserWindow | null = null;
let settingsWindow: BrowserWindow | null = null;
let streamManager: TickerStreamManager | null = null;
let currentPanelHeight = INITIAL_PANEL_HEIGHT;
let passthroughController: PassthroughController | null = null;
let priceAlertMonitor: PriceAlertMonitor | null = null;
let trayManager: TrayManager | null = null;
let currentSettings: AppSettings | null = null;
let positionSaveTimer: ReturnType<typeof setTimeout> | null = null;

async function loadSettingsFromDisk(): Promise<AppSettings> {
  await ensureSettings();
  const content = await fs.readFile(getSettingsPath(), 'utf-8');
  currentSettings = JSON.parse(content) as AppSettings;
  return currentSettings;
}

async function startTickerStream(): Promise<void> {
  streamManager?.stop();
  const settings = await loadSettingsFromDisk();
  streamManager = new TickerStreamManager(() => mainWindow, settings, priceAlertMonitor);
  await streamManager.start();
}

function getSettingsPath(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

function getDefaultSettingsPath(): string {
  return path.join(app.getAppPath(), 'settings.default.json');
}

async function ensureSettings(): Promise<void> {
  const settingsPath = getSettingsPath();
  const defaultPath = getDefaultSettingsPath();
  const defaultContent = await fs.readFile(defaultPath, 'utf-8');
  const defaultSettings = JSON.parse(defaultContent) as AppSettings;
  const defaultVersion = defaultSettings.version ?? 1;

  try {
    const userContent = await fs.readFile(settingsPath, 'utf-8');
    const userSettings = JSON.parse(userContent) as AppSettings;
    const userVersion = userSettings.version ?? 0;

    if (userVersion < defaultVersion) {
      const migrated = migrateSettings(userSettings, defaultSettings);
      await fs.writeFile(settingsPath, `${JSON.stringify(migrated, null, 2)}\n`, 'utf-8');
    }
  } catch {
    await fs.mkdir(path.dirname(settingsPath), { recursive: true });
    await fs.writeFile(settingsPath, defaultContent, 'utf-8');
  }
}

function enableAutoLaunch(): void {
  if (!app.isPackaged) return;

  app.setLoginItemSettings({
    openAtLogin: true,
    openAsHidden: false,
    name: 'Ticker List',
    path: process.execPath,
  });
}

function setupSingleInstance(): void {
  app.on('second-instance', () => {
    showTickerWindow();
  });
}

function showTickerWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) {
    createTickerWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  trayManager?.rebuildMenu();
}

function hideTickerWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  mainWindow.hide();
  trayManager?.rebuildMenu();
}

function applyDisplaySettings(settings: AppSettings): void {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const width = getPanelWidth(settings);
  const bounds = mainWindow.getBounds();
  mainWindow.setBounds({ ...bounds, width });
  positionPanelWindow(mainWindow, currentPanelHeight, settings);
  passthroughController?.setAlwaysPassthrough(settings.display?.clickThrough === true);
  mainWindow.webContents.send('ticker:display', settings.display ?? {});
  trayManager?.rebuildMenu();
}

async function savePanelPosition(): Promise<void> {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const settings = await loadSettingsFromDisk();
  const bounds = mainWindow.getBounds();
  const next: AppSettings = {
    ...settings,
    display: {
      ...settings.display,
      panelX: bounds.x,
      panelY: bounds.y,
    },
  };
  await fs.writeFile(getSettingsPath(), `${JSON.stringify(next, null, 2)}\n`, 'utf-8');
  currentSettings = next;
}

function schedulePanelPositionSave(): void {
  if (positionSaveTimer) clearTimeout(positionSaveTimer);
  positionSaveTimer = setTimeout(() => {
    positionSaveTimer = null;
    void savePanelPosition();
  }, 500);
}

function setupTray(): void {
  trayManager = new TrayManager(getAppIconPath(), {
    getMainWindow: () => mainWindow,
    onShowTicker: showTickerWindow,
    onHideTicker: hideTickerWindow,
    onOpenSettings: openSettingsWindow,
    onToggleClickThrough: () => {
      void toggleClickThrough();
    },
    onRefresh: () => {
      void streamManager?.refresh();
    },
    onCheckUpdates: () => {
      void checkForUpdatesManually().then((message) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('app:toast', message);
        }
      });
    },
    onQuit: () => app.quit(),
    getClickThroughLabel: () => {
      const enabled = passthroughController?.isAlwaysPassthrough() ?? false;
      return enabled ? '클릭 통과 끄기' : '클릭 통과 켜기';
    },
  });
  trayManager.create();
}

async function toggleClickThrough(): Promise<void> {
  const settings = await loadSettingsFromDisk();
  const nextEnabled = !(settings.display?.clickThrough === true);
  const next: AppSettings = {
    ...settings,
    display: {
      ...settings.display,
      clickThrough: nextEnabled,
    },
  };
  await fs.writeFile(getSettingsPath(), `${JSON.stringify(next, null, 2)}\n`, 'utf-8');
  currentSettings = next;
  passthroughController?.setAlwaysPassthrough(nextEnabled);
  trayManager?.rebuildMenu();
}

if (gotSingleInstanceLock) {
  app.whenReady().then(async () => {
    await ensureSettings();
    priceAlertMonitor = new PriceAlertMonitor(loadSettingsFromDisk);
    enableAutoLaunch();
    setupSingleInstance();
    registerIpcHandlers();
    setupDisplayListeners();
    setupTray();
    setupAutoUpdater();
    await loadSettingsFromDisk();
    createTickerWindow();
  });

  app.on('window-all-closed', () => {
    // 트레이에서 계속 실행
  });

  app.on('activate', () => {
    showTickerWindow();
  });

  app.on('before-quit', () => {
    streamManager?.stop();
    trayManager?.destroy();
  });
}

async function createTickerWindow(): Promise<void> {
  const settings = currentSettings ?? (await loadSettingsFromDisk());
  const panelWidth = getPanelWidth(settings);
  const { x, y, width, height: workHeight } = screen.getPrimaryDisplay().workArea;
  const panelX = settings.display?.panelX ?? x + width - panelWidth;
  const panelY = settings.display?.panelY ?? y + workHeight - INITIAL_PANEL_HEIGHT;

  mainWindow = new BrowserWindow({
    width: panelWidth,
    height: INITIAL_PANEL_HEIGHT,
    x: Math.round(panelX),
    y: Math.round(panelY),
    icon: getAppIconPath(),
    frame: false,
    transparent: true,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  if (isDev) {
    void mainWindow.loadURL(process.env['VITE_DEV_SERVER_URL']!);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    if (!mainWindow) return;
    mainWindow.show();
    passthroughController = new PassthroughController(() => mainWindow);
    passthroughController.start();
    applyDisplaySettings(settings);
  });

  mainWindow.on('moved', () => {
    schedulePanelPositionSave();
  });

  mainWindow.on('closed', () => {
    passthroughController?.stop();
    passthroughController = null;
    streamManager?.stop();
    streamManager = null;
    mainWindow = null;
    trayManager?.rebuildMenu();
  });
}

function setupDisplayListeners(): void {
  screen.on('display-metrics-changed', () => {
    if (!mainWindow || mainWindow.isDestroyed() || !currentSettings) return;
    currentPanelHeight = positionPanelWindow(mainWindow, currentPanelHeight, currentSettings);
  });
}

function buildContextMenu(): Menu {
  const clickThrough = passthroughController?.isAlwaysPassthrough() ?? false;
  return Menu.buildFromTemplate([
    {
      label: '새로고침',
      click: () => {
        void streamManager?.refresh();
      },
    },
    {
      label: '설정',
      click: () => {
        openSettingsWindow();
      },
    },
    {
      label: clickThrough ? '클릭 통과 끄기' : '클릭 통과 켜기',
      click: () => {
        void toggleClickThrough();
      },
    },
    {
      label: 'JSON 설정 파일',
      click: () => {
        void openSettingsFile();
      },
    },
    {
      label: '텔레그램 테스트',
      click: () => {
        void priceAlertMonitor?.sendTestMessage().catch((error: unknown) => {
          const message = error instanceof Error ? error.message : String(error);
          console.error('[telegram test]', message);
        });
      },
    },
    { type: 'separator' },
    {
      label: '종료',
      click: () => {
        app.quit();
      },
    },
  ]);
}

async function openSettingsFile(): Promise<void> {
  await ensureSettings();
  await shell.openPath(getSettingsPath());
}

function openSettingsWindow(): void {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 520,
    height: 720,
    resizable: true,
    minimizable: true,
    maximizable: false,
    minWidth: 480,
    minHeight: 560,
    title: 'Ticker List 설정',
    backgroundColor: '#0a120a',
    autoHideMenuBar: true,
    icon: getAppIconPath(),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  if (isDev) {
    void settingsWindow.loadURL(devPageUrl('settings.html'));
  } else {
    void settingsWindow.loadFile(path.join(__dirname, '../dist/settings.html'));
  }

  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

async function saveSettingsToDisk(settings: AppSettings): Promise<void> {
  await fs.writeFile(getSettingsPath(), `${JSON.stringify(settings, null, 2)}\n`, 'utf-8');
  currentSettings = settings;
  applyDisplaySettings(settings);
  await startTickerStream();
  mainWindow?.webContents.send('ticker:refresh');
}

function registerIpcHandlers(): void {
  ipcMain.handle('settings:get', async () => {
    await ensureSettings();
    const content = await fs.readFile(getSettingsPath(), 'utf-8');
    return JSON.parse(content) as unknown;
  });

  ipcMain.handle('settings:getPath', () => getSettingsPath());

  ipcMain.handle('settings:save', async (_event, settings: unknown) => {
    if (!isAppSettings(settings)) {
      throw new Error('유효하지 않은 설정입니다');
    }
    await ensureSettings();
    await saveSettingsToDisk(settings);
    return settings;
  });

  ipcMain.handle('settings:openFile', async () => {
    await openSettingsFile();
  });

  ipcMain.handle('settings:export', async () => {
    const result = await dialog.showSaveDialog({
      title: '설정보내기',
      defaultPath: 'ticker-list-settings.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (result.canceled || !result.filePath) return false;
    const content = await fs.readFile(getSettingsPath(), 'utf-8');
    await fs.writeFile(result.filePath, content, 'utf-8');
    return true;
  });

  ipcMain.handle('settings:import', async () => {
    const result = await dialog.showOpenDialog({
      title: '설정 가져오기',
      filters: [{ name: 'JSON', extensions: ['json'] }],
      properties: ['openFile'],
    });
    if (result.canceled || result.filePaths.length === 0) return false;
    const importPath = result.filePaths[0];
    if (!importPath) return false;
    const content = await fs.readFile(importPath, 'utf-8');
    const imported = JSON.parse(content) as unknown;
    if (!isAppSettings(imported)) {
      throw new Error('유효하지 않은 설정 파일입니다');
    }
    const defaultContent = await fs.readFile(getDefaultSettingsPath(), 'utf-8');
    const defaults = JSON.parse(defaultContent) as AppSettings;
    const merged = migrateSettings(imported, defaults);
    await saveSettingsToDisk(merged);
    return true;
  });

  ipcMain.handle('settings:resetPosition', async () => {
    const settings = await loadSettingsFromDisk();
    const next: AppSettings = {
      ...settings,
      display: {
        ...settings.display,
        panelX: null,
        panelY: null,
      },
    };
    await saveSettingsToDisk(next);
  });

  ipcMain.handle('telegram:test', async () => {
    await priceAlertMonitor?.sendTestMessage();
  });

  ipcMain.handle('telegram:testSymbol', async (_event, symbol: unknown) => {
    if (typeof symbol !== 'string' || !symbol.trim()) {
      throw new Error('종목 이름이 필요합니다');
    }
    await priceAlertMonitor?.sendTestAlertForSymbol(symbol.trim());
  });

  ipcMain.handle('app:checkUpdates', async () => {
    return checkForUpdatesManually();
  });

  ipcMain.handle('ticker:fetchQuotes', async (_event, settings: unknown) => {
    if (!isAppSettings(settings)) {
      throw new Error('유효하지 않은 설정');
    }
    return fetchAllQuotes(settings);
  });

  ipcMain.handle('ticker:subscribe', async () => {
    if (!streamManager) {
      await startTickerStream();
    }
    if (currentSettings) {
      mainWindow?.webContents.send('ticker:display', currentSettings.display ?? {});
    }
    return streamManager?.refresh() ?? [];
  });

  ipcMain.on('ticker:resize', (_event, height: unknown) => {
    if (!mainWindow || mainWindow.isDestroyed() || typeof height !== 'number') return;
    currentPanelHeight = positionPanelWindow(
      mainWindow,
      Math.round(height),
      currentSettings ?? undefined,
    );
  });

  ipcMain.on('context-menu:show', () => {
    if (!mainWindow) return;
    passthroughController?.forceDisable();
    const menu = buildContextMenu();
    menu.popup({ window: mainWindow });
  });

  ipcMain.on('app:quit', () => {
    app.quit();
  });
}
