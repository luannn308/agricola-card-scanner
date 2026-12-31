import { useEffect, useRef, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { ScanPipelineResult } from '../ocr/ocrClient';

export interface ScanSnapshot {
  result: ScanPipelineResult;
  canvas: HTMLCanvasElement;
}

interface ScannedTextModalProps {
  snapshot: ScanSnapshot | null;
  onClose: () => void;
}

export function ScannedTextModal({ snapshot, onClose }: ScannedTextModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const targetCanvas = canvasRef.current;
    if (!targetCanvas || !snapshot) return;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    const { result, canvas: sourceCanvas } = snapshot;
    targetCanvas.width = result.imageWidth;
    targetCanvas.height = result.imageHeight;
    ctx.drawImage(sourceCanvas, 0, 0, targetCanvas.width, targetCanvas.height);

    // Khung vàng nhạt cho tất cả vùng chữ OCR phát hiện được
    ctx.lineWidth = Math.max(2, Math.round(targetCanvas.width / 480));
    ctx.strokeStyle = 'rgba(253, 226, 138, 0.85)';
    for (const item of result.ocrItems) {
      ctx.strokeRect(item.box.x, item.box.y, item.box.width, item.box.height);
    }

    // Khung xanh ngọc nổi bật + nhãn mã bài cho các lá đã khớp
    ctx.lineWidth = Math.max(3, Math.round(targetCanvas.width / 280));
    const fontSize = Math.max(16, Math.round(targetCanvas.width / 32));
    ctx.font = `700 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;

    for (const match of result.matchedCards) {
      const { x, y, width, height } = match.box;
      ctx.strokeStyle = '#38d39f';
      ctx.strokeRect(x - 4, y - 4, width + 8, height + 8);

      const label = match.code;
      const textWidth = ctx.measureText(label).width;
      const boxHeight = fontSize + 10;
      const labelY = Math.max(boxHeight, y - 6);

      ctx.fillStyle = '#0F3D30';
      ctx.fillRect(x - 4, labelY - boxHeight + 2, textWidth + 14, boxHeight);
      ctx.fillStyle = '#7CE2B6';
      ctx.fillText(label, x + 3, labelY - 5);
    }
  }, [snapshot]);

  const handleCopy = async () => {
    if (!snapshot) return;
    const lines = snapshot.result.ocrItems.map(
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

  const scanResult = snapshot?.result ?? null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            Vùng đã quét
            {scanResult ? ` (${scanResult.matchedCards.length} lá · ${scanResult.ocrMs}ms)` : ''}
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

        {!snapshot || !scanResult ? (
          <p style={{ margin: 0, fontSize: 13, color: 'var(--color-text-muted)' }}>
            Chưa có khung hình nào được quét. Hãy đưa thẻ vào camera hoặc chọn ảnh chụp trước.
          </p>
        ) : (
          <>
            <div className="debug-canvas-wrap">
              <canvas ref={canvasRef} />
            </div>

            <div className="debug-legend">
              <span>
                <i className="legend-dot legend-dot--match" /> Lá bài đã khớp (
                {scanResult.matchedCards.length})
              </span>
              <span>
                <i className="legend-dot legend-dot--ocr" /> Vùng chữ OCR (
                {scanResult.ocrItems.length})
              </span>
            </div>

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
