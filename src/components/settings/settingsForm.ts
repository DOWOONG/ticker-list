import type { AppSettings, TickerLayout } from '@/types/ticker';
import { rowsToPriceAlerts, rowsToSymbols, symbolsToRows, type SymbolRow } from './symbolForm';

export interface FormState {
  telegramEnabled: boolean;
  botToken: string;
  chatId: string;
  windowsToast: boolean;
  cooldownMinutes: string;
}

export interface DisplayFormState {
  panelWidth: string;
  fontSize: string;
  layout: TickerLayout;
  opacity: string;
  clickThrough: boolean;
}

export interface SettingsFormState {
  general: FormState;
  display: DisplayFormState;
  symbols: SymbolRow[];
}

export function settingsToForm(settings: AppSettings): SettingsFormState {
  return {
    general: {
      telegramEnabled: settings.telegram?.enabled ?? true,
      botToken: settings.telegram?.botToken ?? '',
      chatId: settings.telegram?.chatId ?? '',
      windowsToast: settings.notifications?.windowsToast !== false,
      cooldownMinutes: String(settings.alerts?.cooldownMinutes ?? 30),
    },
    display: {
      panelWidth: String(settings.display?.panelWidth ?? 200),
      fontSize: String(settings.display?.fontSize ?? 12),
      layout: settings.display?.layout ?? 'vertical',
      opacity: String(settings.display?.opacity ?? 0.5),
      clickThrough: settings.display?.clickThrough === true,
    },
    symbols: symbolsToRows(settings.symbols, settings.priceAlerts),
  };
}

export function formToSettings(base: AppSettings, form: SettingsFormState): AppSettings {
  const { general, display } = form;

  return {
    ...base,
    symbols: rowsToSymbols(form.symbols),
    telegram: {
      enabled: general.telegramEnabled,
      botToken: general.botToken.trim(),
      chatId: general.chatId.trim(),
    },
    priceAlerts: rowsToPriceAlerts(form.symbols),
    notifications: {
      windowsToast: general.windowsToast,
    },
    alerts: {
      cooldownMinutes: Number(general.cooldownMinutes) || 30,
    },
    display: {
      ...base.display,
      panelWidth: Number(display.panelWidth) || 200,
      fontSize: Number(display.fontSize) || 12,
      layout: display.layout,
      opacity: Number(display.opacity) || 0.5,
      clickThrough: display.clickThrough,
    },
  };
}

export function parseGeneralForm(form: FormState): string | null {
  const cooldown = Number(form.cooldownMinutes);
  if (!Number.isFinite(cooldown) || cooldown <= 0) {
    return '알림 쿨다운은 0보다 큰 숫자여야 합니다.';
  }
  return null;
}

export function parseDisplayForm(form: DisplayFormState): string | null {
  const width = Number(form.panelWidth);
  const fontSize = Number(form.fontSize);
  const opacity = Number(form.opacity);
  if (!Number.isFinite(width) || width < 160 || width > 480) {
    return '티커 너비는 160~480 사이여야 합니다.';
  }
  if (!Number.isFinite(fontSize) || fontSize < 10 || fontSize > 20) {
    return '글자 크기는 10~20 사이여야 합니다.';
  }
  if (!Number.isFinite(opacity) || opacity < 0.2 || opacity > 1) {
    return '불투명도는 0.2~1 사이여야 합니다.';
  }
  return null;
}
