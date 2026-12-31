import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { ScanPipelineResult } from '../ocr/ocrClient';

interface DebugOverlayModalProps {
  imageDataUrl: string;
  scanResult: ScanPipelineResult;
  onClose: () => void;
}

export function DebugOverlayModal({
  imageDataUrl,
  scanResult,
  onClose,
}: DebugOverlayModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.onload = () => {
      canvas.width = scanResult.imageWidth;
      canvas.height = scanResult.imageHeight;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      // Vẽ nhẹ toàn bộ hộp text OCR nhận diện được
      ctx.lineWidth = Math.max(2, Math.round(canvas.width / 500));
      ctx.strokeStyle = 'rgba(253, 226, 138, 0.72)';
      for (const item of scanResult.ocrItems) {
        ctx.strokeRect(item.box.x, item.box.y, item.box.width, item.box.height);
      }

      // Tô nổi bật các lá bài đã khớp thành công
      ctx.lineWidth = Math.max(3, Math.round(canvas.width / 320));
      const fontSize = Math.max(16, Math.round(canvas.width / 34));
      ctx.font = `700 ${fontSize}px ui-monospace, monospace`;

      for (const match of scanResult.matchedCards) {
        const { x, y, width, height } = match.box;
        ctx.strokeStyle = '#38d39f';
        ctx.strokeRect(x - 4, y - 4, width + 8, height + 8);

        const label = `${match.code} (${match.matchedBy})`;
        const textWidth = ctx.measureText(label).width;
        const labelY = Math.max(fontSize + 8, y - 8);
        ctx.fillStyle = '#0F3D30';
        ctx.fillRect(x - 4, labelY - fontSize - 4, textWidth + 14, fontSize + 10);
        ctx.fillStyle = '#7CE2B6';
        ctx.fillText(label, x + 3, labelY);
      }
    };
    img.src = imageDataUrl;
  }, [imageDataUrl, scanResult]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            Kiểm tra vùng OCR ({scanResult.matchedCards.length} lá · {scanResult.ocrMs}ms)
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            style={{ padding: 6, color: 'var(--color-text-muted)' }}
          >
            <X size={20} />
          </button>
        </div>

        <div className="debug-canvas-wrap">
          <canvas ref={canvasRef} />
        </div>

        <div>
          <div
            style={{
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--color-text-muted)',
              marginBottom: 8,
            }}
          >
            CHỮ OCR ĐỌC ĐƯỢC ({scanResult.ocrItems.length} vùng)
          </div>
          <div className="raw-ocr-list">
            {scanResult.ocrItems.map((item, idx) => (
              <span key={`${item.text}-${idx}`} className="raw-ocr-tag">
                {item.text} ({Math.round(item.confidence * 100)}%)
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
