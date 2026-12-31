import { useMemo, useState } from 'react';
import { ArrowRight, Delete, Wheat } from 'lucide-react';
import { AGRICOLA_CARDS, CARD_BY_CODE, type AgricolaCard } from '../data/agricolaCards';
import { createPlaceholderCard, normalizeManualCode } from '../ocr/cardMatcher';

interface ManualCodeViewProps {
  onSelectCard: (card: AgricolaCard, isPlaceholder: boolean) => void;
}

const DECKS: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D'];
const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function ManualCodeView({ onSelectCard }: ManualCodeViewProps) {
  const [deck, setDeck] = useState<'A' | 'B' | 'C' | 'D'>('A');
  const [digits, setDigits] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const resolvedCode = useMemo(
    () => (digits ? normalizeManualCode(`${deck}${digits}`, deck) : null),
    [deck, digits],
  );

  const exactCard = resolvedCode ? CARD_BY_CODE.get(resolvedCode) ?? null : null;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return AGRICOLA_CARDS.slice(0, 8);
    return AGRICOLA_CARDS.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.nameEn.toLowerCase().includes(q) ||
        c.nameVi.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const appendDigit = (d: string) => {
    setDigits((prev) => (prev.length >= 3 ? prev : prev + d));
  };

  const backspace = () => {
    setDigits((prev) => prev.slice(0, -1));
  };

  const submitCode = () => {
    if (!resolvedCode) return;
    if (exactCard) {
      onSelectCard(exactCard, false);
    } else {
      onSelectCard(createPlaceholderCard(resolvedCode), true);
    }
  };

  return (
    <>
      <header className="app-header app-header--forest">
        <div className="brand-mark">
          <Wheat size={24} className="brand-wheat" />
          <span>Nhập mã</span>
        </div>
        <span className="counter-pill">{AGRICOLA_CARDS.length} lá mẫu</span>
      </header>

      <main className="screen-body">
        <div className="section-pad">
          <div className="code-display-box">
            <div className="deck-selector">
              {DECKS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`deck-pill-btn ${deck === d ? 'deck-pill-btn--active' : ''}`}
                  onClick={() => setDeck(d)}
                >
                  Deck {d}
                </button>
              ))}
            </div>

            <div className="code-slots" aria-label="Mã đang nhập">
              <div className="code-slot code-slot--deck">{deck}</div>
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className={`code-slot ${digits.length === idx ? 'code-slot--active' : ''}`}
                >
                  {digits[idx] ?? '·'}
                </div>
              ))}
            </div>

            {resolvedCode && (
              <button
                type="button"
                className="deck-card-row"
                style={{ padding: '10px 12px', background: 'var(--color-cream)' }}
                onClick={submitCode}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--color-text-primary)' }}>
                    {exactCard
                      ? `${exactCard.code} — ${exactCard.nameEn}`
                      : `${resolvedCode} — Chưa có trong 23 lá mẫu`}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                    {exactCard ? exactCard.nameVi : 'Chạm để mở thẻ kiểm thử mã'}
                  </div>
                </div>
                <ArrowRight size={18} color="var(--color-forest)" />
              </button>
            )}

            <div className="numpad-grid">
              {DIGITS.map((d) => (
                <button
                  key={d}
                  type="button"
                  className="numpad-key"
                  onClick={() => appendDigit(d)}
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                className="numpad-key"
                onClick={backspace}
                aria-label="Xóa số"
              >
                <Delete size={20} />
              </button>
              <button type="button" className="numpad-key" onClick={() => appendDigit('0')}>
                0
              </button>
              <button
                type="button"
                className="numpad-key numpad-key--primary"
                onClick={submitCode}
                disabled={!resolvedCode}
              >
                Tra ngay
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input
              type="search"
              className="search-input"
              placeholder="Hoặc gõ tên bài (VD: Roughcaster, Búa, A014)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {searchResults.map((card) => (
                <button
                  key={card.code}
                  type="button"
                  className="deck-card-row"
                  style={{ padding: '12px 14px' }}
                  onClick={() => onSelectCard(card, false)}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="deck-row-code">{card.code}</span>
                      <strong style={{ fontSize: 14, color: 'var(--color-text-primary)' }}>
                        {card.nameEn}
                      </strong>
                    </div>
                    <p className="deck-row-sub" style={{ marginTop: 4 }}>
                      {card.nameVi}
                    </p>
                  </div>
                  <ArrowRight size={16} color="var(--color-text-muted)" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
    </>
  );
}
