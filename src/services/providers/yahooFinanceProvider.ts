import type { SymbolConfig, TickerQuote } from '@/types/ticker';
import type { TickerProvider } from './types';

/**
 * Yahoo Finance API 연동용 프로바이더 (스켈레톤).
 * 구현 시: chart API 또는 서드파티 yahoo-finance2 패키지 활용.
 */
export class YahooFinanceProvider implements TickerProvider {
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
      );
      if (!response.ok) {
        throw new Error(`Yahoo Finance API error: ${response.status}`);
      }

      const data = (await response.json()) as {
        chart: {
          result: Array<{
            meta: { regularMarketPrice: number; chartPreviousClose: number };
          }>;
        };
      };

      const result = data.chart.result[0];
      if (!result) continue;

      const { regularMarketPrice, chartPreviousClose } = result.meta;
      const changePercent =
        chartPreviousClose !== 0
          ? ((regularMarketPrice - chartPreviousClose) / chartPreviousClose) * 100
          : 0;

      results.push({
        symbol: config.symbol,
        price: regularMarketPrice,
        changePercent: Math.round(changePercent * 100) / 100,
      });
    }

    return results;
  }
}
