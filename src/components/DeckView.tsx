import { useState } from 'react';
import { Layers, Trash2, Wheat } from 'lucide-react';
import type { AgricolaCard, CardCategory } from '../data/agricolaCards';

interface DeckViewProps {
  deckCards: AgricolaCard[];
  onInspectCard: (cards: AgricolaCard[], startIndex: number) => void;
  onRemoveCard: (code: string) => void;
  onClearDeck: () => void;
  onGoToScan: () => void;
}

export function DeckView({
  deckCards,
  onInspectCard,
  onRemoveCard,
  onClearDeck,
  onGoToScan,
}: DeckViewProps) {
  const [filter, setFilter] = useState<'ALL' | CardCategory>('ALL');

  const filtered =
    filter === 'ALL' ? deckCards : deckCards.filter((card) => card.category === filter);

  return (
    <>
      <header className="app-header app-header--forest">
        <div className="brand-mark">
          <Wheat size={24} className="brand-wheat" />
          <span>Your Deck</span>
        </div>

        {deckCards.length > 0 && (
          <button
            type="button"
            className="counter-pill"
            onClick={onClearDeck}
            title="Xóa toàn bộ bài trong Deck"
          >
            <Trash2 size={14} />
            <span>Xóa hết</span>
          </button>
        )}
      </header>

      <main className="screen-body">
        <div className="section-pad">
          <div className="filter-tabs">
            <button
              type="button"
              className={`filter-tab ${filter === 'ALL' ? 'filter-tab--active' : ''}`}
              onClick={() => setFilter('ALL')}
            >
              Tất cả ({deckCards.length})
            </button>
            <button
              type="button"
              className={`filter-tab ${filter === 'Occupation' ? 'filter-tab--active' : ''}`}
              onClick={() => setFilter('Occupation')}
            >
              Nghề nghiệp
            </button>
            <button
              type="button"
              className={`filter-tab ${filter === 'Minor Improvement' ? 'filter-tab--active' : ''}`}
              onClick={() => setFilter('Minor Improvement')}
            >
              Cải tiến nhỏ
            </button>
          </div>

          {filtered.length === 0 ? (
            <div className="empty-state">
              <Layers size={34} color="var(--color-text-muted)" />
              <div style={{ fontWeight: 700, fontSize: 16, color: 'var(--color-text-primary)' }}>
                Chưa có lá bài nào trong Deck
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
                Quét 7 lá bài hoặc tra theo mã rồi bấm <strong>+ Add to Your Deck</strong> để lưu
                bộ bài bạn đang cầm trên tay.
              </p>
              <button type="button" className="deck-cta-btn" style={{ padding: '0 22px', width: 'auto' }} onClick={onGoToScan}>
                Mở máy quét ngay
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filtered.map((card, idx) => (
                <div key={card.code} className="deck-card-row">
                  <button
                    type="button"
                    style={{ flex: 1, textAlign: 'left' }}
                    onClick={() => onInspectCard(filtered, idx)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="deck-row-code">{card.code}</span>
                      <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                        {card.category}
                      </span>
                    </div>
                    <div className="deck-row-title">{card.nameEn}</div>
                    <p className="deck-row-sub">{card.nameVi}</p>
                    <p className="deck-row-effect">{card.effectVi}</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onRemoveCard(card.code)}
                    aria-label={`Xóa ${card.nameEn}`}
                    style={{ padding: 8, color: 'var(--color-text-muted)' }}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}
