import { V5_EN_MOBILE_INT8_MODEL, V5_EN_MOBILE_MODEL, V6_TINY_MODEL } from 'ppu-paddle-ocr/web';

export type OcrModelPresetId = 'v6-tiny' | 'v5-en-int8' | 'v5-en-mobile';

export interface OcrModelPresetInfo {
  id: OcrModelPresetId;
  label: string;
  sizeLabel: string;
  description: string;
  urls: {
    detection: string;
    recognition: string;
    charactersDictionary: string;
  };
}

export const OCR_MODEL_PRESETS: Record<OcrModelPresetId, OcrModelPresetInfo> = {
  'v6-tiny': {
    id: 'v6-tiny',
    label: 'PP-OCRv6 Tiny (Mặc định — Siêu nhanh)',
    sizeLabel: '~6 MB',
    description: 'Nhẹ nhất, quét 7 lá dưới 1 giây, tải nhanh và lưu cache offline.',
    urls: V6_TINY_MODEL,
  },
  'v5-en-int8': {
    id: 'v5-en-int8',
    label: 'PP-OCRv5 EN INT8 (Chuyên tiếng Anh)',
    sizeLabel: '~9 MB',
    description: 'Từ điển chỉ gồm tiếng Anh & số, ổn định cao khi chữ mã nhỏ.',
    urls: V5_EN_MOBILE_INT8_MODEL,
  },
  'v5-en-mobile': {
    id: 'v5-en-mobile',
    label: 'PP-OCRv5 EN FP32 (Độ nét cao)',
    sizeLabel: '~12 MB',
    description: 'Chuyên tiếng Anh độ chính xác cao khi nền tranh tối hoặc bọc bài hơi lóa.',
    urls: V5_EN_MOBILE_MODEL,
  },
};

export const DEFAULT_OCR_PRESET: OcrModelPresetId = 'v6-tiny';

const CACHE_NAME = 'agricola-ocr-models-v1';

async function fetchWithCache(
  url: string,
  onChunk?: (loadedBytes: number, totalBytes: number) => void,
): Promise<{ buffer: ArrayBuffer; fromCache: boolean }> {
  const hasCacheApi = typeof caches !== 'undefined';
  if (hasCacheApi) {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        const buffer = await cached.arrayBuffer();
        onChunk?.(buffer.byteLength, buffer.byteLength);
        return { buffer, fromCache: true };
      }
    } catch {
      // Fall back to direct network fetch when Cache API is restricted
    }
  }

  const response = await fetch(url, { referrerPolicy: 'no-referrer' });
  if (!response.ok) {
    throw new Error(`Không thể tải model OCR (${response.status}): ${url}`);
  }

  const totalBytes = Number(response.headers.get('content-length') ?? 0);
  if (!response.body || totalBytes === 0) {
    const buffer = await response.arrayBuffer();
    onChunk?.(buffer.byteLength, buffer.byteLength);
    if (hasCacheApi) {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(url, new Response(buffer.slice(0)));
      } catch {
        // Ignore storage quota errors
      }
    }
    return { buffer, fromCache: false };
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let loadedBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loadedBytes += value.byteLength;
    onChunk?.(loadedBytes, totalBytes);
  }

  const merged = new Uint8Array(loadedBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const buffer = merged.buffer;
  if (hasCacheApi) {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(url, new Response(buffer.slice(0)));
    } catch {
      // Ignore storage quota errors
    }
  }

  return { buffer, fromCache: false };
}

export interface LoadedModelBuffers {
  detection: ArrayBuffer;
  recognition: ArrayBuffer;
  charactersDictionary: ArrayBuffer;
  fromCache: boolean;
}

export async function loadModelBuffers(
  presetId: OcrModelPresetId,
  onProgress?: (percent: number, message: string) => void,
): Promise<LoadedModelBuffers> {
  const preset = OCR_MODEL_PRESETS[presetId];
  const totals = [0, 0, 0];
  const loaded = [0, 0, 0];

  const report = () => {
    const totalSum = totals.reduce((a, b) => a + b, 0);
    const loadedSum = loaded.reduce((a, b) => a + b, 0);
    const percent = totalSum > 0 ? Math.min(95, Math.round((loadedSum / totalSum) * 95)) : 20;
    const mbLoaded = (loadedSum / (1024 * 1024)).toFixed(1);
    const mbTotal = totalSum > 0 ? (totalSum / (1024 * 1024)).toFixed(1) : '?';
    onProgress?.(percent, `Đang tải model offline (${mbLoaded}/${mbTotal} MB)...`);
  };

  onProgress?.(5, `Đang kiểm tra bộ nhớ đệm (${preset.label})...`);

  const [det, rec, dict] = await Promise.all([
    fetchWithCache(preset.urls.detection, (l, t) => {
      loaded[0] = l;
      totals[0] = t;
      report();
    }),
    fetchWithCache(preset.urls.recognition, (l, t) => {
      loaded[1] = l;
      totals[1] = t;
      report();
    }),
    fetchWithCache(preset.urls.charactersDictionary, (l, t) => {
      loaded[2] = l;
      totals[2] = t;
      report();
    }),
  ]);

  return {
    detection: det.buffer,
    recognition: rec.buffer,
    charactersDictionary: dict.buffer,
    fromCache: det.fromCache && rec.fromCache && dict.fromCache,
  };
}
