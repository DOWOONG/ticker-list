import type { SymbolConfig, TickerQuote } from '@/types/ticker';

export interface TickerProvider {
  readonly name: string;
  fetchQuotes(symbols: SymbolConfig[]): Promise<TickerQuote[]>;
}
