export type ProviderName = 'dummy' | 'binance' | 'bithumb' | 'coingecko' | 'yahoo';

export type SymbolType = 'crypto' | 'index' | 'forex' | 'stock';

export type TickerLayout = 'vertical' | 'marquee';

export interface SymbolConfig {
  symbol: string;
  provider: ProviderName;
  type: SymbolType;
  externalId?: string;
}

export interface TelegramConfig {
  enabled: boolean;
  botToken: string;
  chatId: string;
}

export interface PriceAlertConfig {
  symbol: string;
  changePercentThreshold?: number;
  changePercentThresholds?: number[];
  enabled?: boolean;
}

export interface DisplaySettings {
  panelWidth?: number;
  fontSize?: number;
  layout?: TickerLayout;
  opacity?: number;
  clickThrough?: boolean;
  panelX?: number | null;
  panelY?: number | null;
}

export interface NotificationSettings {
  windowsToast?: boolean;
}

export interface AlertGlobalSettings {
  cooldownMinutes?: number;
}

export interface AppSettings {
  version?: number;
  symbols: SymbolConfig[];
  refreshIntervalMs: number;
  telegram?: TelegramConfig;
  priceAlerts?: PriceAlertConfig[];
  display?: DisplaySettings;
  notifications?: NotificationSettings;
  alerts?: AlertGlobalSettings;
}

export interface TickerQuote {
  symbol: string;
  price: number;
  changePercent: number;
  error?: string;
  provider?: ProviderName;
}

export interface TickerDataState {
  quotes: TickerQuote[];
  lastUpdated: Date | null;
  isLoading: boolean;
  error: string | null;
}
