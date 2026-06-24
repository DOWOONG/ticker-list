import { useCallback, useEffect, useState } from 'react';
import type { TickerDataState, TickerQuote } from '@/types/ticker';

const initialState: TickerDataState = {
  quotes: [],
  lastUpdated: null,
  isLoading: true,
  error: null,
};

function resolveError(quotes: TickerQuote[]): string | null {
  if (quotes.length === 0) return '시세 데이터 없음';
  const hasSuccess = quotes.some((quote) => !quote.error);
  if (hasSuccess) return null;
  return quotes.find((quote) => quote.error)?.error ?? '시세 조회 실패';
}

export function useTickerData(): TickerDataState & { refresh: () => void } {
  const [state, setState] = useState<TickerDataState>(initialState);

  const applyQuotes = useCallback((quotes: TickerQuote[]) => {
    setState({
      quotes,
      lastUpdated: new Date(),
      isLoading: false,
      error: resolveError(quotes),
    });
  }, []);

  const refresh = useCallback(() => {
    void (async () => {
      if (!window.electronAPI?.subscribeTicker) return;
      setState((prev) => ({ ...prev, isLoading: true, error: null }));
      try {
        const quotes = await window.electronAPI.subscribeTicker();
        applyQuotes(quotes);
      } catch (err) {
        const message = err instanceof Error ? err.message : '데이터 로드 실패';
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: message,
        }));
      }
    })();
  }, [applyQuotes]);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api?.subscribeTicker) {
      setState((prev) => ({
        ...prev,
        isLoading: false,
        error: 'Electron API를 사용할 수 없습니다',
      }));
      return;
    }

    void (async () => {
      try {
        const quotes = await api.subscribeTicker();
        applyQuotes(quotes);
      } catch (err) {
        const message = err instanceof Error ? err.message : '데이터 로드 실패';
        setState((prev) => ({
          ...prev,
          isLoading: false,
          error: message,
        }));
      }
    })();

    const unsubscribeQuotes = api.onQuotesUpdate(applyQuotes);
    const unsubscribeRefresh = api.onRefresh(refresh);

    return () => {
      unsubscribeQuotes();
      unsubscribeRefresh();
    };
  }, [applyQuotes, refresh]);

  return { ...state, refresh };
}
