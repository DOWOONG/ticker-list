import type { PriceAlertConfig, ProviderName, SymbolConfig, SymbolType } from '@/types/ticker';

export interface SymbolRow {
  id: string;
  symbol: string;
  provider: ProviderName;
  externalId: string;
  type: SymbolType;
  alertEnabled: boolean;
  threshold1: string;
  threshold2: string;
  threshold3: string;
}

const PROVIDER_OPTIONS: { value: ProviderName; label: string }[] = [
  { value: 'binance', label: 'Binance' },
  { value: 'bithumb', label: 'Bithumb' },
  { value: 'yahoo', label: 'Yahoo' },
];

const TYPE_OPTIONS: { value: SymbolType; label: string }[] = [
  { value: 'crypto', label: '암호화폐' },
  { value: 'index', label: '지수' },
  { value: 'forex', label: '환율/원자재' },
  { value: 'stock', label: '주식' },
];

const EXTERNAL_ID_PLACEHOLDER: Record<ProviderName, string> = {
  binance: 'BTCUSDT',
  bithumb: 'ROA_KRW',
  yahoo: 'GC=F',
  dummy: '',
  coingecko: '',
};

const DEFAULT_THRESHOLDS = ['4', '7', '10'] as const;

export function getProviderOptions() {
  return PROVIDER_OPTIONS;
}

export function getTypeOptions() {
  return TYPE_OPTIONS;
}

export function getExternalIdPlaceholder(provider: ProviderName): string {
  return EXTERNAL_ID_PLACEHOLDER[provider] ?? '';
}

export function defaultTypeForProvider(provider: ProviderName): SymbolType {
  if (provider === 'yahoo') return 'stock';
  if (provider === 'bithumb') return 'crypto';
  return 'crypto';
}

export function createEmptySymbolRow(): SymbolRow {
  return {
    id: crypto.randomUUID(),
    symbol: '',
    provider: 'binance',
    externalId: '',
    type: 'crypto',
    alertEnabled: false,
    threshold1: DEFAULT_THRESHOLDS[0],
    threshold2: DEFAULT_THRESHOLDS[1],
    threshold3: DEFAULT_THRESHOLDS[2],
  };
}

function alertToThresholds(alert?: PriceAlertConfig): [string, string, string] {
  const thresholds = alert?.changePercentThresholds ?? [4, 7, 10];
  return [
    String(thresholds[0] ?? 4),
    String(thresholds[1] ?? 7),
    String(thresholds[2] ?? 10),
  ];
}

export function symbolsToRows(
  symbols: SymbolConfig[],
  priceAlerts?: PriceAlertConfig[],
): SymbolRow[] {
  return symbols.map((item) => {
    const alert = priceAlerts?.find((a) => a.symbol === item.symbol);
    const [threshold1, threshold2, threshold3] = alertToThresholds(alert);

    return {
      id: crypto.randomUUID(),
      symbol: item.symbol,
      provider: item.provider,
      externalId: item.externalId ?? '',
      type: item.type,
      alertEnabled: alert?.enabled === true,
      threshold1,
      threshold2,
      threshold3,
    };
  });
}

export function rowsToSymbols(rows: SymbolRow[]): SymbolConfig[] {
  return rows.map((row) => ({
    symbol: row.symbol.trim(),
    provider: row.provider,
    externalId: row.externalId.trim() || undefined,
    type: row.type,
  }));
}

export function rowsToPriceAlerts(rows: SymbolRow[]): PriceAlertConfig[] {
  return rows
    .filter((row) => row.alertEnabled && row.symbol.trim())
    .map((row) => ({
      symbol: row.symbol.trim(),
      enabled: true,
      changePercentThresholds: [Number(row.threshold1), Number(row.threshold2), Number(row.threshold3)]
        .filter((v) => Number.isFinite(v))
        .sort((a, b) => a - b),
    }));
}

export function validateRowThresholds(row: SymbolRow): string | null {
  if (!row.alertEnabled) return null;

  const name = row.symbol.trim() || '종목';
  const values = [row.threshold1, row.threshold2, row.threshold3].map(Number);
  if (values.some((v) => !Number.isFinite(v) || v <= 0)) {
    return `${name}: 알림 기준은 0보다 큰 숫자여야 합니다.`;
  }
  return null;
}

export function validateSymbolRows(rows: SymbolRow[]): string | null {
  if (rows.length === 0) {
    return '티커 종목을 1개 이상 추가하세요.';
  }

  const names = new Set<string>();
  for (const row of rows) {
    const name = row.symbol.trim();
    if (!name) {
      return '표시 이름을 입력하세요.';
    }
    if (names.has(name)) {
      return `중복된 종목 이름: ${name}`;
    }
    names.add(name);

    if (!row.externalId.trim()) {
      return `${name}: API 코드를 입력하세요.`;
    }

    const thresholdError = validateRowThresholds(row);
    if (thresholdError) return thresholdError;
  }

  return null;
}
