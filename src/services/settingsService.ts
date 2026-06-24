import type { AppSettings } from '@/types/ticker';
import { DEFAULT_SETTINGS, isAppSettings } from '@/types/settings';

export async function loadSettings(): Promise<AppSettings> {
  if (window.electronAPI) {
    const raw = await window.electronAPI.getSettings();
    if (isAppSettings(raw)) return raw;
  }
  return DEFAULT_SETTINGS;
}
