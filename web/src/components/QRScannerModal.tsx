'use client';

import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { X, QrCode } from 'lucide-react';

interface QRScannerModalProps {
  open: boolean;
  onClose: () => void;
  onDetected: (sessionId: string) => void;
}

export function QRScannerModal({ open, onClose, onDetected }: QRScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let animId = 0;
    let cancelled = false;

    async function startCamera() {
      try {
        setError(null);
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment' },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        const tick = () => {
          if (cancelled) return;
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = jsQR(imageData.data, imageData.width, imageData.height);
              if (code?.data) {
                const raw = code.data.trim();
                let sessionId = raw;
                try {
                  const parsed = JSON.parse(raw) as { session_id?: string; sessionId?: string };
                  if (parsed.session_id) sessionId = parsed.session_id;
                  else if (parsed.sessionId) sessionId = parsed.sessionId;
                } catch {
                  if (raw.startsWith('nusuk-scan-')) {
                    sessionId = raw.replace(/^nusuk-scan-/, '');
                  }
                }
                onDetected(sessionId);
                onClose();
                return;
              }
            }
          }
          animId = requestAnimationFrame(tick);
        };

        animId = requestAnimationFrame(tick);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Camera permission denied');
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      cancelAnimationFrame(animId);
      if (stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [open, onClose, onDetected]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-2xl bg-[#0B1F3A] border border-[#C9A227]/60 text-white overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-2 font-semibold">
            <QrCode className="w-5 h-5 text-[#C9A227]" />
            <span>QR Pairing Scanner</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="relative bg-black aspect-square flex items-center justify-center">
          <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
          <canvas ref={canvasRef} className="hidden" />
          <div className="pointer-events-none absolute inset-10 border-2 border-[#C9A227] rounded-xl shadow-[0_0_0_9999px_rgba(0,0,0,0.4)]" />
        </div>
        {error && (
          <div className="p-3 bg-red-900/60 text-red-100 text-xs text-center">{error}</div>
        )}
      </div>
    </div>
  );
}
