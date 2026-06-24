import type { ProviderName } from '@/types/ticker';
import type { TickerProvider } from './providers/types';
import { DummyProvider } from './providers/dummyProvider';
import { BinanceProvider } from './providers/binanceProvider';
import { BithumbProvider } from './providers/bithumbProvider';
import { CoinGeckoProvider } from './providers/coinGeckoProvider';
import { YahooFinanceProvider } from './providers/yahooFinanceProvider';

const providerInstances: Record<ProviderName, TickerProvider> = {
  dummy: new DummyProvider(),
  binance: new BinanceProvider(),
  bithumb: new BithumbProvider(),
  coingecko: new CoinGeckoProvider(),
  yahoo: new YahooFinanceProvider(),
};

export function getProvider(name: ProviderName): TickerProvider {
  return providerInstances[name];
}

export { providerInstances };
