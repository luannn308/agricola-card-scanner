import { matchCardsFromOcrItems, type MatchedCardItem, type OcrTextItem } from './cardMatcher';
import { DEFAULT_OCR_PRESET, type OcrModelPresetId } from './modelCache';
import type { WorkerRequest, WorkerResponse } from './ocr.worker';

export interface OcrInitResult {
  presetId: OcrModelPresetId;
  fromCache: boolean;
  initMs: number;
  providers: string[];
}

export interface ScanPipelineResult {
  matchedCards: MatchedCardItem[];
  ocrItems: OcrTextItem[];
  rawText: string;
  ocrMs: number;
  totalMs: number;
  imageWidth: number;
  imageHeight: number;
}

interface PendingRequest {
  resolve: (value: WorkerResponse) => void;
  reject: (reason?: unknown) => void;
  onProgress?: (percent: number, message: string) => void;
}

class OcrEngineClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending = new Map<number, PendingRequest>();
  private initializedPreset: OcrModelPresetId | null = null;
  private initPromise: Promise<OcrInitResult> | null = null;

  private ensureWorker(): Worker {
    if (!this.worker) {
      this.worker = new Worker(new URL('./ocr.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const msg = event.data;
        const req = this.pending.get(msg.requestId);
        if (!req) return;

        if (msg.type === 'progress') {
          req.onProgress?.(msg.percent, msg.message);
          return;
        }

        this.pending.delete(msg.requestId);
        if (msg.type === 'error') {
          req.reject(new Error(msg.message));
        } else {
          req.resolve(msg);
        }
      };

      this.worker.onerror = (err) => {
        for (const [, req] of this.pending) {
          req.reject(new Error(err.message || 'Lỗi Web Worker OCR'));
        }
        this.pending.clear();
      };
    }
    return this.worker;
  }

  async initialize(
    presetId: OcrModelPresetId = DEFAULT_OCR_PRESET,
    onProgress?: (percent: number, message: string) => void,
  ): Promise<OcrInitResult> {
    if (this.initializedPreset === presetId && this.initPromise) {
      return this.initPromise;
    }

    const wasmBaseUrl = new URL(`${import.meta.env.BASE_URL}ort/`, window.location.origin).href;
    const worker = this.ensureWorker();
    const requestId = this.nextRequestId++;

    const promise = new Promise<OcrInitResult>((resolve, reject) => {
      this.pending.set(requestId, {
        onProgress,
        resolve: (res) => {
          if (res.type === 'init_done') {
            this.initializedPreset = res.presetId;
            resolve({
              presetId: res.presetId,
              fromCache: res.fromCache,
              initMs: res.initMs,
              providers: res.providers,
            });
          }
        },
        reject: (err) => {
          this.initPromise = null;
          this.initializedPreset = null;
          reject(err);
        },
      });
    });

    this.initPromise = promise;
    const payload: WorkerRequest = {
      type: 'init',
      requestId,
      presetId,
      wasmBaseUrl,
    };
    worker.postMessage(payload);
    return promise;
  }

  async scanCanvas(
    sourceCanvas: HTMLCanvasElement,
    presetId: OcrModelPresetId = DEFAULT_OCR_PRESET,
    onProgress?: (percent: number, message: string) => void,
  ): Promise<ScanPipelineResult> {
    const tTotalStart = performance.now();
    await this.initialize(presetId, onProgress);

    const blob = await new Promise<Blob>((resolve, reject) => {
      sourceCanvas.toBlob(
        (b) => {
          if (b) resolve(b);
          else reject(new Error('Không thể xuất dữ liệu ảnh từ canvas'));
        },
        'image/jpeg',
        0.92,
      );
    });

    const imageBuffer = await blob.arrayBuffer();
    const worker = this.ensureWorker();
    const requestId = this.nextRequestId++;

    const response = await new Promise<WorkerResponse>((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      const payload: WorkerRequest = {
        type: 'recognize',
        requestId,
        imageBuffer,
      };
      worker.postMessage(payload, [imageBuffer]);
    });

    if (response.type !== 'recognize_done') {
      throw new Error('Phản hồi OCR không hợp lệ');
    }

    const matchedCards = matchCardsFromOcrItems(response.items);
    const totalMs = Math.round(performance.now() - tTotalStart);

    return {
      matchedCards,
      ocrItems: response.items,
      rawText: response.rawText,
      ocrMs: response.elapsedMs,
      totalMs,
      imageWidth: sourceCanvas.width,
      imageHeight: sourceCanvas.height,
    };
  }
}

export const ocrClient = new OcrEngineClient();

/**
 * Chuẩn hóa kích thước ảnh trước khi đưa vào OCR:
 * Giữ đủ độ nét cho mã bài nhỏ (maxSide ~1600px khi chụp/upload, ~1080px khi quét live)
 * mà không gây tràn RAM trên iPhone Safari.
 */
export function prepareCanvasFromImageSource(
  source: HTMLVideoElement | HTMLImageElement | ImageBitmap,
  maxSide: number,
  cropRegion?: { x: number; y: number; width: number; height: number },
): HTMLCanvasElement {
  const srcWidth =
    source instanceof HTMLVideoElement ? source.videoWidth : source.width;
  const srcHeight =
    source instanceof HTMLVideoElement ? source.videoHeight : source.height;

  const sx = cropRegion ? Math.max(0, Math.round(cropRegion.x)) : 0;
  const sy = cropRegion ? Math.max(0, Math.round(cropRegion.y)) : 0;
  const sw = cropRegion
    ? Math.min(srcWidth - sx, Math.round(cropRegion.width))
    : srcWidth;
  const sh = cropRegion
    ? Math.min(srcHeight - sy, Math.round(cropRegion.height))
    : srcHeight;

  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const targetWidth = Math.max(1, Math.round(sw * scale));
  const targetHeight = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Không thể tạo 2D canvas context');
  }

  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
  return canvas;
}
