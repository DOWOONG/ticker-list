import type { AppSettings, PriceAlertConfig, ProviderName, TickerQuote } from './tickerFetch';
import { sendTelegramMessage } from './telegramService';
import { showWindowsToast } from './notifications';

function formatAlertPrice(symbol: string, price: number): string {
  if (symbol === 'ROA') {
    return `${price.toLocaleString('ko-KR', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} KRW`;
  }
  return price.toLocaleString('ko-KR');
}

function getThresholds(config: PriceAlertConfig): number[] {
  if (config.changePercentThresholds?.length) {
    return [...config.changePercentThresholds].sort((a, b) => a - b);
  }
  if (config.changePercentThreshold != null) {
    return [config.changePercentThreshold];
  }
  return [];
}

function getProviderLabel(provider?: ProviderName): string {
  switch (provider) {
    case 'binance':
      return 'Binance 24H';
    case 'bithumb':
      return 'Bithumb 24H';
    case 'yahoo':
      return 'Yahoo Finance';
    default:
      return '시세';
  }
}

function buildAlertMessage(quote: TickerQuote, threshold: number, provider?: ProviderName): string {
  const direction = quote.changePercent >= 0 ? '급등' : '급락';
  const sign = quote.changePercent >= 0 ? '+' : '';
  return [
    `🚨 ${quote.symbol} ${direction} 알림 (±${threshold}%+)`,
    '',
    `가격: ${formatAlertPrice(quote.symbol, quote.price)}`,
    `등락률: ${sign}${quote.changePercent.toFixed(2)}%`,
    '',
    getProviderLabel(provider ?? quote.provider),
  ].join('\n');
}

function alertKey(symbol: string, threshold: number): string {
  return `${symbol}:${threshold}`;
}

export class PriceAlertMonitor {
  private readonly activeThresholds = new Set<string>();
  private readonly lastSentAt = new Map<string, number>();
  private getSettings: () => Promise<AppSettings>;

  constructor(getSettings: () => Promise<AppSettings>) {
    this.getSettings = getSettings;
  }

  onQuoteUpdate(quote: TickerQuote): void {
    if (quote.error) return;
    void this.handleQuoteUpdate(quote);
  }

  private getCooldownMs(settings: AppSettings): number {
    const minutes = settings.alerts?.cooldownMinutes ?? 30;
    return Math.max(minutes, 1) * 60_000;
  }

  private findProvider(settings: AppSettings, symbol: string): ProviderName | undefined {
    return settings.symbols.find((item) => item.symbol === symbol)?.provider;
  }

  private async handleQuoteUpdate(quote: TickerQuote): Promise<void> {
    const settings = await this.getSettings();
    const alertConfig = this.findAlertConfig(settings, quote.symbol);
    if (!alertConfig) return;

    const thresholds = getThresholds(alertConfig);
    if (thresholds.length === 0) return;

    const absChange = Math.abs(quote.changePercent);
    const cooldownMs = this.getCooldownMs(settings);
    const provider = quote.provider ?? this.findProvider(settings, quote.symbol);

    for (const threshold of thresholds) {
      const key = alertKey(quote.symbol, threshold);
      const isCrossed = absChange >= threshold;
      const wasActive = this.activeThresholds.has(key);

      if (isCrossed && !wasActive) {
        const lastSent = this.lastSentAt.get(key) ?? 0;
        if (Date.now() - lastSent < cooldownMs) {
          this.activeThresholds.add(key);
          continue;
        }

        this.activeThresholds.add(key);
        this.lastSentAt.set(key, Date.now());
        await this.sendAlert(settings, quote, threshold, provider);
        continue;
      }

      if (!isCrossed && wasActive) {
        this.activeThresholds.delete(key);
      }
    }
  }

  private findAlertConfig(
    settings: AppSettings,
    symbol: string,
  ): PriceAlertConfig | undefined {
    return settings.priceAlerts?.find(
      (alert) => alert.symbol === symbol && alert.enabled !== false,
    );
  }

  private async sendAlert(
    settings: AppSettings,
    quote: TickerQuote,
    threshold: number,
    provider?: ProviderName,
  ): Promise<void> {
    const telegram = settings.telegram;
    const message = buildAlertMessage(quote, threshold, provider);

    if (settings.notifications?.windowsToast !== false) {
      showWindowsToast(`${quote.symbol} ${threshold}%+`, message.replace(/\n/g, ' · '));
    }

    if (!telegram?.enabled || !telegram.botToken || !telegram.chatId) return;

    try {
      await sendTelegramMessage(telegram.botToken, telegram.chatId, message);
    } catch (error) {
      console.error('[PriceAlertMonitor] telegram send failed:', error);
    }
  }

  async sendTestMessage(): Promise<void> {
    const settings = await this.getSettings();
    const telegram = settings.telegram;
    if (!telegram?.botToken || !telegram.chatId) {
      throw new Error('settings.json에 telegram.botToken과 chatId를 입력하세요');
    }
    await sendTelegramMessage(
      telegram.botToken,
      telegram.chatId,
      '✅ Ticker List 알림 테스트 — 연결 정상',
    );
  }

  async sendTestAlertForSymbol(symbol: string): Promise<void> {
    const settings = await this.getSettings();
    const telegram = settings.telegram;
    if (!telegram?.botToken || !telegram.chatId) {
      throw new Error('봇 토큰과 채팅 ID를 먼저 입력하세요');
    }

    const config = settings.symbols.find((item) => item.symbol === symbol);
    const message = [
      `🧪 ${symbol} 알림 테스트`,
      '',
      '가격 알림 설정이 정상 연결되었습니다.',
      '',
      getProviderLabel(config?.provider),
    ].join('\n');

    if (settings.notifications?.windowsToast !== false) {
      showWindowsToast(`${symbol} 알림 테스트`, '텔레그램 테스트 메시지를 보냈습니다.');
    }

    await sendTelegramMessage(telegram.botToken, telegram.chatId, message);
  }
}
