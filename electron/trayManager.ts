import { Menu, Tray, nativeImage, type BrowserWindow } from 'electron';
import path from 'node:path';

export interface TrayCallbacks {
  getMainWindow: () => BrowserWindow | null;
  onShowTicker: () => void;
  onHideTicker: () => void;
  onOpenSettings: () => void;
  onToggleClickThrough: () => void;
  onRefresh: () => void;
  onCheckUpdates: () => void;
  onQuit: () => void;
  getClickThroughLabel: () => string;
}

export class TrayManager {
  private tray: Tray | null = null;

  constructor(
    private readonly iconPath: string,
    private readonly callbacks: TrayCallbacks,
  ) {}

  create(): void {
    if (this.tray) return;

    const image = nativeImage.createFromPath(this.iconPath);
    this.tray = new Tray(image.resize({ width: 16, height: 16 }));
    this.tray.setToolTip('Ticker List');
    this.rebuildMenu();

    this.tray.on('double-click', () => {
      this.callbacks.onShowTicker();
    });
  }

  rebuildMenu(): void {
    if (!this.tray) return;

    const win = this.callbacks.getMainWindow();
    const isVisible = win && !win.isDestroyed() && win.isVisible();

    const menu = Menu.buildFromTemplate([
      {
        label: isVisible ? '티커 숨기기' : '티커 보이기',
        click: () => {
          if (isVisible) this.callbacks.onHideTicker();
          else this.callbacks.onShowTicker();
        },
      },
      {
        label: '설정',
        click: () => this.callbacks.onOpenSettings(),
      },
      {
        label: '새로고침',
        click: () => this.callbacks.onRefresh(),
      },
      {
        label: this.callbacks.getClickThroughLabel(),
        click: () => this.callbacks.onToggleClickThrough(),
      },
      { type: 'separator' },
      {
        label: '업데이트 확인',
        click: () => this.callbacks.onCheckUpdates(),
      },
      { type: 'separator' },
      {
        label: '종료',
        click: () => this.callbacks.onQuit(),
      },
    ]);

    this.tray.setContextMenu(menu);
  }

  destroy(): void {
    this.tray?.destroy();
    this.tray = null;
  }
}

export function getTrayIconPath(appPath: string): string {
  return path.join(appPath, 'build', 'icon.png');
}
