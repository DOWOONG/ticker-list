import { useCallback, useEffect, useState } from 'react';
import type { AppSettings } from '@/types/ticker';
import { DEFAULT_SETTINGS, isAppSettings } from '@/types/settings';
import { SettingsGeneralTab } from '@/components/settings/SettingsGeneralTab';
import { SettingsSymbolsTab } from '@/components/settings/SettingsSymbolsTab';
import { SettingsDisplayTab } from '@/components/settings/SettingsDisplayTab';
import {
  formToSettings,
  parseDisplayForm,
  parseGeneralForm,
  settingsToForm,
  type DisplayFormState,
  type SettingsFormState,
} from '@/components/settings/settingsForm';
import { validateSymbolRows } from '@/components/settings/symbolForm';

type SettingsTab = 'general' | 'symbols' | 'display';

export function SettingsApp() {
  const [baseSettings, setBaseSettings] = useState<AppSettings | null>(null);
  const [form, setForm] = useState<SettingsFormState | null>(null);
  const [activeTab, setActiveTab] = useState<SettingsTab>('general');
  const [status, setStatus] = useState<{ type: 'ok' | 'error'; message: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testingSymbol, setTestingSymbol] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const applyLoadedSettings = useCallback((settings: AppSettings) => {
    setBaseSettings(settings);
    setForm(settingsToForm(settings));
  }, []);

  useEffect(() => {
    if (!window.electronAPI?.getSettings) {
      setLoadError('앱 API에 연결되지 않았습니다.');
      applyLoadedSettings(DEFAULT_SETTINGS);
      return;
    }

    void window.electronAPI
      .getSettings()
      .then((raw) => {
        if (!isAppSettings(raw)) {
          setLoadError('설정 형식이 올바르지 않습니다.');
          applyLoadedSettings(DEFAULT_SETTINGS);
          return;
        }
        applyLoadedSettings(raw);
      })
      .catch(() => {
        setLoadError('설정을 불러오지 못했습니다.');
        applyLoadedSettings(DEFAULT_SETTINGS);
      });
  }, [applyLoadedSettings]);

  const updateGeneral = useCallback(
    <K extends keyof SettingsFormState['general']>(
      key: K,
      value: SettingsFormState['general'][K],
    ) => {
      setForm((prev) =>
        prev ? { ...prev, general: { ...prev.general, [key]: value } } : prev,
      );
      setStatus(null);
    },
    [],
  );

  const updateDisplay = useCallback(
    <K extends keyof DisplayFormState>(key: K, value: DisplayFormState[K]) => {
      setForm((prev) => (prev ? { ...prev, display: { ...prev.display, [key]: value } } : prev));
      setStatus(null);
    },
    [],
  );

  const updateSymbols = useCallback((symbols: SettingsFormState['symbols']) => {
    setForm((prev) => (prev ? { ...prev, symbols } : prev));
    setStatus(null);
  }, []);

  const validateForm = useCallback((value: SettingsFormState): string | null => {
    const generalError = parseGeneralForm(value.general);
    if (generalError) return generalError;
    const displayError = parseDisplayForm(value.display);
    if (displayError) return displayError;
    return validateSymbolRows(value.symbols);
  }, []);

  const handleSave = useCallback(async () => {
    if (!baseSettings || !form || !window.electronAPI?.saveSettings) return;

    const validationError = validateForm(form);
    if (validationError) {
      setStatus({ type: 'error', message: validationError });
      return;
    }

    setSaving(true);
    setStatus(null);
    try {
      const next = formToSettings(baseSettings, form);
      await window.electronAPI.saveSettings(next);
      setBaseSettings(next);
      setForm(settingsToForm(next));
      setStatus({ type: 'ok', message: '저장되었습니다.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : '저장 실패';
      setStatus({ type: 'error', message });
    } finally {
      setSaving(false);
    }
  }, [baseSettings, form, validateForm]);

  const handleTest = useCallback(async () => {
    if (!form || !window.electronAPI?.sendTelegramTest) return;

    if (!form.general.botToken.trim() || !form.general.chatId.trim()) {
      setStatus({ type: 'error', message: '봇 토큰과 채팅 ID를 입력하세요.' });
      setActiveTab('general');
      return;
    }

    setTesting(true);
    setStatus(null);
    try {
      if (baseSettings && window.electronAPI.saveSettings) {
        const validationError = validateForm(form);
        if (validationError) {
          setStatus({ type: 'error', message: validationError });
          return;
        }
        const next = formToSettings(baseSettings, form);
        await window.electronAPI.saveSettings(next);
        setBaseSettings(next);
        setForm(settingsToForm(next));
      }
      await window.electronAPI.sendTelegramTest();
      setStatus({ type: 'ok', message: '텔레그램 테스트 메시지를 보냈습니다.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : '전송 실패';
      setStatus({ type: 'error', message });
    } finally {
      setTesting(false);
    }
  }, [baseSettings, form, validateForm]);

  const handleTestSymbol = useCallback(
    async (symbol: string) => {
      if (!form?.general.botToken.trim() || !form.general.chatId.trim()) {
        setStatus({ type: 'error', message: '일반 탭에서 봇 토큰과 채팅 ID를 먼저 입력하세요.' });
        setActiveTab('general');
        return;
      }

      setTestingSymbol(symbol);
      setStatus(null);
      try {
        await window.electronAPI?.sendTelegramTestSymbol(symbol);
        setStatus({ type: 'ok', message: `${symbol} 알림 테스트를 보냈습니다.` });
      } catch (error) {
        const message = error instanceof Error ? error.message : '전송 실패';
        setStatus({ type: 'error', message });
      } finally {
        setTestingSymbol(null);
      }
    },
    [form],
  );

  const handleExport = useCallback(async () => {
    setStatus(null);
    try {
      const ok = await window.electronAPI?.exportSettings();
      setStatus({ type: 'ok', message: ok ? '설정을 보냈습니다.' : '취소되었습니다.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : '보내기 실패';
      setStatus({ type: 'error', message });
    }
  }, []);

  const handleImport = useCallback(async () => {
    setStatus(null);
    try {
      const ok = await window.electronAPI?.importSettings();
      if (!ok) {
        setStatus({ type: 'ok', message: '취소되었습니다.' });
        return;
      }
      const raw = await window.electronAPI?.getSettings();
      if (isAppSettings(raw)) {
        applyLoadedSettings(raw);
      }
      setStatus({ type: 'ok', message: '설정을 가져왔습니다.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : '가져오기 실패';
      setStatus({ type: 'error', message });
    }
  }, [applyLoadedSettings]);

  const handleCheckUpdates = useCallback(async () => {
    setStatus(null);
    try {
      const message = await window.electronAPI?.checkForUpdates();
      setStatus({ type: 'ok', message: message ?? '확인 완료' });
    } catch (error) {
      const message = error instanceof Error ? error.message : '확인 실패';
      setStatus({ type: 'error', message });
    }
  }, []);

  const handleResetPosition = useCallback(async () => {
    setStatus(null);
    try {
      await window.electronAPI?.resetPanelPosition();
      setStatus({ type: 'ok', message: '티커 위치를 초기화했습니다.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : '초기화 실패';
      setStatus({ type: 'error', message });
    }
  }, []);

  const handleOpenJson = useCallback(() => {
    void window.electronAPI?.openSettingsFile();
  }, []);

  if (!form) {
    return (
      <div className="settings">
        <p className="settings__subtitle">설정 불러오는 중…</p>
      </div>
    );
  }

  const busy = saving || testing || testingSymbol !== null;

  return (
    <div className="settings">
      <h1 className="settings__title">Ticker List 설정</h1>
      <p className="settings__subtitle">빈칸에 입력하고 저장하세요</p>

      {loadError && <p className="settings__status settings__status--error">{loadError}</p>}

      <div className="settings__tabs">
        <button
          type="button"
          className={`settings__tab${activeTab === 'general' ? ' settings__tab--active' : ''}`}
          onClick={() => setActiveTab('general')}
        >
          일반
        </button>
        <button
          type="button"
          className={`settings__tab${activeTab === 'symbols' ? ' settings__tab--active' : ''}`}
          onClick={() => setActiveTab('symbols')}
        >
          티커
        </button>
        <button
          type="button"
          className={`settings__tab${activeTab === 'display' ? ' settings__tab--active' : ''}`}
          onClick={() => setActiveTab('display')}
        >
          화면
        </button>
      </div>

      <div className="settings__tab-panel">
        {activeTab === 'general' && (
          <SettingsGeneralTab
            form={form.general}
            onChange={updateGeneral}
            onExport={() => void handleExport()}
            onImport={() => void handleImport()}
            onCheckUpdates={() => void handleCheckUpdates()}
            busy={busy}
          />
        )}
        {activeTab === 'symbols' && (
          <SettingsSymbolsTab
            symbols={form.symbols}
            onChange={updateSymbols}
            onTestAlert={(symbol) => void handleTestSymbol(symbol)}
            testingSymbol={testingSymbol}
          />
        )}
        {activeTab === 'display' && (
          <SettingsDisplayTab
            form={form.display}
            onChange={updateDisplay}
            onResetPosition={() => void handleResetPosition()}
            busy={busy}
          />
        )}
      </div>

      <div className="settings__actions">
        {activeTab === 'general' && (
          <button
            type="button"
            className="settings__btn settings__btn--secondary"
            onClick={() => void handleTest()}
            disabled={busy}
          >
            {testing ? '전송 중…' : '텔레그램 테스트'}
          </button>
        )}
        <button
          type="button"
          className="settings__btn settings__btn--primary"
          onClick={() => void handleSave()}
          disabled={busy}
        >
          {saving ? '저장 중…' : '저장'}
        </button>
      </div>

      {status && (
        <p className={`settings__status settings__status--${status.type}`}>{status.message}</p>
      )}

      <button type="button" className="settings__link" onClick={handleOpenJson}>
        고급 설정 (JSON 파일 열기)
      </button>
    </div>
  );
}
