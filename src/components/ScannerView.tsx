import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Camera, FileText, HelpCircle, ImagePlus, Wheat, X, Zap, ZapOff } from 'lucide-react';
import type { MatchedCardItem } from '../ocr/cardMatcher';
import { OCR_MODEL_PRESETS, type OcrModelPresetId } from '../ocr/modelCache';
import {
  ocrClient,
  prepareCanvasFromImageSource,
  type OcrInitResult,
} from '../ocr/ocrClient';
import { ScannedTextModal, type ScanSnapshot } from './ScannedTextModal';

export interface ScannerViewHandle {
  triggerCapture: () => void;
}

interface ScannerViewProps {
  presetId: OcrModelPresetId;
  isScanning: boolean;
  onChangePreset: (preset: OcrModelPresetId) => void;
  onScanningChange: (busy: boolean) => void;
  onScanComplete: (snapshot: ScanSnapshot) => void;
}

const INSTANT_OPEN_CARD_COUNT = 7;

export const ScannerView = forwardRef<ScannerViewHandle, ScannerViewProps>(function ScannerView(
  { presetId, isScanning, onChangePreset, onScanningChange, onScanComplete },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const manualScanRef = useRef(false);
  const completedRef = useRef(false);

  const [cameraState, setCameraState] = useState<'starting' | 'ready' | 'unavailable'>('starting');
  const [cameraError, setCameraError] = useState<string>('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);

  const [engineMeta, setEngineMeta] = useState<OcrInitResult | null>(null);
  const [loadProgress, setLoadProgress] = useState<{
    presetId: OcrModelPresetId;
    percent: number;
    message: string;
  }>({
    presetId,
    percent: 5,
    message: `Đang nạp ${OCR_MODEL_PRESETS[presetId].label}...`,
  });
  const [scanNotice, setScanNotice] = useState<string | null>(null);
  const [lockingCodes, setLockingCodes] = useState<string[]>([]);
  const [lastSnapshot, setLastSnapshot] = useState<ScanSnapshot | null>(null);
  const [showRawTextModal, setShowRawTextModal] = useState(false);
  const [showHelpModal, setShowHelpModal] = useState(false);

  const engineReady = engineMeta?.presetId === presetId;
  const loadPercent = loadProgress.presetId === presetId ? loadProgress.percent : 5;
  const loadMessage =
    loadProgress.presetId === presetId
      ? loadProgress.message
      : `Đang nạp ${OCR_MODEL_PRESETS[presetId].label}...`;

  const vibrateLight = useCallback((ms: number) => {
    if (
      typeof navigator.vibrate === 'function' &&
      (!('userActivation' in navigator) || navigator.userActivation.hasBeenActive)
    ) {
      navigator.vibrate(ms);
    }
  }, []);

  // Khởi tạo / nạp model OCR offline ngay khi mở màn quét
  useEffect(() => {
    let cancelled = false;

    ocrClient
      .initialize(presetId, (percent, message) => {
        if (!cancelled) {
          setLoadProgress({ presetId, percent, message });
        }
      })
      .then((meta) => {
        if (!cancelled) {
          setEngineMeta(meta);
          setLoadProgress({
            presetId,
            percent: 100,
            message: meta.fromCache
              ? `Sẵn sàng Offline (${meta.initMs}ms)`
              : `Đã tải & lưu Offline (${meta.initMs}ms)`,
          });
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadProgress({
            presetId,
            percent: 0,
            message:
              err instanceof Error ? `Lỗi nạp OCR: ${err.message}` : 'Không thể nạp engine OCR',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [presetId]);

  // Mở camera sau với độ phân giải cao (Full HD để đọc sắc nét mã A095)
  useEffect(() => {
    let active = true;

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('unavailable');
        setCameraError(
          'Trình duyệt cần HTTPS để bật camera trực tiếp. Bạn vẫn có thể chọn ảnh chụp lá bài để quét ngay.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });

        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {});
        }

        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getCapabilities === 'function') {
          const caps = track.getCapabilities() as MediaTrackCapabilities & { torch?: boolean };
          setTorchSupported(Boolean(caps.torch));
        }
        setCameraState('ready');
      } catch (err) {
        if (!active) return;
        setCameraState('unavailable');
        const reason =
          err instanceof Error && err.name === 'NotAllowedError'
            ? 'Bạn chưa cấp quyền Camera. Hãy cấp quyền hoặc chọn ảnh chụp bài bên dưới.'
            : 'Không tìm thấy camera trên thiết bị này. Bạn có thể chọn ảnh chụp bài để quét ngay.';
        setCameraError(reason);
      }
    }

    startCamera();

    return () => {
      active = false;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, []);

  // Tự động quét liên tục ngay khi mở camera — không cần bấm nút chụp
  useEffect(() => {
    if (cameraState !== 'ready' || !engineReady || showHelpModal || showRawTextModal) return;

    let cancelled = false;
    completedRef.current = false;

    const accumulated = new Map<string, MatchedCardItem>();
    let lastValidSnapshot: ScanSnapshot | null = null;
    let emptyStreak = 0;

    const finishWithAccumulated = () => {
      if (cancelled || completedRef.current || accumulated.size === 0 || !lastValidSnapshot) return;
      completedRef.current = true;
      vibrateLight(40);
      const mergedCards = Array.from(accumulated.values());
      onScanComplete({
        canvas: lastValidSnapshot.canvas,
        result: {
          ...lastValidSnapshot.result,
          matchedCards: mergedCards,
        },
      });
    };

    const runLoop = async () => {
      // Đợi nhẹ 250ms để camera lấy nét khung đầu tiên
      await new Promise((r) => window.setTimeout(r, 250));

      while (!cancelled && !completedRef.current) {
        const video = videoRef.current;
        if (!video || video.videoWidth === 0 || manualScanRef.current) {
          await new Promise((r) => window.setTimeout(r, 200));
          continue;
        }

        try {
          const canvas = prepareCanvasFromImageSource(video, 1280);
          const result = await ocrClient.scanCanvas(canvas, presetId);

          if (cancelled || completedRef.current || manualScanRef.current) break;

          const currentSnapshot: ScanSnapshot = { result, canvas };
          setLastSnapshot(currentSnapshot);

          if (result.matchedCards.length > 0) {
            emptyStreak = 0;
            lastValidSnapshot = currentSnapshot;

            let addedNew = false;
            for (const card of result.matchedCards) {
              if (!accumulated.has(card.code)) {
                addedNew = true;
              }
              accumulated.set(card.code, card);
            }

            setLockingCodes(Array.from(accumulated.keys()));

            // Đủ 7 lá trở lên -> mở kết quả ngay lập tức!
            // Hoặc frame thứ 2 liên tiếp không xuất hiện thêm lá mới (đã khóa đủ số lá trong khung) -> mở ngay!
            if (accumulated.size >= INSTANT_OPEN_CARD_COUNT || !addedNew) {
              finishWithAccumulated();
              break;
            }

            vibrateLight(18);
          } else {
            emptyStreak += 1;
            if (emptyStreak >= 2 && accumulated.size > 0) {
              accumulated.clear();
              lastValidSnapshot = null;
              setLockingCodes([]);
            }
          }
        } catch {
          // Bỏ qua lỗi frame đơn lẻ và tiếp tục quét tự động
        }

        await new Promise((r) => window.setTimeout(r, 150));
      }
    };

    void runLoop();

    return () => {
      cancelled = true;
      setLockingCodes([]);
    };
  }, [cameraState, engineReady, onScanComplete, presetId, showHelpModal, showRawTextModal, vibrateLight]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track || !torchSupported) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const runManualScanOnCanvas = useCallback(
    async (canvas: HTMLCanvasElement) => {
      manualScanRef.current = true;
      onScanningChange(true);
      setScanNotice(null);

      try {
        const result = await ocrClient.scanCanvas(canvas, presetId, (percent, message) => {
          setLoadProgress({ presetId, percent, message });
        });
        const snapshot: ScanSnapshot = { result, canvas };
        setLastSnapshot(snapshot);

        if (result.matchedCards.length === 0) {
          setScanNotice(
            'Không tìm thấy mã bài Agricola nào. Thử đưa gần hơn hoặc nghiêng tránh chói đèn.',
          );
          return;
        }

        completedRef.current = true;
        vibrateLight(40);
        onScanComplete(snapshot);
      } catch (err) {
        setScanNotice(
          err instanceof Error ? `Lỗi quét: ${err.message}` : 'Quá trình quét xảy ra lỗi.',
        );
      } finally {
        manualScanRef.current = false;
        onScanningChange(false);
      }
    },
    [onScanComplete, onScanningChange, presetId, vibrateLight],
  );

  const captureFromCamera = useCallback(async () => {
    if (isScanning) return;
    const video = videoRef.current;

    if (cameraState !== 'ready' || !video || video.videoWidth === 0) {
      fileInputRef.current?.click();
      return;
    }

    const canvas = prepareCanvasFromImageSource(video, 1600);
    await runManualScanOnCanvas(canvas);
  }, [cameraState, isScanning, runManualScanOnCanvas]);

  useImperativeHandle(
    ref,
    () => ({
      triggerCapture: () => {
        void captureFromCamera();
      },
    }),
    [captureFromCamera],
  );

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const bitmap = await createImageBitmap(file);
      const canvas = prepareCanvasFromImageSource(bitmap, 1800);
      bitmap.close();
      await runManualScanOnCanvas(canvas);
    } catch (err) {
      setScanNotice(err instanceof Error ? err.message : 'Không đọc được file ảnh');
    }
  };

  return (
    <>
      <header className="app-header app-header--overlay">
        <div className="brand-mark">
          <Wheat size={24} className="brand-wheat" />
          <span>Agricola</span>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className={`icon-circle-btn ${lastSnapshot ? 'icon-circle-btn--has-data' : ''}`}
            onClick={() => setShowRawTextModal(true)}
            title="Xem vùng và chữ OCR vừa quét được"
            aria-label="Xem chữ vừa quét"
          >
            <FileText size={19} />
          </button>

          <button
            type="button"
            className="icon-circle-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Chọn ảnh chụp bài từ máy"
            aria-label="Chọn ảnh từ máy"
          >
            <ImagePlus size={19} />
          </button>

          <button
            type="button"
            className={`icon-circle-btn ${torchOn ? 'icon-circle-btn--active' : ''}`}
            onClick={toggleTorch}
            disabled={!torchSupported}
            title={torchSupported ? 'Bật/tắt đèn flash' : 'Thiết bị không hỗ trợ đèn flash'}
            aria-label="Đèn flash"
          >
            {torchOn ? <Zap size={19} /> : <ZapOff size={19} />}
          </button>

          <button
            type="button"
            className="icon-circle-btn"
            onClick={() => setShowHelpModal(true)}
            title="Hướng dẫn & Chọn Model OCR"
            aria-label="Hướng dẫn và cài đặt"
          >
            <HelpCircle size={19} />
          </button>
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        style={{ display: 'none' }}
      />

      <main className="screen-body screen-body--camera">
        <div className="camera-stage">
          <video
            ref={videoRef}
            className="camera-video"
            playsInline
            muted
            autoPlay
            style={{ opacity: cameraState === 'ready' ? 1 : 0 }}
          />
          <div className="camera-scrim" />

          {cameraState === 'unavailable' && (
            <div className="camera-fallback">
              <Camera size={38} color="var(--color-scan-mint)" />
              <p className="camera-fallback-title">Chế độ quét từ ảnh chụp</p>
              <p className="camera-fallback-desc">{cameraError}</p>
              <button
                type="button"
                className="upload-cta-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isScanning}
              >
                <ImagePlus size={18} />
                <span>Chọn ảnh lá bài để quét</span>
              </button>
            </div>
          )}

          <div className="viewfinder-wrap" aria-hidden="true">
            <span className="vf-corner vf-corner--tl" />
            <span className="vf-corner vf-corner--tr" />
            <span className="vf-corner vf-corner--bl" />
            <span className="vf-corner vf-corner--br" />
            <div
              className={`scan-laser ${
                isScanning || (cameraState === 'ready' && engineReady) ? 'scan-laser--busy' : ''
              }`}
            />
          </div>

          <div className="scanner-hud">
            <div className="scanner-status-row">
              <span className={`status-dot ${!engineReady ? 'status-dot--loading' : ''}`} />
              <span>
                {isScanning
                  ? 'Đang đọc mã thẻ...'
                  : !engineReady
                    ? 'Đang chuẩn bị bộ quét'
                    : lockingCodes.length > 0
                      ? `Đã nhận ${lockingCodes.length} thẻ...`
                      : 'Đang quét thẻ'}
              </span>
            </div>

            {!engineReady ? (
              <>
                <div className="model-progress-track">
                  <div className="model-progress-fill" style={{ width: `${loadPercent}%` }} />
                </div>
                <p className="scanner-hint">{loadMessage}</p>
              </>
            ) : (
              <p className="scanner-hint">
                {scanNotice ??
                  (lockingCodes.length > 0
                    ? `Đang khóa mã: ${lockingCodes.join(', ')}`
                    : 'Đưa một thẻ vào khung hoặc xòe bài để lộ mã của từng thẻ.')}
              </p>
            )}
          </div>
        </div>
      </main>

      {showRawTextModal && (
        <ScannedTextModal
          snapshot={lastSnapshot}
          onClose={() => setShowRawTextModal(false)}
        />
      )}

      {showHelpModal && (
        <div className="modal-backdrop" onClick={() => setShowHelpModal(false)}>
          <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">Mẹo quét 7 lá &amp; Cài đặt OCR Offline</h3>
              <button
                type="button"
                onClick={() => setShowHelpModal(false)}
                aria-label="Đóng"
                style={{ padding: 6, color: 'var(--color-text-muted)' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ fontSize: 13, lineHeight: 1.6, color: 'var(--color-text-body)' }}>
              <strong>Mẹo đạt 7/7 lá trong 1 lần quét:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                <li>Giơ camera thẳng vào 1 lá hoặc cột 7 lá xếp dọc — app tự nhận và mở ngay.</li>
                <li>Nghiêng nhẹ bài tránh bóng đèn trần phản chiếu trên bọc sleeve.</li>
                <li>
                  Nếu mã bị tối, hệ thống tự động đọc <strong>Tên tiếng Anh</strong> để suy ngược mã.
                </li>
                <li>Chạy 100% cục bộ trên trình duyệt — không gửi ảnh lên máy chủ AI.</li>
              </ul>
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
                CHỌN MODEL OCR CỤC BỘ (LƯU CACHE OFFLINE)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {(Object.keys(OCR_MODEL_PRESETS) as OcrModelPresetId[]).map((id) => {
                  const preset = OCR_MODEL_PRESETS[id];
                  const selected = id === presetId;
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`preset-option ${selected ? 'preset-option--selected' : ''}`}
                      onClick={() => {
                        onChangePreset(id);
                        setShowHelpModal(false);
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontWeight: 700,
                          fontSize: 14,
                          color: 'var(--color-text-primary)',
                        }}
                      >
                        <span>{preset.label}</span>
                        <span style={{ color: 'var(--color-forest)' }}>{preset.sizeLabel}</span>
                      </div>
                      <span style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                        {preset.description}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {engineMeta && (
              <div style={{ fontSize: 12, color: 'var(--color-text-muted)' }}>
                Trạng thái: <strong>{engineMeta.providers.join(' / ')}</strong> ·{' '}
                {engineMeta.fromCache ? 'Đang dùng bản cache offline' : 'Vừa tải & đã lưu cache'} ·{' '}
                Khởi tạo {engineMeta.initMs}ms
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
});
