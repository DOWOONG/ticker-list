import type { FormState } from './settingsForm';

interface SettingsGeneralTabProps {
  form: FormState;
  onChange: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onExport: () => void;
  onImport: () => void;
  onCheckUpdates: () => void;
  busy: boolean;
}

export function SettingsGeneralTab({
  form,
  onChange,
  onExport,
  onImport,
  onCheckUpdates,
  busy,
}: SettingsGeneralTabProps) {
  return (
    <>
      <section className="settings__section">
        <h2 className="settings__section-title">텔레그램 알림</h2>

        <label className="settings__checkbox">
          <input
            type="checkbox"
            checked={form.telegramEnabled}
            onChange={(e) => onChange('telegramEnabled', e.target.checked)}
          />
          텔레그램 알림 사용
        </label>

        <div className="settings__field">
          <label className="settings__label" htmlFor="botToken">
            봇 토큰
          </label>
          <input
            id="botToken"
            className="settings__input"
            type="password"
            placeholder="123456789:ABCdefGHI..."
            value={form.botToken}
            onChange={(e) => onChange('botToken', e.target.value)}
            autoComplete="off"
          />
        </div>

        <div className="settings__field">
          <label className="settings__label" htmlFor="chatId">
            채팅 ID
          </label>
          <input
            id="chatId"
            className="settings__input"
            type="text"
            placeholder="123456789"
            value={form.chatId}
            onChange={(e) => onChange('chatId', e.target.value)}
            autoComplete="off"
          />
        </div>

        <p className="settings__hint">
          @BotFather에서 봇을 만들고, 봇에게 /start 한 뒤 chat ID를 입력하세요.
        </p>
      </section>

      <section className="settings__section">
        <h2 className="settings__section-title">알림 옵션</h2>

        <label className="settings__checkbox">
          <input
            type="checkbox"
            checked={form.windowsToast}
            onChange={(e) => onChange('windowsToast', e.target.checked)}
          />
          Windows 토스트 알림
        </label>

        <div className="settings__field">
          <label className="settings__label" htmlFor="cooldownMinutes">
            알림 쿨다운 (분)
          </label>
          <input
            id="cooldownMinutes"
            className="settings__input"
            type="number"
            min="1"
            step="1"
            value={form.cooldownMinutes}
            onChange={(e) => onChange('cooldownMinutes', e.target.value)}
          />
        </div>

        <p className="settings__hint">
          같은 단계 알림은 설정한 시간 내에 한 번만 보냅니다. 가격 알림은 티커 탭에서 종목별로 설정합니다.
        </p>
      </section>

      <section className="settings__section">
        <h2 className="settings__section-title">백업 / 업데이트</h2>
        <div className="settings__actions settings__actions--inline">
          <button
            type="button"
            className="settings__btn settings__btn--secondary"
            onClick={onExport}
            disabled={busy}
          >
            설정보내기
          </button>
          <button
            type="button"
            className="settings__btn settings__btn--secondary"
            onClick={onImport}
            disabled={busy}
          >
            설정 가져오기
          </button>
        </div>
        <button
          type="button"
          className="settings__btn settings__btn--ghost settings__btn--block"
          onClick={onCheckUpdates}
          disabled={busy}
        >
          업데이트 확인
        </button>
      </section>
    </>
  );
}
