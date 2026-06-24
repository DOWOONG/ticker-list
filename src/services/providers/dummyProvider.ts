import type { SymbolConfig, TickerQuote } from '@/types/ticker';
import type { TickerProvider } from './types';

const DUMMY_DATA: Record<string, { price: number; changePercent: number }> = {};

function jitter(value: number, range: number): number {
  const delta = (Math.random() - 0.5) * 2 * range;
  return value + delta;
}

export class DummyProvider implements TickerProvider {
  readonly name = 'dummy';

  async fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]> {
    await new Promise((resolve) => setTimeout(resolve, 150));

    return symbols.map((config) => {
      const base = DUMMY_DATA[config.symbol] ?? { price: 100, changePercent: 0 };
      return {
        symbol: config.symbol,
        price: Math.round(jitter(base.price, base.price * 0.002) * 100) / 100,
        changePercent: Math.round(jitter(base.changePercent, 0.15) * 100) / 100,
      };
    });
  }
}
