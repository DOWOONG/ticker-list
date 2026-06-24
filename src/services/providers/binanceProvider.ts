import type { SymbolConfig, TickerQuote } from '@/types/ticker';
import type { TickerProvider } from './types';

/**
 * Binance REST API 연동용 프로바이더 (스켈레톤).
 * 구현 시: GET /api/v3/ticker/24hr?symbol=BTCUSDT
 */
export class BinanceProvider implements TickerProvider {
  readonly name = 'binance';
  private readonly baseUrl = 'https://api.binance.com/api/v3';

  async fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]> {
    const cryptoSymbols = symbols.filter((s) => s.type === 'crypto');
    const results: TickerQuote[] = [];

    for (const config of cryptoSymbols) {
      const externalId = config.externalId ?? `${config.symbol}USDT`;
      const response = await fetch(
        `${this.baseUrl}/ticker/24hr?symbol=${encodeURIComponent(externalId)}`,
      );
      if (!response.ok) {
        throw new Error(`Binance API error: ${response.status}`);
      }
      const data = (await response.json()) as {
        lastPrice: string;
        priceChangePercent: string;
      };
      results.push({
        symbol: config.symbol,
        price: parseFloat(data.lastPrice),
        changePercent: parseFloat(data.priceChangePercent),
      });
    }

    return results;
  }
}
