import * as ort from 'onnxruntime-web';
import { getDefaultWebExecutionProviders, PaddleOcrService } from 'ppu-paddle-ocr/web';
import type { OcrTextItem } from './cardMatcher';
import { loadModelBuffers, type OcrModelPresetId } from './modelCache';

export type WorkerRequest =
  | {
      type: 'init';
      requestId: number;
      presetId: OcrModelPresetId;
      wasmBaseUrl: string;
    }
  | {
      type: 'recognize';
      requestId: number;
      imageBuffer: ArrayBuffer;
      maxSideLength?: number | 'auto';
    };

export type WorkerResponse =
  | {
      type: 'progress';
      requestId: number;
      percent: number;
      message: string;
    }
  | {
      type: 'init_done';
      requestId: number;
      presetId: OcrModelPresetId;
      fromCache: boolean;
      initMs: number;
      providers: string[];
    }
  | {
      type: 'recognize_done';
      requestId: number;
      items: OcrTextItem[];
      rawText: string;
      elapsedMs: number;
    }
  | {
      type: 'error';
      requestId: number;
      message: string;
    };

let ocrService: PaddleOcrService | null = null;
let currentPreset: OcrModelPresetId | null = null;

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;

  try {
    if (msg.type === 'init') {
      const t0 = performance.now();

      // Trỏ đường dẫn WASM về thư mục nội bộ của app để chạy offline 100%
      ort.env.wasm.wasmPaths = msg.wasmBaseUrl;
      if (!self.crossOriginIsolated) {
        ort.env.wasm.numThreads = 1;
      }

      if (ocrService && currentPreset === msg.presetId) {
        const rawProviders = await getDefaultWebExecutionProviders();
        const providerNames = (rawProviders ?? []).map((p) =>
          typeof p === 'string' ? p : p.name,
        );
        const doneMsg: WorkerResponse = {
          type: 'init_done',
          requestId: msg.requestId,
          presetId: msg.presetId,
          fromCache: true,
          initMs: Math.round(performance.now() - t0),
          providers: providerNames,
        };
        self.postMessage(doneMsg);
        return;
      }

      if (ocrService) {
        await ocrService.destroy();
        ocrService = null;
      }

      const buffers = await loadModelBuffers(msg.presetId, (percent, message) => {
        const progressMsg: WorkerResponse = {
          type: 'progress',
          requestId: msg.requestId,
          percent,
          message,
        };
        self.postMessage(progressMsg);
      });

      const progressInit: WorkerResponse = {
        type: 'progress',
        requestId: msg.requestId,
        percent: 96,
        message: 'Đang khởi tạo ONNX Runtime trên thiết bị...',
      };
      self.postMessage(progressInit);

      const providers = await getDefaultWebExecutionProviders();
      const providerNames = (providers ?? []).map((p) =>
        typeof p === 'string' ? p : p.name,
      );

      ocrService = new PaddleOcrService({
        model: {
          detection: buffers.detection,
          recognition: buffers.recognition,
          charactersDictionary: buffers.charactersDictionary,
        },
        detection: {
          maxSideLength: 1280,
          minimumAreaThreshold: 14,
          paddingVertical: 0.4,
          paddingHorizontal: 0.55,
        },
        recognition: {
          charactersDictionary: [],
          strategy: 'cross-line',
          minimumConfidence: 0.42,
          spaceRecovery: true,
          mainThreadYieldMs: 0,
          recBatchSize: 12,
        },
        session: {
          executionProviders: providers,
          graphOptimizationLevel: 'all',
        },
      });

      await ocrService.initialize();
      currentPreset = msg.presetId;

      const doneMsg: WorkerResponse = {
        type: 'init_done',
        requestId: msg.requestId,
        presetId: msg.presetId,
        fromCache: buffers.fromCache,
        initMs: Math.round(performance.now() - t0),
        providers: providerNames,
      };
      self.postMessage(doneMsg);
      return;
    }

    if (msg.type === 'recognize') {
      if (!ocrService) {
        throw new Error('Engine OCR chưa được khởi tạo.');
      }

      const t0 = performance.now();
      const result = await ocrService.recognize(msg.imageBuffer, {
        flatten: true,
        noCache: true,
        strategy: 'cross-line',
        minimumConfidence: 0.42,
        spaceRecovery: true,
      });

      const items: OcrTextItem[] = result.results.map((r) => ({
        text: r.text,
        confidence: r.confidence,
        box: r.box,
      }));

      const doneMsg: WorkerResponse = {
        type: 'recognize_done',
        requestId: msg.requestId,
        items,
        rawText: result.text,
        elapsedMs: Math.round(performance.now() - t0),
      };
      self.postMessage(doneMsg);
    }
  } catch (error) {
    const errMsg: WorkerResponse = {
      type: 'error',
      requestId: msg.requestId,
      message: error instanceof Error ? error.message : String(error),
    };
    self.postMessage(errMsg);
  }
};
