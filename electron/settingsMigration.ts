import type { AppSettings, TelegramConfig } from './tickerFetch';

export function migrateSettings(user: AppSettings, defaults: AppSettings): AppSettings {
  const userTelegram = (user.telegram ?? {}) as Partial<TelegramConfig>;
  const defaultTelegram = defaults.telegram ?? { enabled: true, botToken: '', chatId: '' };

  return {
    ...defaults,
    ...user,
    version: defaults.version,
    refreshIntervalMs: user.refreshIntervalMs ?? defaults.refreshIntervalMs,
    symbols: user.symbols?.length ? user.symbols : defaults.symbols,
    telegram: {
      ...defaultTelegram,
      ...userTelegram,
      enabled: userTelegram.enabled ?? defaultTelegram.enabled ?? true,
      botToken: userTelegram.botToken ?? '',
      chatId: userTelegram.chatId ?? '',
    },
    priceAlerts: user.priceAlerts?.length ? user.priceAlerts : defaults.priceAlerts,
    display: {
      ...defaults.display,
      ...user.display,
    },
    notifications: {
      ...defaults.notifications,
      ...user.notifications,
    },
    alerts: {
      ...defaults.alerts,
      ...user.alerts,
    },
  };
}
