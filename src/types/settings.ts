import type { AppSettings } from './ticker';

export const DEFAULT_REFRESH_INTERVAL_MS = 30_000;
export const MIN_REFRESH_INTERVAL_MS = 30_000;

export const DEFAULT_SETTINGS: AppSettings = {
  version: 8,
  symbols: [
    { symbol: 'BTC', provider: 'binance', type: 'crypto', externalId: 'BTCUSDT' },
    { symbol: 'ETH', provider: 'binance', type: 'crypto', externalId: 'ETHUSDT' },
    { symbol: 'ROA', provider: 'bithumb', type: 'crypto', externalId: 'ROA_KRW' },
    { symbol: 'NASDAQ', provider: 'yahoo', type: 'index', externalId: 'NQ=F' },
    { symbol: 'GOLD', provider: 'yahoo', type: 'forex', externalId: 'GC=F' },
    { symbol: 'USDT/KRW', provider: 'bithumb', type: 'forex', externalId: 'USDT_KRW' },
    { symbol: 'SpaceX', provider: 'yahoo', type: 'stock', externalId: 'SPCX' },
  ],
  refreshIntervalMs: DEFAULT_REFRESH_INTERVAL_MS,
  telegram: {
    enabled: true,
    botToken: '',
    chatId: '',
  },
  priceAlerts: [
    {
      symbol: 'ROA',
      changePercentThresholds: [4, 7, 10],
      enabled: true,
    },
  ],
  display: {
    panelWidth: 200,
    fontSize: 12,
    layout: 'vertical',
    opacity: 0.5,
    clickThrough: false,
    panelX: null,
    panelY: null,
  },
  notifications: {
    windowsToast: true,
  },
  alerts: {
    cooldownMinutes: 30,
  },
};

export function isAppSettings(value: unknown): value is AppSettings {
  if (typeof value !== 'object' || value === null) return false;
  const obj = value as Record<string, unknown>;
  if (!Array.isArray(obj['symbols'])) return false;
  if (typeof obj['refreshIntervalMs'] !== 'number') return false;
  return obj['symbols'].every(
    (s: unknown) =>
      typeof s === 'object' &&
      s !== null &&
      typeof (s as Record<string, unknown>)['symbol'] === 'string' &&
      typeof (s as Record<string, unknown>)['provider'] === 'string' &&
      typeof (s as Record<string, unknown>)['type'] === 'string',
  );
}
