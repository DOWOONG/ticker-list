import { screen, type BrowserWindow } from 'electron';
import type { AppSettings } from './tickerFetch';

export const DEFAULT_PANEL_WIDTH = 200;
const PANEL_MIN_HEIGHT = 48;
const MIN_PANEL_WIDTH = 160;
const MAX_PANEL_WIDTH = 480;

export function getPanelWidth(settings?: AppSettings): number {
  const width = settings?.display?.panelWidth ?? DEFAULT_PANEL_WIDTH;
  return Math.min(Math.max(width, MIN_PANEL_WIDTH), MAX_PANEL_WIDTH);
}

export function positionPanelWindow(
  win: BrowserWindow,
  contentHeight: number,
  settings?: AppSettings,
): number {
  const { x, y, width, height: workHeight } = screen.getPrimaryDisplay().workArea;
  const panelWidth = getPanelWidth(settings);
  const panelHeight = Math.min(Math.max(contentHeight, PANEL_MIN_HEIGHT), workHeight);

  let panelX = settings?.display?.panelX;
  let panelY = settings?.display?.panelY;

  if (panelX == null || panelY == null) {
    panelX = x + width - panelWidth;
    panelY = y + workHeight - panelHeight;
  }

  panelX = Math.min(Math.max(panelX, x), x + width - panelWidth);
  panelY = Math.min(Math.max(panelY, y), y + workHeight - panelHeight);

  win.setBounds({
    x: Math.round(panelX),
    y: Math.round(panelY),
    width: panelWidth,
    height: panelHeight,
  });

  return panelHeight;
}
