import { useEffect, type RefObject } from 'react';

export function usePanelResize(
  ref: RefObject<HTMLElement | null>,
  deps: unknown[],
): void {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const reportHeight = () => {
      const height = Math.ceil(element.getBoundingClientRect().height);
      if (height > 0) {
        window.electronAPI?.resizePanel(height);
      }
    };

    const observer = new ResizeObserver(reportHeight);
    observer.observe(element);
    reportHeight();

    return () => observer.disconnect();
  }, deps);
}
