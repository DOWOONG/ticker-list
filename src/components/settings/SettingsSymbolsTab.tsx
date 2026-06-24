import type { ProviderName, SymbolType } from '@/types/ticker';
import {
  createEmptySymbolRow,
  defaultTypeForProvider,
  getExternalIdPlaceholder,
  getProviderOptions,
  getTypeOptions,
  type SymbolRow,
} from './symbolForm';

interface SettingsSymbolsTabProps {
  symbols: SymbolRow[];
  onChange: (symbols: SymbolRow[]) => void;
  onTestAlert: (symbol: string) => void;
  testingSymbol: string | null;
}

export function SettingsSymbolsTab({
  symbols,
  onChange,
  onTestAlert,
  testingSymbol,
}: SettingsSymbolsTabProps) {
  const updateRow = (id: string, patch: Partial<SymbolRow>) => {
    onChange(
      symbols.map((row) => {
        if (row.id !== id) return row;
        const next = { ...row, ...patch };
        if (patch.provider && patch.provider !== row.provider) {
          next.type = defaultTypeForProvider(patch.provider);
        }
        return next;
      }),
    );
  };

  const removeRow = (id: string) => {
    onChange(symbols.filter((row) => row.id !== id));
  };

  const moveRow = (id: string, direction: -1 | 1) => {
    const index = symbols.findIndex((row) => row.id === id);
    if (index < 0) return;
    const target = index + direction;
    if (target < 0 || target >= symbols.length) return;

    const next = [...symbols];
    const [item] = next.splice(index, 1);
    if (!item) return;
    next.splice(target, 0, item);
    onChange(next);
  };

  return (
    <section className="settings__section settings__section--symbols">
      <div className="settings__section-header">
        <h2 className="settings__section-title">티커 종목</h2>
        <button
          type="button"
          className="settings__btn settings__btn--ghost settings__btn--small"
          onClick={() => onChange([...symbols, createEmptySymbolRow()])}
        >
          + 추가
        </button>
      </div>

      <p className="settings__hint settings__hint--top">
        표시 이름, 데이터 출처, API 코드를 입력하세요. 각 종목 아래에서 가격 알림도 설정할 수 있습니다.
      </p>

      <div className="symbol-list">
        {symbols.map((row, index) => (
          <div key={row.id} className="symbol-row">
            <div className="symbol-row__header">
              <span className="symbol-row__index">{index + 1}</span>
              <div className="symbol-row__tools">
                <button
                  type="button"
                  className="symbol-row__tool"
                  onClick={() => moveRow(row.id, -1)}
                  disabled={index === 0}
                  title="위로"
                >
                  ▲
                </button>
                <button
                  type="button"
                  className="symbol-row__tool"
                  onClick={() => moveRow(row.id, 1)}
                  disabled={index === symbols.length - 1}
                  title="아래로"
                >
                  ▼
                </button>
                <button
                  type="button"
                  className="symbol-row__tool symbol-row__tool--danger"
                  onClick={() => removeRow(row.id)}
                  disabled={symbols.length <= 1}
                  title="삭제"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="settings__field">
              <label className="settings__label">표시 이름</label>
              <input
                className="settings__input"
                type="text"
                placeholder="BTC"
                value={row.symbol}
                onChange={(e) => updateRow(row.id, { symbol: e.target.value })}
              />
            </div>

            <div className="settings__row">
              <div className="settings__field">
                <label className="settings__label">출처</label>
                <select
                  className="settings__input settings__select"
                  value={row.provider}
                  onChange={(e) =>
                    updateRow(row.id, { provider: e.target.value as ProviderName })
                  }
                >
                  {getProviderOptions().map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="settings__field">
                <label className="settings__label">종류</label>
                <select
                  className="settings__input settings__select"
                  value={row.type}
                  onChange={(e) => updateRow(row.id, { type: e.target.value as SymbolType })}
                >
                  {getTypeOptions().map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="settings__field">
              <label className="settings__label">API 코드</label>
              <input
                className="settings__input"
                type="text"
                placeholder={getExternalIdPlaceholder(row.provider)}
                value={row.externalId}
                onChange={(e) => updateRow(row.id, { externalId: e.target.value })}
              />
            </div>

            <div className="symbol-row__alerts">
              <label className="settings__checkbox symbol-row__alert-toggle">
                <input
                  type="checkbox"
                  checked={row.alertEnabled}
                  onChange={(e) => updateRow(row.id, { alertEnabled: e.target.checked })}
                />
                가격 알림
              </label>

              {row.alertEnabled && (
                <>
                  <div className="settings__row">
                    <div className="settings__field">
                      <label className="settings__label">1단계 (%)</label>
                      <input
                        className="settings__input"
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={row.threshold1}
                        onChange={(e) => updateRow(row.id, { threshold1: e.target.value })}
                      />
                    </div>
                    <div className="settings__field">
                      <label className="settings__label">2단계 (%)</label>
                      <input
                        className="settings__input"
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={row.threshold2}
                        onChange={(e) => updateRow(row.id, { threshold2: e.target.value })}
                      />
                    </div>
                    <div className="settings__field">
                      <label className="settings__label">3단계 (%)</label>
                      <input
                        className="settings__input"
                        type="number"
                        min="0.1"
                        step="0.1"
                        value={row.threshold3}
                        onChange={(e) => updateRow(row.id, { threshold3: e.target.value })}
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    className="settings__btn settings__btn--ghost settings__btn--small symbol-row__test"
                    disabled={!row.symbol.trim() || testingSymbol === row.symbol}
                    onClick={() => onTestAlert(row.symbol.trim())}
                  >
                    {testingSymbol === row.symbol ? '전송 중…' : '알림 테스트'}
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
