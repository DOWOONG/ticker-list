import { useEffect, useState } from 'react';
import type { DisplaySettings } from '@/types/ticker';

const DEFAULT_DISPLAY: DisplaySettings = {
  panelWidth: 200,
  fontSize: 12,
  layout: 'vertical',
  opacity: 0.5,
  clickThrough: false,
};

export function useDisplaySettings(): DisplaySettings {
  const [display, setDisplay] = useState<DisplaySettings>(DEFAULT_DISPLAY);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;

    void api.getSettings().then((raw) => {
      if (typeof raw === 'object' && raw !== null && 'display' in raw) {
        const settingsDisplay = (raw as { display?: DisplaySettings }).display;
        if (settingsDisplay) setDisplay({ ...DEFAULT_DISPLAY, ...settingsDisplay });
      }
    });

    const unsubscribe = api.onDisplayUpdate((next) => {
      setDisplay({ ...DEFAULT_DISPLAY, ...next });
    });

    return unsubscribe;
  }, []);

  return display;
}
