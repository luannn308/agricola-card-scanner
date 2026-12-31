import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { ScanPipelineResult } from '../ocr/ocrClient';

interface ScannedTextModalProps {
  scanResult: ScanPipelineResult | null;
  onClose: () => void;
}

export function ScannedTextModal({ scanResult, onClose }: ScannedTextModalProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!scanResult) return;
    const lines = scanResult.ocrItems.map(
      (item) => `${item.text} (${Math.round(item.confidence * 100)}%)`,
    );
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable on non-HTTPS origins
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            Chữ vừa quét được{scanResult ? ` (${scanResult.ocrMs}ms)` : ''}
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {scanResult && scanResult.ocrItems.length > 0 && (
              <button
                type="button"
                onClick={handleCopy}
                className="raw-copy-btn"
                title="Sao chép toàn bộ chữ OCR"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                <span>{copied ? 'Đã chép' : 'Chép'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              style={{ padding: 6, color: 'var(--color-text-muted)' }}
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {!scanResult ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
            Chưa có khung hình nào được quét. Hãy đưa thẻ vào camera hoặc chọn ảnh chụp trước.
          </p>
        ) : (
          <>
            <div>
              <div className="raw-section-label">
                MÃ ĐÃ KHỚP ({scanResult.matchedCards.length})
              </div>
              {scanResult.matchedCards.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
                  Chưa khớp được mã bài nào ở khung gần nhất.
                </p>
              ) : (
                <div className="raw-ocr-list">
                  {scanResult.matchedCards.map((m) => (
                    <span key={m.code} className="raw-ocr-tag raw-ocr-tag--matched">
                      {m.code} · {m.card.nameEn}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div className="raw-section-label">
                TOÀN BỘ CHỮ OCR ĐỌC ĐƯỢC ({scanResult.ocrItems.length} vùng)
              </div>
              {scanResult.ocrItems.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
                  OCR không phát hiện vùng chữ nào trong ảnh.
                </p>
              ) : (
                <div className="raw-ocr-list">
                  {scanResult.ocrItems.map((item, idx) => (
                    <span key={`${item.text}-${idx}`} className="raw-ocr-tag">
                      {item.text}{' '}
                      <span style={{ opacity: 0.6 }}>{Math.round(item.confidence * 100)}%</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
