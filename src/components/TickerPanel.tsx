import { useRef, type CSSProperties } from 'react';
import type { TickerQuote } from '@/types/ticker';
import { TickerItem } from './TickerItem';
import { usePanelResize } from '@/hooks/usePanelResize';
import { usePassthroughMode } from '@/hooks/usePassthroughMode';
import { useDisplaySettings } from '@/hooks/useDisplaySettings';

interface TickerPanelProps {
  quotes: TickerQuote[];
  isLoading: boolean;
  error: string | null;
  onContextMenu: (e: React.MouseEvent) => void;
}

export function TickerPanel({ quotes, isLoading, error, onContextMenu }: TickerPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const { passthrough, holdProgress } = usePassthroughMode();
  const display = useDisplaySettings();

  usePanelResize(panelRef, [quotes, isLoading, error, display.layout, display.fontSize]);

  const panelClass = [
    'ticker-panel',
    holdProgress > 0 && holdProgress < 100 ? 'ticker-panel--holding' : '',
    passthrough ? 'ticker-panel--passthrough' : '',
    display.layout === 'marquee' ? 'ticker-panel--marquee' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const panelStyle = {
    '--hold-progress': `${holdProgress}%`,
    '--ticker-font-size': `${display.fontSize ?? 12}px`,
    '--ticker-opacity': String(display.opacity ?? 0.5),
  } as CSSProperties;

  const renderItems = () => {
    if (isLoading && quotes.length === 0) {
      return <div className="ticker-status">LOADING...</div>;
    }
    if (error && quotes.length === 0) {
      return <div className="ticker-status ticker-status--error">ERR: {error}</div>;
    }

    const items = quotes.map((quote) => <TickerItem key={quote.symbol} quote={quote} />);
    if (display.layout === 'marquee' && quotes.length > 0) {
      return (
        <div className="ticker-marquee">
          <div className="ticker-marquee__track">
            {items}
            {items}
          </div>
        </div>
      );
    }
    return items;
  };

  return (
    <div
      className={panelClass}
      style={panelStyle}
      ref={panelRef}
      onContextMenu={onContextMenu}
    >
      <div className="ticker-drag-bar" title="드래그하여 이동" />
      <div className="crt-overlay" aria-hidden="true" />
      <div className="ticker-list">{renderItems()}</div>
      <span className="ticker-cursor" aria-hidden="true">
        _
      </span>
      {passthrough && <span className="ticker-passthrough-hint">뒤 클릭 모드</span>}
    </div>
  );
}
