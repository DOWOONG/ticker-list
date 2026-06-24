import { useEffect, useState } from 'react';

export function usePassthroughMode(): {
  passthrough: boolean;
  holdProgress: number;
} {
  const [passthrough, setPassthrough] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0);

  useEffect(() => {
    const api = window.electronAPI;
    if (!api) return;

    const unsubPassthrough = api.onPassthroughChange(setPassthrough);
    const unsubProgress = api.onHoldProgress(setHoldProgress);

    return () => {
      unsubPassthrough();
      unsubProgress();
    };
  }, []);

  return { passthrough, holdProgress };
}
