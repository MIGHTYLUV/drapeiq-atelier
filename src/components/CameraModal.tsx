"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, X, AlertCircle } from "lucide-react";

interface CameraModalProps {
  open: boolean;
  onClose: () => void;
  onCapture: (file: File) => void;
}

export function CameraModal({ open, onClose, onCapture }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError(null);
    setCountdown(null);

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera access is not available in this browser.");
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "user", width: { ideal: 960 }, height: { ideal: 1280 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Could not access camera. Allow camera permission or upload a photo instead."
        );
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open]);

  function captureNow() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    // Mirror horizontally to match preview
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `mirror-capture-${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        onCapture(file);
        onClose();
      },
      "image/jpeg",
      0.9
    );
  }

  function startTimerCapture() {
    setCountdown(3);
    const timer = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev === null || prev <= 1) {
          window.clearInterval(timer);
          captureNow();
          return null;
        }
        return prev - 1;
      });
    }, 900);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Take a mirror photo"
    >
      <div className="studio-card w-full max-w-md overflow-hidden p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-2xl leading-none text-[#141311]">Mirror Camera</h3>
            <p className="mt-1 text-xs text-[#5b564e]">
              Stand back so shoulders and torso fit inside the frame.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close camera"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#e1dacd] text-[#5b564e] hover:text-[#141311] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        ) : (
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-lg border border-[#e1dacd] bg-[#141311]">
            <video
              ref={videoRef}
              playsInline
              muted
              className="h-full w-full -scale-x-100 object-cover"
            />
            {countdown !== null && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/35">
                <span className="font-display text-7xl text-white drop-shadow">{countdown}</span>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={Boolean(error) || countdown !== null}
            onClick={captureNow}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg bg-[#174034] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0f2f26] disabled:opacity-50 transition"
          >
            <Camera className="h-4 w-4" />
            Capture Now
          </button>
          <button
            type="button"
            disabled={Boolean(error) || countdown !== null}
            onClick={startTimerCapture}
            className="rounded-lg border border-[#e1dacd] bg-white px-4 py-2.5 text-xs font-semibold text-[#141311] hover:bg-[#efeae0] disabled:opacity-50 transition"
          >
            3s Timer
          </button>
        </div>
      </div>
    </div>
  );
}
