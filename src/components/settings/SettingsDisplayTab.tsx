import type { DisplayFormState } from './settingsForm';

interface SettingsDisplayTabProps {
  form: DisplayFormState;
  onChange: <K extends keyof DisplayFormState>(key: K, value: DisplayFormState[K]) => void;
  onResetPosition: () => void;
  busy: boolean;
}

export function SettingsDisplayTab({
  form,
  onChange,
  onResetPosition,
  busy,
}: SettingsDisplayTabProps) {
  return (
    <section className="settings__section">
      <h2 className="settings__section-title">화면</h2>

      <div className="settings__row">
        <div className="settings__field">
          <label className="settings__label">티커 너비 (px)</label>
          <input
            className="settings__input"
            type="number"
            min="160"
            max="480"
            value={form.panelWidth}
            onChange={(e) => onChange('panelWidth', e.target.value)}
          />
        </div>
        <div className="settings__field">
          <label className="settings__label">글자 크기 (px)</label>
          <input
            className="settings__input"
            type="number"
            min="10"
            max="20"
            value={form.fontSize}
            onChange={(e) => onChange('fontSize', e.target.value)}
          />
        </div>
      </div>

      <div className="settings__field">
        <label className="settings__label">레이아웃</label>
        <select
          className="settings__input settings__select"
          value={form.layout}
          onChange={(e) => onChange('layout', e.target.value as DisplayFormState['layout'])}
        >
          <option value="vertical">세로 리스트</option>
          <option value="marquee">가로 흐름</option>
        </select>
      </div>

      <div className="settings__field">
        <label className="settings__label">배경 불투명도 ({form.opacity})</label>
        <input
          className="settings__range"
          type="range"
          min="0.2"
          max="1"
          step="0.05"
          value={form.opacity}
          onChange={(e) => onChange('opacity', e.target.value)}
        />
      </div>

      <label className="settings__checkbox">
        <input
          type="checkbox"
          checked={form.clickThrough}
          onChange={(e) => onChange('clickThrough', e.target.checked)}
        />
        클릭 통과 (마우스가 뒤 창으로 통과)
      </label>

      <p className="settings__hint">
        상단 바를 드래그하면 티커 위치를 옮길 수 있습니다. 3초 홀드 클릭 통과도 계속 사용할 수 있습니다.
      </p>

      <button
        type="button"
        className="settings__btn settings__btn--secondary settings__btn--block"
        onClick={onResetPosition}
        disabled={busy}
      >
        위치 초기화 (오른쪽 아래)
      </button>
    </section>
  );
}
