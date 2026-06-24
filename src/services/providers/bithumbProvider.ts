import type { SymbolConfig, TickerQuote } from '@/types/ticker';
import type { TickerProvider } from './types';

interface BithumbTickerResponse {
  status: string;
  data: {
    closing_price: string;
    fluctate_rate_24H: string;
  };
}

/**
 * Bithumb Public API
 * GET /public/ticker/{payment_currency}_{order_currency}
 */
export class BithumbProvider implements TickerProvider {
  readonly name = 'bithumb';
  private readonly baseUrl = 'https://api.bithumb.com/public';

  async fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]> {
    const results = await Promise.all(
      symbols.map(async (config) => {
        const externalId = config.externalId ?? `${config.symbol}_KRW`;
        const response = await fetch(`${this.baseUrl}/ticker/${externalId}`);
        if (!response.ok) {
          throw new Error(`Bithumb API error (${config.symbol}): ${response.status}`);
        }

        const json = (await response.json()) as BithumbTickerResponse;
        if (json.status !== '0000') {
          throw new Error(`Bithumb API error (${config.symbol}): status ${json.status}`);
        }

        return {
          symbol: config.symbol,
          price: parseFloat(json.data.closing_price),
          changePercent: parseFloat(json.data.fluctate_rate_24H),
        };
      }),
    );

    return results;
  }
}
