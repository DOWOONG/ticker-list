import { TickerPanel } from '@/components/TickerPanel';
import { useTickerData } from '@/hooks/useTickerData';
import { useContextMenu } from '@/hooks/useContextMenu';

export function App() {
  const { quotes, isLoading, error } = useTickerData();
  const { onContextMenu } = useContextMenu();

  return (
    <TickerPanel
      quotes={quotes}
      isLoading={isLoading}
      error={error}
      onContextMenu={onContextMenu}
    />
  );
}
