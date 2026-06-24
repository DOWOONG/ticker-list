import type { SymbolConfig, TickerQuote } from '@/types/ticker';
import type { TickerProvider } from './types';

/**
 * CoinGecko API 연동용 프로바이더 (스켈레톤).
 * 구현 시: GET /api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true
 */
export class CoinGeckoProvider implements TickerProvider {
  readonly name = 'coingecko';
  private readonly baseUrl = 'https://api.coingecko.com/api/v3';

  async fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]> {
    const idMap: Record<string, string> = {
      BTC: 'bitcoin',
      ETH: 'ethereum',
    };

    const ids = symbols
      .map((s) => s.externalId ?? idMap[s.symbol])
      .filter((id): id is string => !!id);

    if (ids.length === 0) return [];

    const params = new URLSearchParams({
      ids: ids.join(','),
      vs_currencies: 'usd',
      include_24hr_change: 'true',
    });

    const response = await fetch(`${this.baseUrl}/simple/price?${params}`);
    if (!response.ok) {
      throw new Error(`CoinGecko API error: ${response.status}`);
    }

    const data = (await response.json()) as Record<
      string,
      { usd: number; usd_24h_change: number }
    >;

    return symbols
      .map((config) => {
        const id = config.externalId ?? idMap[config.symbol];
        if (!id || !data[id]) return null;
        return {
          symbol: config.symbol,
          price: data[id].usd,
          changePercent: data[id].usd_24h_change,
        };
      })
      .filter((q): q is TickerQuote => q !== null);
  }
}
