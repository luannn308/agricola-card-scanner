import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Camera, FileText, HelpCircle, ImagePlus, Wheat, X, Zap, ZapOff } from 'lucide-react';
import { OCR_MODEL_PRESETS, type OcrModelPresetId } from '../ocr/modelCache';
import {
  computeCoverCropRegion,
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

export const ScannerView = forwardRef<ScannerViewHandle, ScannerViewProps>(function ScannerView(
  { presetId, isScanning, onChangePreset, onScanningChange, onScanComplete },
  ref,
) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const viewfinderRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'ready' | 'unavailable'>('starting');
  const [cameraError, setCameraError] = useState<string>('');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [shutterFlash, setShutterFlash] = useState(false);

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

  // Khởi tạo / nạp model OCR offline sẵn trong nền để bấm chụp là xử lý ngay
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

  // Mở camera sau độ phân giải cao (Full HD), không chạy OCR ngầm để máy mát và mượt 60fps
  useEffect(() => {
    let active = true;

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraState('unavailable');
        setCameraError(
          'Trình duyệt cần HTTPS để bật camera trực tiếp. Bạn vẫn có thể chọn ảnh chụp lá bài để tra ngay.',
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
            : 'Không tìm thấy camera trên thiết bị này. Bạn có thể chọn ảnh chụp bài để tra ngay.';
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

  const runScanOnCanvas = useCallback(
    async (canvas: HTMLCanvasElement) => {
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
            'Chưa đọc được mã bài nào. Bấm icon trang giấy góc trên để kiểm tra ảnh vừa chụp hoặc chụp lại gần hơn.',
          );
          return;
        }

        vibrateLight(40);
        onScanComplete(snapshot);
      } catch (err) {
        setScanNotice(
          err instanceof Error ? `Lỗi xử lý ảnh: ${err.message}` : 'Quá trình đọc ảnh xảy ra lỗi.',
        );
      } finally {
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

    // Hiệu ứng nháy màn trập nhẹ để người dùng biết đã chụp xong và có thể hạ tay ngay
    vibrateLight(20);
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 140);

    const viewfinder = viewfinderRef.current;
    const cropRegion = viewfinder
      ? computeCoverCropRegion(
          video.getBoundingClientRect(),
          viewfinder.getBoundingClientRect(),
          video.videoWidth,
          video.videoHeight,
        )
      : undefined;

    const canvas = prepareCanvasFromImageSource(video, 1600, cropRegion);
    await runScanOnCanvas(canvas);
  }, [cameraState, isScanning, runScanOnCanvas, vibrateLight]);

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
      await runScanOnCanvas(canvas);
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
            title="Xem ảnh vừa chụp và vùng OCR đã đọc"
            aria-label="Xem vùng đã quét"
          >
            <FileText size={19} />
          </button>

          <button
            type="button"
            className="icon-circle-btn"
            onClick={() => fileInputRef.current?.click()}
            title="Chọn ảnh chụp bài từ thư viện"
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
        <div
          className="camera-stage"
          onClick={() => {
            if (cameraState === 'ready' && !isScanning) {
              void captureFromCamera();
            }
          }}
        >
          <video
            ref={videoRef}
            className="camera-video"
            playsInline
            muted
            autoPlay
            style={{ opacity: cameraState === 'ready' ? 1 : 0 }}
          />
          {shutterFlash && <div className="shutter-flash" aria-hidden="true" />}

          {cameraState === 'unavailable' && (
            <div className="camera-fallback" onClick={(e) => e.stopPropagation()}>
              <Camera size={38} color="var(--color-scan-mint)" />
              <p className="camera-fallback-title">Chế độ chụp từ thư viện ảnh</p>
              <p className="camera-fallback-desc">{cameraError}</p>
              <button
                type="button"
                className="upload-cta-btn"
                onClick={() => fileInputRef.current?.click()}
                disabled={isScanning}
              >
                <ImagePlus size={18} />
                <span>Chọn ảnh lá bài để đọc</span>
              </button>
            </div>
          )}

          <div ref={viewfinderRef} className="viewfinder-wrap" aria-hidden="true">
            <span className="vf-corner vf-corner--tl" />
            <span className="vf-corner vf-corner--tr" />
            <span className="vf-corner vf-corner--bl" />
            <span className="vf-corner vf-corner--br" />
          </div>

          <div className="scanner-hud" onClick={(e) => e.stopPropagation()}>
            <div className="scanner-status-row">
              <span className={`status-dot ${!engineReady ? 'status-dot--loading' : ''}`} />
              <span>
                {isScanning
                  ? 'Đang đọc mã thẻ...'
                  : !engineReady
                    ? 'Đang chuẩn bị bộ đọc'
                    : 'Sẵn sàng chụp'}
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
                  'Căn 1 lá hoặc xếp 7 lá vào khung rồi bấm nút CHỤP (hoặc chạm màn hình).'}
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
              <h3 className="modal-title">Mẹo chụp 7 lá &amp; Cài đặt OCR Offline</h3>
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
              <strong>Mẹo chụp đạt 7/7 lá ngay phát đầu:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                <li>Xếp 7 lá dọc thành 1 cột (lộ rõ dòng tên tiếng Anh &amp; mã góc phải).</li>
                <li>Giữ yên 1 nhịp cho camera lấy nét rồi bấm nút CHỤP ở giữa.</li>
                <li>Nghiêng nhẹ bài tránh bóng đèn trần phản chiếu trên bọc sleeve.</li>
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
