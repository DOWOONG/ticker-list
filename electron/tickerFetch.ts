export type ProviderName = 'dummy' | 'binance' | 'bithumb' | 'coingecko' | 'yahoo';

export type SymbolType = 'crypto' | 'index' | 'forex' | 'stock';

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
  /** 단일 기준 (구버전 호환) */
  changePercentThreshold?: number;
  /** 단계별 기준 (예: [4, 7, 10]) */
  changePercentThresholds?: number[];
  enabled?: boolean;
}

export type TickerLayout = 'vertical' | 'marquee';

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

interface TickerProvider {
  readonly name: string;
  fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]>;
}

const FETCH_HEADERS = {
  'User-Agent': 'Ticker/1.0',
  Accept: 'application/json',
};

class BinanceProvider implements TickerProvider {
  readonly name = 'binance';
  private readonly baseUrl = 'https://api.binance.com/api/v3';

  async fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]> {
    const results: TickerQuote[] = [];
    for (const config of symbols.filter((s) => s.type === 'crypto')) {
      const externalId = config.externalId ?? `${config.symbol}USDT`;
      const response = await fetch(
        `${this.baseUrl}/ticker/24hr?symbol=${encodeURIComponent(externalId)}`,
        { headers: FETCH_HEADERS },
      );
      if (!response.ok) {
        throw new Error(`Binance API error (${config.symbol}): ${response.status}`);
      }
      const data = (await response.json()) as {
        lastPrice: string;
        priceChangePercent: string;
      };
      results.push({
        symbol: config.symbol,
        price: parseFloat(data.lastPrice),
        changePercent: parseFloat(data.priceChangePercent),
        provider: 'binance',
      });
    }
    return results;
  }
}

class BithumbProvider implements TickerProvider {
  readonly name = 'bithumb';
  private readonly baseUrl = 'https://api.bithumb.com/public';

  async fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]> {
    return Promise.all(
      symbols.map(async (config) => {
        const externalId = config.externalId ?? `${config.symbol}_KRW`;
        const response = await fetch(`${this.baseUrl}/ticker/${externalId}`, {
          headers: FETCH_HEADERS,
        });
        if (!response.ok) {
          throw new Error(`Bithumb API error (${config.symbol}): ${response.status}`);
        }
        const json = (await response.json()) as {
          status: string;
          data: { closing_price: string; fluctate_rate_24H: string };
        };
        if (json.status !== '0000') {
          throw new Error(`Bithumb API error (${config.symbol}): status ${json.status}`);
        }
        return {
          symbol: config.symbol,
          price: parseFloat(json.data.closing_price),
          changePercent: parseFloat(json.data.fluctate_rate_24H),
          provider: 'bithumb',
        };
      }),
    );
  }
}

class YahooFinanceProvider implements TickerProvider {
  readonly name = 'yahoo';
  private readonly baseUrl = 'https://query1.finance.yahoo.com/v8/finance/chart';

  async fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]> {
    const symbolMap: Record<string, string> = {
      NASDAQ: 'NQ=F',
      GOLD: 'GC=F',
      KOSDAQ: '^KQ11',
      'USD/KRW': 'KRW=X',
      SpaceX: 'SPCX',
    };

    const results: TickerQuote[] = [];
    for (const config of symbols) {
      const externalId = config.externalId ?? symbolMap[config.symbol] ?? config.symbol;
      const response = await fetch(
        `${this.baseUrl}/${encodeURIComponent(externalId)}?interval=1d&range=2d`,
        { headers: FETCH_HEADERS },
      );
      if (!response.ok) {
        throw new Error(`Yahoo Finance API error (${config.symbol}): ${response.status}`);
      }
      const data = (await response.json()) as {
        chart: {
          result: Array<{
            meta: { regularMarketPrice: number; chartPreviousClose: number };
          }>;
        };
      };
      const result = data.chart.result[0];
      if (!result) {
        throw new Error(`Yahoo Finance: no data for ${config.symbol}`);
      }
      const { regularMarketPrice, chartPreviousClose } = result.meta;
      const changePercent =
        chartPreviousClose !== 0
          ? ((regularMarketPrice - chartPreviousClose) / chartPreviousClose) * 100
          : 0;
      results.push({
        symbol: config.symbol,
        price: regularMarketPrice,
        changePercent: Math.round(changePercent * 100) / 100,
        provider: 'yahoo',
      });
    }
    return results;
  }
}

class DummyProvider implements TickerProvider {
  readonly name = 'dummy';

  async fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]> {
    return symbols.map((config) => ({
      symbol: config.symbol,
      price: 100,
      changePercent: 0,
    }));
  }
}

const providers: Record<ProviderName, TickerProvider> = {
  dummy: new DummyProvider(),
  binance: new BinanceProvider(),
  bithumb: new BithumbProvider(),
  coingecko: new DummyProvider(),
  yahoo: new YahooFinanceProvider(),
};

export function isAppSettings(value: unknown): value is AppSettings {
  if (typeof value !== 'object' || value === null) return false;
  const obj = value as Record<string, unknown>;
  if (!Array.isArray(obj['symbols'])) return false;
  if (typeof obj['refreshIntervalMs'] !== 'number') return false;
  return true;
}

export async function fetchAllQuotes(settings: AppSettings): Promise<TickerQuote[]> {
  const grouped = new Map<ProviderName, SymbolConfig[]>();
  for (const config of settings.symbols) {
    const list = grouped.get(config.provider) ?? [];
    list.push(config);
    grouped.set(config.provider, list);
  }

  const entries = Array.from(grouped.entries());
  const results = await Promise.allSettled(
    entries.map(async ([provider, symbols]) => ({
      provider,
      symbols,
      quotes: await providers[provider].fetchQuotes(symbols),
    })),
  );

  const quoteMap = new Map<string, TickerQuote>();
  const errors: string[] = [];

  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (!result) continue;

    if (result.status === 'fulfilled') {
      const { provider, symbols, quotes } = result.value;
      const returned = new Set(quotes.map((q) => q.symbol));
      for (const quote of quotes) {
        quoteMap.set(quote.symbol, { ...quote, provider });
      }
      for (const config of symbols) {
        if (!returned.has(config.symbol)) {
          quoteMap.set(config.symbol, {
            symbol: config.symbol,
            price: 0,
            changePercent: 0,
            error: '시세 없음',
            provider,
          });
        }
      }
      continue;
    }

    const message =
      result.reason instanceof Error ? result.reason.message : String(result.reason);
    errors.push(message);
    const providerEntry = entries[i];
    if (!providerEntry) continue;
    const [, symbols] = providerEntry;
    for (const config of symbols) {
      quoteMap.set(config.symbol, {
        symbol: config.symbol,
        price: 0,
        changePercent: 0,
        error: message,
        provider: config.provider,
      });
    }
  }

  const quotes = settings.symbols.map(
    (config) =>
      quoteMap.get(config.symbol) ?? {
        symbol: config.symbol,
        price: 0,
        changePercent: 0,
        error: '데이터 없음',
        provider: config.provider,
      },
  );

  const hasSuccess = quotes.some((quote) => !quote.error);
  if (!hasSuccess) {
    throw new Error(errors.join(' | ') || '시세 조회 실패');
  }

  return quotes;
}
