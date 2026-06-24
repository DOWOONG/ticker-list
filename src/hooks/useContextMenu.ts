import { useCallback, type MouseEvent } from 'react';

export function useContextMenu(): {
  onContextMenu: (e: MouseEvent) => void;
} {
  const onContextMenu = useCallback((e: MouseEvent) => {
    e.preventDefault();
    window.electronAPI?.showContextMenu();
  }, []);

  return { onContextMenu };
}
