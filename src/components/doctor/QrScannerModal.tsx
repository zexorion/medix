"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { CameraIcon } from "@/components/icons";

interface QrScannerModalProps {
  open: boolean;
  onClose: () => void;
  onScan: (decodedText: string) => void;
}

type BarcodeDetectorResult = { rawValue?: string };
type BarcodeDetectorInstance = {
  detect: (source: ImageBitmapSource) => Promise<BarcodeDetectorResult[]>;
};
type BarcodeDetectorConstructor = new (opts: { formats: string[] }) => BarcodeDetectorInstance;

export function QrScannerModal({ open, onClose, onScan }: QrScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const scannedRef = useRef(false);

  const [cameraState, setCameraState] = useState<"starting" | "active" | "error">("starting");
  const [errorMsg, setErrorMsg] = useState("");
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleDetected = useCallback(
    (value: string) => {
      if (scannedRef.current) return;
      const trimmed = value.trim();
      if (!trimmed) return;
      scannedRef.current = true;
      stopCamera();
      onScan(trimmed);
    },
    [onScan, stopCamera]
  );

  useEffect(() => {
    if (!open) {
      stopCamera();
      return;
    }

    let cancelled = false;
    scannedRef.current = false;
    setCameraState("starting");
    setErrorMsg("");

    async function startCamera() {
      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraState("error");
        setErrorMsg("المتصفح لا يدعم تشغيل الكاميرا مباشرة. يمكنك رفع صورة QR أو إدخال الكود يدوياً.");
        return;
      }

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facingMode }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        if (cancelled) return;
        setCameraState("active");

        const DetectorCtor = (
          window as unknown as { BarcodeDetector?: BarcodeDetectorConstructor }
        ).BarcodeDetector;
        const detector = DetectorCtor ? new DetectorCtor({ formats: ["qr_code"] }) : null;

        let lastScanAt = 0;

        const scanFrame = async (now: number) => {
          if (cancelled || scannedRef.current) return;
          if (now - lastScanAt >= 120 && video.readyState >= HTMLMediaElement.HAVE_ENOUGH_DATA) {
            lastScanAt = now;
            const width = video.videoWidth;
            const height = video.videoHeight;

            if (width > 0 && height > 0) {
              if (detector) {
                try {
                  const codes = await detector.detect(video);
                  const hit = codes.find((c) => c.rawValue?.trim());
                  if (hit?.rawValue) {
                    handleDetected(hit.rawValue);
                    return;
                  }
                } catch {
                  // Fall through to jsQR
                }
              }

              const canvas = canvasRef.current;
              if (canvas) {
                if (canvas.width !== width || canvas.height !== height) {
                  canvas.width = width;
                  canvas.height = height;
                }
                const ctx = canvas.getContext("2d", { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(video, 0, 0, width, height);
                  const imageData = ctx.getImageData(0, 0, width, height);
                  const result = jsQR(imageData.data, width, height, {
                    inversionAttempts: "attemptBoth",
                  });
                  if (result?.data) {
                    handleDetected(result.data);
                    return;
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanFrame);
        };

        rafRef.current = requestAnimationFrame(scanFrame);
      } catch (err) {
        if (cancelled) return;
        setCameraState("error");
        const name = err instanceof Error ? err.name : "";
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setErrorMsg("تم رفض صلاحية الكاميرا. اسمح بالوصول للكاميرا من إعدادات المتصفح أو ارفع صورة QR.");
        } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
          setErrorMsg("لم يتم العثور على كاميرا متصلة بهذا الجهاز. يمكنك رفع صورة QR بدلاً من ذلك.");
        } else {
          setErrorMsg("تعذر تشغيل الكاميرا. تأكد من عدم استخدامها في تطبيق آخر أو ارفع صورة QR.");
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [open, facingMode, handleDetected, stopCamera]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMsg("");
    try {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        setErrorMsg("تعذر قراءة الصورة.");
        return;
      }
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      const result = jsQR(imageData.data, bitmap.width, bitmap.height, {
        inversionAttempts: "attemptBoth",
      });
      if (result?.data) {
        handleDetected(result.data);
      } else {
        setErrorMsg("لم يتم العثور على رمز QR صالح داخل الصورة.");
      }
    } catch {
      setErrorMsg("تعذر معالجة الصورة المرفوعة.");
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="qr-scanner-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-signal-tint text-signal-strong">
              <CameraIcon className="h-5 w-5" />
            </span>
            <div>
              <h3 id="qr-scanner-title" className="text-base font-extrabold text-ink">
                مسح رمز QR بالكاميرا
              </h3>
              <p className="text-xs text-muted">وجّه الكاميرا نحو رمز QR الظاهر في تطبيق المريض</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="إغلاق الماسح"
            className="rounded-lg px-2.5 py-1 text-sm font-bold text-muted hover:bg-field"
          >
            ✕
          </button>
        </div>

        <div className="relative mt-4 overflow-hidden rounded-2xl border border-line bg-black aspect-[4/3]">
          <video
            ref={videoRef}
            playsInline
            muted
            className="h-full w-full object-cover"
          />
          <canvas ref={canvasRef} className="hidden" />

          {cameraState === "active" && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-48 w-48 rounded-2xl border-2 border-spark shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]" />
            </div>
          )}

          {cameraState === "starting" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/75 text-white">
              <div className="h-7 w-7 animate-spin rounded-full border-2 border-white/30 border-t-spark" />
              <span className="text-xs font-bold">جاري تشغيل الكاميرا...</span>
            </div>
          )}

          {cameraState === "error" && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-bg-soft p-5 text-center">
              <CameraIcon className="mb-2 h-9 w-9 text-muted" />
              <p className="text-xs font-bold leading-relaxed text-danger">{errorMsg}</p>
            </div>
          )}
        </div>

        {cameraState === "active" && errorMsg && (
          <p role="alert" className="mt-2.5 rounded-xl bg-red-50 px-3 py-2 text-xs font-bold text-danger">
            {errorMsg}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFacingMode((m) => (m === "environment" ? "user" : "environment"))}
            className="min-h-[42px] flex-1 rounded-xl border border-line bg-field px-3 py-2 text-xs font-bold text-ink hover:bg-signal-tint"
          >
            تبديل الكاميرا
          </button>

          <label className="min-h-[42px] flex-1 cursor-pointer rounded-xl border border-line bg-surface px-3 py-2 text-center text-xs font-bold text-ink hover:bg-field flex items-center justify-center">
            رفع صورة QR
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            className="min-h-[42px] rounded-xl bg-ink px-4 py-2 text-xs font-bold text-white hover:bg-body"
          >
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
