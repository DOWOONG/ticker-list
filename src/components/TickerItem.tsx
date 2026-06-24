import type { TickerQuote } from '@/types/ticker';
import { usePriceFlash, useVolatileAlert, type VolatileState } from '@/hooks/useTickerItemEffects';

interface TickerItemProps {
  quote: TickerQuote;
}

function formatPrice(symbol: string, price: number): string {
  if (symbol === 'ROA') {
    return price.toLocaleString('ko-KR', {
      minimumFractionDigits: 3,
      maximumFractionDigits: 3,
    });
  }
  if (symbol.includes('KRW')) {
    return price.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
  }
  if (price >= 1000) {
    return price.toLocaleString('en-US', { maximumFractionDigits: 0 });
  }
  return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function formatChange(changePercent: number, hasError: boolean): string {
  if (hasError) return 'ERR';
  const sign = changePercent >= 0 ? '+' : '';
  return `${sign}${changePercent.toFixed(2)}%`;
}

function buildItemClass(flashing: boolean, volatile: VolatileState, hasError: boolean): string {
  const classes = ['ticker-item'];
  if (hasError) classes.push('ticker-item--error');
  if (flashing) classes.push('ticker-item--flash');
  if (volatile === 'up') classes.push('ticker-item--volatile-up');
  if (volatile === 'down') classes.push('ticker-item--volatile-down');
  return classes.join(' ');
}

export function TickerItem({ quote }: TickerItemProps) {
  const hasError = Boolean(quote.error);
  const flashing = usePriceFlash(hasError ? 0 : quote.price);
  const volatile = useVolatileAlert(hasError ? 0 : quote.changePercent);
  const isPositive = quote.changePercent >= 0;
  const changeClass = hasError
    ? 'ticker-change--error'
    : isPositive
      ? 'ticker-change--up'
      : 'ticker-change--down';

  return (
    <div className={buildItemClass(flashing, volatile, hasError)} title={quote.error}>
      <div className="ticker-item__row">
        <span className="ticker-symbol">{quote.symbol}</span>
        <span className={`ticker-change ${changeClass}`}>
          {formatChange(quote.changePercent, hasError)}
        </span>
      </div>
      <div className="ticker-item__price">
        {hasError ? '연결 실패' : formatPrice(quote.symbol, quote.price)}
      </div>
    </div>
  );
}
