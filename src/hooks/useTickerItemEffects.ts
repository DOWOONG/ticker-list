import { useEffect, useRef, useState } from 'react';
import { PRICE_FLASH_DURATION_MS, VOLATILE_THRESHOLD_PERCENT } from '@/constants/tickerEffects';

export function usePriceFlash(price: number): boolean {
  const prevPriceRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [flashing, setFlashing] = useState(false);

  useEffect(() => {
    const prev = prevPriceRef.current;
    prevPriceRef.current = price;

    if (prev === null || prev === price) return;

    if (timerRef.current) clearTimeout(timerRef.current);

    setFlashing(false);
    const frame = requestAnimationFrame(() => {
      setFlashing(true);
      timerRef.current = setTimeout(() => setFlashing(false), PRICE_FLASH_DURATION_MS);
    });

    return () => {
      cancelAnimationFrame(frame);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [price]);

  return flashing;
}

export type VolatileState = 'up' | 'down' | null;

export function useVolatileAlert(changePercent: number): VolatileState {
  const [state, setState] = useState<VolatileState>(() => {
    if (changePercent >= VOLATILE_THRESHOLD_PERCENT) return 'up';
    if (changePercent <= -VOLATILE_THRESHOLD_PERCENT) return 'down';
    return null;
  });

  useEffect(() => {
    if (changePercent >= VOLATILE_THRESHOLD_PERCENT) {
      setState('up');
      return;
    }
    if (changePercent <= -VOLATILE_THRESHOLD_PERCENT) {
      setState('down');
      return;
    }
    setState(null);
  }, [changePercent]);

  return state;
}
