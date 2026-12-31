import { Grip, Layers, Loader2, ScanLine } from 'lucide-react';

export type ActiveTab = 'deck' | 'scan' | 'manual';

interface BottomNavProps {
  activeTab: ActiveTab;
  deckCount: number;
  isScanning: boolean;
  onSelectTab: (tab: ActiveTab) => void;
  onPressScanFab: () => void;
}

export function BottomNav({
  activeTab,
  deckCount,
  isScanning,
  onSelectTab,
  onPressScanFab,
}: BottomNavProps) {
  return (
    <nav className="bottom-nav" aria-label="Điều hướng chính">
      <button
        type="button"
        className={`nav-side-btn ${activeTab === 'deck' ? 'nav-side-btn--active' : ''}`}
        onClick={() => onSelectTab('deck')}
      >
        <span className="nav-icon-wrap">
          <Layers size={22} strokeWidth={2} />
          {deckCount > 0 && <span className="nav-badge">{deckCount}</span>}
        </span>
        <span>Your Deck</span>
      </button>

      <div className="nav-scan-slot">
        <button
          type="button"
          className={`nav-scan-fab ${isScanning ? 'nav-scan-fab--busy' : ''}`}
          onClick={onPressScanFab}
          disabled={isScanning}
          aria-label="Quét lá bài"
          title={activeTab === 'scan' ? 'Chụp & quét ngay' : 'Mở máy quét'}
        >
          {isScanning ? (
            <Loader2 size={28} className="spin" />
          ) : (
            <ScanLine size={28} strokeWidth={2.2} />
          )}
        </button>
        <span className="nav-scan-label">SCAN</span>
      </div>

      <button
        type="button"
        className={`nav-side-btn ${activeTab === 'manual' ? 'nav-side-btn--active' : ''}`}
        onClick={() => onSelectTab('manual')}
      >
        <Grip size={22} strokeWidth={2} />
        <span>Nhập mã</span>
      </button>
    </nav>
  );
}
