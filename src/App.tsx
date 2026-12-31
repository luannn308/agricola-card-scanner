import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BottomNav, type ActiveTab } from './components/BottomNav';
import { CardDetailView, type DisplayCardEntry } from './components/CardDetailView';
import { DeckView } from './components/DeckView';
import { ManualCodeView } from './components/ManualCodeView';
import { ScannerView, type ScannerViewHandle } from './components/ScannerView';
import { CARD_BY_CODE, type AgricolaCard } from './data/agricolaCards';
import { createPlaceholderCard } from './ocr/cardMatcher';
import { DEFAULT_OCR_PRESET, type OcrModelPresetId } from './ocr/modelCache';
import type { ScanPipelineResult } from './ocr/ocrClient';

const STORAGE_DECK_KEY = 'agricola_scanner_deck_v1';
const STORAGE_PRESET_KEY = 'agricola_scanner_preset_v1';

function loadSavedDeck(): AgricolaCard[] {
  try {
    const raw = localStorage.getItem(STORAGE_DECK_KEY);
    if (!raw) return [];
    const codes = JSON.parse(raw) as string[];
    if (!Array.isArray(codes)) return [];
    return codes.map((code) => CARD_BY_CODE.get(code) ?? createPlaceholderCard(code));
  } catch {
    return [];
  }
}

function loadSavedPreset(): OcrModelPresetId {
  try {
    const raw = localStorage.getItem(STORAGE_PRESET_KEY);
    if (raw === 'v6-tiny' || raw === 'v5-en-int8' || raw === 'v5-en-mobile') {
      return raw;
    }
  } catch {
    // Ignore storage read failure
  }
  return DEFAULT_OCR_PRESET;
}

export function App() {
  const scannerRef = useRef<ScannerViewHandle | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('scan');
  const [isScanning, setIsScanning] = useState(false);
  const [presetId, setPresetId] = useState<OcrModelPresetId>(loadSavedPreset);

  const [deckCards, setDeckCards] = useState<AgricolaCard[]>(loadSavedDeck);
  const [detailEntries, setDetailEntries] = useState<DisplayCardEntry[] | null>(null);
  const [detailIndex, setDetailIndex] = useState(0);
  const [lastScanMeta, setLastScanMeta] = useState<{
    result: ScanPipelineResult;
    imageDataUrl: string;
  } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_DECK_KEY,
        JSON.stringify(deckCards.map((c) => c.code)),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [deckCards]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRESET_KEY, presetId);
    } catch {
      // Ignore storage quota errors
    }
  }, [presetId]);

  const deckCodeSet = useMemo(() => new Set(deckCards.map((c) => c.code)), [deckCards]);

  const handleToggleDeck = useCallback((card: AgricolaCard) => {
    setDeckCards((prev) => {
      const exists = prev.some((item) => item.code === card.code);
      if (exists) {
        return prev.filter((item) => item.code !== card.code);
      }
      return [...prev, card];
    });
  }, []);

  const handleRemoveFromDeck = useCallback((code: string) => {
    setDeckCards((prev) => prev.filter((item) => item.code !== code));
  }, []);

  const handleScanComplete = useCallback(
    (result: ScanPipelineResult, imageDataUrl: string) => {
      const entries: DisplayCardEntry[] = result.matchedCards.map((m) => ({
        card: m.card,
        isPlaceholder: m.isPlaceholder,
        matchedBy: m.matchedBy,
        confidence: m.confidence,
      }));
      setLastScanMeta({ result, imageDataUrl });
      setDetailEntries(entries);
      setDetailIndex(0);
    },
    [],
  );

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    setDetailEntries(null);
  };

  const handlePressScanFab = () => {
    if (activeTab === 'scan' && !detailEntries) {
      scannerRef.current?.triggerCapture();
      return;
    }
    setDetailEntries(null);
    setActiveTab('scan');
  };

  const isCameraVisible = activeTab === 'scan' && !detailEntries;

  return (
    <div className="app-viewport">
      <div className={`app-shell ${isCameraVisible ? 'app-shell--dark' : ''}`}>
        {detailEntries ? (
          <CardDetailView
            entries={detailEntries}
            currentIndex={detailIndex}
            deckCodes={deckCodeSet}
            lastScanMeta={lastScanMeta}
            onChangeIndex={setDetailIndex}
            onToggleDeck={handleToggleDeck}
            onBackToScan={() => {
              setDetailEntries(null);
              setActiveTab('scan');
            }}
          />
        ) : activeTab === 'scan' ? (
          <ScannerView
            ref={scannerRef}
            presetId={presetId}
            isScanning={isScanning}
            onChangePreset={setPresetId}
            onScanningChange={setIsScanning}
            onScanComplete={handleScanComplete}
          />
        ) : activeTab === 'deck' ? (
          <DeckView
            deckCards={deckCards}
            onInspectCard={(cards, startIndex) => {
              setLastScanMeta(null);
              setDetailEntries(cards.map((card) => ({ card })));
              setDetailIndex(startIndex);
            }}
            onRemoveCard={handleRemoveFromDeck}
            onClearDeck={() => setDeckCards([])}
            onGoToScan={() => setActiveTab('scan')}
          />
        ) : (
          <ManualCodeView
            onSelectCard={(card, isPlaceholder) => {
              setLastScanMeta(null);
              setDetailEntries([{ card, isPlaceholder }]);
              setDetailIndex(0);
            }}
          />
        )}

        <BottomNav
          activeTab={activeTab}
          deckCount={deckCards.length}
          isScanning={isScanning}
          onSelectTab={handleSelectTab}
          onPressScanFab={handlePressScanFab}
        />
      </div>
    </div>
  );
}

export default App;
