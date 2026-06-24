import type { BrowserWindow } from 'electron';
import {
  fetchAllQuotes,
  type AppSettings,
  type ProviderName,
  type SymbolConfig,
  type TickerQuote,
} from './tickerFetch';
import type { PriceAlertMonitor } from './priceAlertMonitor';

const MIN_POLL_INTERVAL_MS = 30_000;
const EMIT_DEBOUNCE_MS = 80;
const WS_RECONNECT_BASE_MS = 2_000;
const WS_RECONNECT_MAX_MS = 30_000;

type WebSocketLike = InstanceType<typeof WebSocket>;

function getExternalId(config: SymbolConfig): string {
  if (config.externalId) return config.externalId;
  if (config.provider === 'bithumb') return `${config.symbol}_KRW`;
  if (config.provider === 'binance') return `${config.symbol}USDT`;
  return config.symbol;
}

export class TickerStreamManager {
  private readonly quotes = new Map<string, TickerQuote>();
  private readonly externalToSymbol = new Map<string, string>();
  private settings: AppSettings;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private emitTimer: ReturnType<typeof setTimeout> | null = null;
  private binanceWs: WebSocketLike | null = null;
  private bithumbWs: WebSocketLike | null = null;
  private binanceReconnectAttempts = 0;
  private bithumbReconnectAttempts = 0;
  private stopped = false;

  constructor(
    private readonly getWindow: () => BrowserWindow | null,
    settings: AppSettings,
    private readonly priceAlertMonitor: PriceAlertMonitor | null = null,
  ) {
    this.settings = settings;
    this.rebuildSymbolMaps();
  }

  async start(): Promise<TickerQuote[]> {
    this.stopped = false;
    const initial = await fetchAllQuotes(this.settings);
    for (const quote of initial) {
      this.quotes.set(quote.symbol, quote);
    }
    this.emitNow();

    this.connectBinance();
    this.connectBithumb();
    this.startYahooPolling();

    return this.getOrderedQuotes();
  }

  async refresh(): Promise<TickerQuote[]> {
    const quotes = await fetchAllQuotes(this.settings);
    for (const quote of quotes) {
      this.quotes.set(quote.symbol, quote);
    }
    this.emitNow();
    return this.getOrderedQuotes();
  }

