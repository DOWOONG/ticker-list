import type { AppSettings, TickerQuote } from '@/types/ticker';
import { isAppSettings } from '@/types/settings';

export async function fetchAllQuotes(settings: AppSettings): Promise<TickerQuote[]> {
  if (!window.electronAPI?.fetchQuotes) {
    throw new Error('Electron API를 사용할 수 없습니다');
  }

  const result = await window.electronAPI.fetchQuotes(settings);
  if (!Array.isArray(result)) {
    throw new Error('시세 데이터 형식 오류');
  }

  return result as TickerQuote[];
}

export async function fetchAllQuotesFromSettings(): Promise<TickerQuote[]> {
  if (!window.electronAPI?.getSettings) {
    throw new Error('Electron API를 사용할 수 없습니다');
  }

  const raw = await window.electronAPI.getSettings();
  if (!isAppSettings(raw)) {
    throw new Error('유효하지 않은 설정');
  }

  return fetchAllQuotes(raw);
}
