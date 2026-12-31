import { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Home,
  Plus,
  UserRound,
  Wheat,
} from 'lucide-react';
import type { AgricolaCard } from '../data/agricolaCards';
import type { MatchSource } from '../ocr/cardMatcher';
import type { ScanPipelineResult } from '../ocr/ocrClient';
import { DebugOverlayModal } from './DebugOverlayModal';

export interface DisplayCardEntry {
  card: AgricolaCard;
  isPlaceholder?: boolean;
  matchedBy?: MatchSource;
  confidence?: number;
}

interface CardDetailViewProps {
  entries: DisplayCardEntry[];
  currentIndex: number;
  deckCodes: Set<string>;
  lastScanMeta?: {
    result: ScanPipelineResult;
    imageDataUrl: string;
  } | null;
  onChangeIndex: (nextIndex: number) => void;
  onToggleDeck: (card: AgricolaCard) => void;
  onBackToScan: () => void;
}

function getMatchBadgeText(matchedBy?: MatchSource): string {
  if (matchedBy === 'both') return 'Khớp Mã + Tên';
  if (matchedBy === 'code') return 'Khớp Mã bài';
  if (matchedBy === 'title') return 'Dự phòng từ Tên';
  return 'Tra thủ công';
}

export function CardDetailView({
  entries,
  currentIndex,
  deckCodes,
  lastScanMeta,
  onChangeIndex,
  onToggleDeck,
  onBackToScan,
}: CardDetailViewProps) {
  const [showOriginalEn, setShowOriginalEn] = useState(false);
  const [showDebugModal, setShowDebugModal] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIndex = Math.min(Math.max(0, currentIndex), Math.max(0, entries.length - 1));
  const current = entries[safeIndex];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' && safeIndex > 0) {
        onChangeIndex(safeIndex - 1);
      } else if (e.key === 'ArrowRight' && safeIndex < entries.length - 1) {
        onChangeIndex(safeIndex + 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [entries.length, onChangeIndex, safeIndex]);

  if (!current) {
    return null;
  }

  const { card } = current;
  const isInDeck = deckCodes.has(card.code);
  const isMinor = card.category === 'Minor Improvement';

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;

    if (delta < -48 && safeIndex < entries.length - 1) {
      onChangeIndex(safeIndex + 1);
    } else if (delta > 48 && safeIndex > 0) {
      onChangeIndex(safeIndex - 1);
    }
  };

  return (
    <>
      <header className="app-header app-header--forest">
        <button type="button" className="brand-mark" onClick={onBackToScan}>
          <Wheat size={24} className="brand-wheat" />
          <span>Agricola</span>
        </button>

        <div className="counter-pill" aria-live="polite">
          <span>
            {safeIndex + 1} / {entries.length}
          </span>
        </div>
      </header>

      <main className="screen-body">
        <div className="detail-hero-bg" />

        <div
          className="detail-container"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <article className="card-sheet">
            <div className="card-sheet-top">
              <span
                className={`category-badge ${
                  isMinor ? 'category-badge--minor' : 'category-badge--occ'
                }`}
              >
                {isMinor ? <Home size={15} /> : <UserRound size={15} />}
                <span>{card.category}</span>
              </span>

              <span className="card-code-label">{card.code}</span>
            </div>

            <h1 className="card-title-en">{card.nameEn}</h1>
            <p className="card-title-vi">{card.nameVi}</p>

            {(card.costVi || card.prerequisiteVi || card.players || card.bonusPoints) && (
              <div className="card-meta-list">
                {card.costVi && (
                  <div>
                    <strong>Chi Phí:</strong> {card.costVi}.
                  </div>
                )}
                {card.prerequisiteVi && (
                  <div>
                    <strong>Điều Kiện:</strong> {card.prerequisiteVi}.
                  </div>
                )}
                {card.players && (
                  <div>
                    <strong>Số người chơi:</strong> {card.players}
                  </div>
                )}
                {card.bonusPoints !== undefined && (
                  <div>
                    <strong>Điểm thưởng:</strong> +{card.bonusPoints} điểm
                  </div>
                )}
              </div>
            )}

            <hr className="card-divider" />

            <p className="card-effect-vi">{card.effectVi}</p>

            {current.isPlaceholder && (
              <div className="card-placeholder-banner">
                Mã <strong>{card.code}</strong> được nhận diện thành công từ camera/ảnh, nhưng chưa
                có trong 23 lá dữ liệu mẫu POC.
              </div>
            )}

            <button
              type="button"
              className="card-en-toggle"
              onClick={() => setShowOriginalEn((prev) => !prev)}
            >
              <span>Nguyên bản tiếng Anh</span>
              {showOriginalEn ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showOriginalEn && <p className="card-effect-en">{card.effectEn}</p>}

            <div className="match-meta-bar">
              <span className="match-source-chip">{getMatchBadgeText(current.matchedBy)}</span>
              {current.confidence !== undefined && (
                <span>Độ tin cậy: {Math.round(current.confidence * 100)}%</span>
              )}
            </div>
          </article>

          <div className="detail-controls">
            <button
              type="button"
              className="nav-arrow-btn"
              onClick={() => onChangeIndex(safeIndex - 1)}
              disabled={safeIndex <= 0}
              aria-label="Lá bài trước"
            >
              <ChevronLeft size={22} />
            </button>

            <button
              type="button"
              className={`deck-cta-btn ${isInDeck ? 'deck-cta-btn--added' : ''}`}
              onClick={() => onToggleDeck(card)}
            >
              {isInDeck ? (
                <>
                  <Check size={18} />
                  <span>Đã thêm vào Deck</span>
                </>
              ) : (
                <>
                  <Plus size={18} />
                  <span>Add to Your Deck</span>
                </>
              )}
            </button>

            <button
              type="button"
              className="nav-arrow-btn"
              onClick={() => onChangeIndex(safeIndex + 1)}
              disabled={safeIndex >= entries.length - 1}
              aria-label="Lá bài tiếp theo"
            >
              <ChevronRight size={22} />
            </button>
          </div>

          {entries.length > 1 && (
            <div className="batch-chips-row" aria-label="Danh sách mã vừa quét">
              {entries.map((item, idx) => (
                <button
                  key={item.card.code}
                  type="button"
                  className={`batch-chip ${idx === safeIndex ? 'batch-chip--active' : ''}`}
                  onClick={() => onChangeIndex(idx)}
                >
                  {idx + 1}. {item.card.code}
                </button>
              ))}
            </div>
          )}

          {lastScanMeta && (
            <div className="benchmark-strip">
              <span>
                Offline OCR: <strong>{lastScanMeta.result.ocrMs}ms</strong> ·{' '}
                <strong>{lastScanMeta.result.matchedCards.length} lá</strong>
              </span>
              <button
                type="button"
                className="benchmark-link"
                onClick={() => setShowDebugModal(true)}
              >
                <Eye size={14} />
                <span>Xem vùng OCR</span>
              </button>
            </div>
          )}
        </div>
      </main>

      {showDebugModal && lastScanMeta && (
        <DebugOverlayModal
          imageDataUrl={lastScanMeta.imageDataUrl}
          scanResult={lastScanMeta.result}
          onClose={() => setShowDebugModal(false)}
        />
      )}
    </>
  );
}