  stop(): void {
    this.stopped = true;
    this.closeBinance();
    this.closeBithumb();
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.emitTimer) {
      clearTimeout(this.emitTimer);
      this.emitTimer = null;
    }
  }

  private rebuildSymbolMaps(): void {
    this.externalToSymbol.clear();
    for (const config of this.settings.symbols) {
      this.externalToSymbol.set(getExternalId(config).toUpperCase(), config.symbol);
    }
  }

  private getSymbolsByProvider(provider: ProviderName): SymbolConfig[] {
    return this.settings.symbols.filter((s) => s.provider === provider);
  }

  private getPollIntervalMs(): number {
    return Math.max(this.settings.refreshIntervalMs, MIN_POLL_INTERVAL_MS);
  }

  private getOrderedQuotes(): TickerQuote[] {
    return this.settings.symbols
      .map((s) => this.quotes.get(s.symbol))
      .filter((q): q is TickerQuote => q !== undefined);
  }

  private updateQuote(symbol: string, price: number, changePercent: number, provider?: ProviderName): void {
    const existing = this.quotes.get(symbol);
    const quote: TickerQuote = {
      symbol,
      price,
      changePercent: Math.round(changePercent * 1000) / 1000,
      provider: provider ?? existing?.provider,
    };
    this.quotes.set(symbol, quote);
    this.priceAlertMonitor?.onQuoteUpdate(quote);
    this.scheduleEmit();
  }

  private scheduleEmit(): void {
    if (this.emitTimer) return;
    this.emitTimer = setTimeout(() => {
      this.emitTimer = null;
      this.emitNow();
    }, EMIT_DEBOUNCE_MS);
  }

  private emitNow(): void {
    const window = this.getWindow();
    if (!window || window.isDestroyed()) return;
    window.webContents.send('ticker:quotes', this.getOrderedQuotes());
  }

  private connectBinance(): void {
    const symbols = this.getSymbolsByProvider('binance');
    if (symbols.length === 0) return;

    const streams = symbols
      .map((s) => `${getExternalId(s).toLowerCase()}@ticker`)
      .join('/');
    const url = `wss://stream.binance.com:9443/stream?streams=${streams}`;

    this.closeBinance();
    const ws = new WebSocket(url);
    this.binanceWs = ws;

    ws.onopen = () => {
      this.binanceReconnectAttempts = 0;
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as {
          data?: { s?: string; c?: string; P?: string };
        };
        const data = message.data;
        if (!data?.s || !data.c || !data.P) return;

        const symbol = this.externalToSymbol.get(data.s.toUpperCase());
        if (!symbol) return;

        this.updateQuote(symbol, parseFloat(data.c), parseFloat(data.P), 'binance');
      } catch {
        // malformed frame
      }
    };

    ws.onclose = () => {
      this.binanceWs = null;
      if (!this.stopped) this.reconnectBinance();
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  private reconnectBinance(): void {
    const delay = Math.min(
      WS_RECONNECT_BASE_MS * 2 ** this.binanceReconnectAttempts,
      WS_RECONNECT_MAX_MS,
    );
    this.binanceReconnectAttempts += 1;
    setTimeout(() => {
      if (!this.stopped) this.connectBinance();
    }, delay);
  }

  private closeBinance(): void {
    if (this.binanceWs) {
      this.binanceWs.onclose = null;
      this.binanceWs.close();
      this.binanceWs = null;
    }
  }

  private connectBithumb(): void {
    const symbols = this.getSymbolsByProvider('bithumb');
    if (symbols.length === 0) return;

    this.closeBithumb();
    const ws = new WebSocket('wss://pubwss.bithumb.com/pub/ws');
    this.bithumbWs = ws;

    ws.onopen = () => {
      this.bithumbReconnectAttempts = 0;
      const externalIds = symbols.map((s) => getExternalId(s));
      ws.send(
        JSON.stringify({
          type: 'ticker',
          symbols: externalIds,
          tickTypes: ['24H'],
        }),
      );
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(String(event.data)) as {
          type?: string;
          content?: { symbol?: string; closePrice?: string; chgRate?: string };
        };
        if (message.type !== 'ticker' || !message.content) return;

        const { symbol: externalId, closePrice, chgRate } = message.content;
        if (!externalId || !closePrice || !chgRate) return;

        const symbol = this.externalToSymbol.get(externalId.toUpperCase());
        if (!symbol) return;

        this.updateQuote(symbol, parseFloat(closePrice), parseFloat(chgRate), 'bithumb');
      } catch {
        // malformed frame
      }
    };

    ws.onclose = () => {
      this.bithumbWs = null;
      if (!this.stopped) this.reconnectBithumb();
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  private reconnectBithumb(): void {
    const delay = Math.min(
      WS_RECONNECT_BASE_MS * 2 ** this.bithumbReconnectAttempts,
      WS_RECONNECT_MAX_MS,
    );
    this.bithumbReconnectAttempts += 1;
    setTimeout(() => {
      if (!this.stopped) this.connectBithumb();
    }, delay);
  }

  private closeBithumb(): void {
    if (this.bithumbWs) {
      this.bithumbWs.onclose = null;
      this.bithumbWs.close();
      this.bithumbWs = null;
    }
  }

  private startYahooPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);

    const yahooSymbols = this.getSymbolsByProvider('yahoo');
    if (yahooSymbols.length === 0) return;

    const poll = () => {
      void (async () => {
        try {
          const yahooOnly: AppSettings = {
            ...this.settings,
            symbols: yahooSymbols,
          };
          const quotes = await fetchAllQuotes(yahooOnly);
          for (const quote of quotes) {
            this.quotes.set(quote.symbol, quote);
          }
          this.emitNow();
        } catch {
          // keep last known yahoo quotes
        }
      })();
    };

    this.pollTimer = setInterval(poll, this.getPollIntervalMs());
  }
}
