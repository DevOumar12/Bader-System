'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronRight,
  ChevronLeft,
  Upload,
  X,
  Camera,
  Sparkles,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { parseTd3MrzLines } from '@/lib/mrz';
import { runLocalPassportOcr } from '@/lib/passport-ocr';
import { transliterateNameToArabic } from '@/lib/transliterate';
import type { MrzParsedResult } from '@/lib/types';

function PassportScanIllustration({ state }: { state: 'ready' | 'scanning' | 'done' }) {
  return (
    <div className="relative flex items-center justify-center w-64 h-64 mx-auto select-none">
      {/* Soft circular halo */}
      <div
        className={`w-56 h-56 rounded-full transition-colors duration-500 ${
          state === 'done' ? 'bg-emerald-50' : 'bg-[#EEF3F7]'
        }`}
      />

      <svg
        viewBox="0 0 240 240"
        fill="none"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        {/* Background Open Passport Page */}
        <rect
          x="64"
          y="36"
          width="112"
          height="136"
          rx="10"
          fill="#FFFFFF"
          stroke="#1E293B"
          strokeWidth="2.4"
        />
        {/* Passport lines behind phone */}
        <rect x="76" y="54" width="32" height="40" rx="4" fill="#E2E8F0" />
        <line x1="118" y1="62" x2="162" y2="62" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
        <line x1="118" y1="74" x2="156" y2="74" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
        <line x1="118" y1="86" x2="148" y2="86" stroke="#CBD5E1" strokeWidth="3" strokeLinecap="round" />
        <line x1="76" y1="146" x2="164" y2="146" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />
        <line x1="76" y1="154" x2="158" y2="154" stroke="#CBD5E1" strokeWidth="2.5" strokeLinecap="round" />

        {/* Hand + Sleeve */}
        <path
          d="M72 178 C64 155, 68 130, 82 122 L82 186 Z"
          fill="#DFC7B7"
        />
        <path
          d="M156 122 C168 122, 174 134, 168 144 C174 150, 172 162, 162 166 C166 174, 160 184, 148 188 L120 218 L72 204 L82 174 Z"
          fill="#DFC7B7"
        />
        <path
          d="M52 212 L88 192 L126 226 L108 240 L48 240 Z"
          fill="#0B497D"
        />
        <path
          d="M58 208 L92 189 L98 196 L64 215 Z"
          fill="#CBD5E1"
        />

        {/* Smartphone Frame */}
        <rect
          x="84"
          y="64"
          width="72"
          height="126"
          rx="12"
          fill="#FFFFFF"
          stroke="#0F172A"
          strokeWidth="3.2"
        />
        {/* Top notch */}
        <rect x="108" y="70" width="24" height="4" rx="2" fill="#0F172A" />

        {state === 'done' ? (
          <>
            {/* Success Checkmark Circle (matches mockup #1) */}
            <circle cx="120" cy="126" r="21" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.4" />
            <path
              d="M111 126.5 L117.5 133 L130 119.5"
              stroke="#059669"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        ) : (
          <>
            {/* Mini Passport Inside Phone Screen (matches mockup #2) */}
            <rect x="93" y="102" width="54" height="42" rx="4" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="1.2" />
            <rect x="97" y="108" width="14" height="18" rx="2" fill="#CBD5E1" />
            <circle cx="104" cy="114" r="3" fill="#94A3B8" />
            <path d="M99 124 C100 120, 108 120, 109 124" fill="#94A3B8" />
            <line x1="116" y1="112" x2="142" y2="112" stroke="#94A3B8" strokeWidth="2" strokeLinecap="round" />
            <line x1="116" y1="119" x2="138" y2="119" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
            <line x1="116" y1="126" x2="134" y2="126" stroke="#CBD5E1" strokeWidth="2" strokeLinecap="round" />
            <line x1="97" y1="136" x2="142" y2="136" stroke="#94A3B8" strokeWidth="1.6" strokeLinecap="round" />

            {/* Corner Green Scan Brackets */}
            <path d="M91 108 V100 H99" stroke="#10B981" strokeWidth="2" strokeLinecap="round" />
            <path d="M149 108 V100 H141" stroke="#10B981" strokeWidth="2" strokeLinecap="round" />
            <path d="M91 138 V146 H99" stroke="#10B981" strokeWidth="2" strokeLinecap="round" />
            <path d="M149 138 V146 H141" stroke="#10B981" strokeWidth="2" strokeLinecap="round" />

            {/* Scanning beam when active */}
            {state === 'scanning' && (
              <line
                x1="93"
                y1="123"
                x2="147"
                y2="123"
                stroke="#E6A23C"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
            )}
          </>
        )}
      </svg>
    </div>
  );
}

export default function ScanScreenPage() {
  const router = useRouter();
  const { lang, dir } = useLanguage();
  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;

  const [cameraOpen, setCameraOpen] = useState(false);
  const [scanState, setScanState] = useState<'ready' | 'scanning' | 'done'>('ready');
  const [statusLabel, setStatusLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const compressImageDataUrl = (dataUrl: string, maxWidth = 1600): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  };

  const finishAndNavigate = (parsed: MrzParsedResult, previewDataUrl?: string) => {
    const payload = {
      parsed: {
        ...parsed,
        firstNameAr: parsed.firstNameAr || transliterateNameToArabic(parsed.firstName),
        lastNameAr: parsed.lastNameAr || transliterateNameToArabic(parsed.lastName),
      },
      previewUrl: previewDataUrl || null,
      scannedAt: Date.now(),
    };
    try {
      window.sessionStorage.setItem('abk_last_scan_result', JSON.stringify(payload));
    } catch {
      // If image is too big for sessionStorage, store parsed data without image
      window.sessionStorage.setItem(
        'abk_last_scan_result',
        JSON.stringify({ parsed: payload.parsed, previewUrl: null, scannedAt: Date.now() })
      );
    }

    setScanState('done');
    setStatusLabel(lang === 'ar' ? 'تمت القراءة بنجاح!' : 'Lecture réussie !');

    setTimeout(() => {
      router.push('/scan/result');
    }, 650);
  };

  const processImage = async (rawDataUrl: string) => {
    setErrorMsg(null);
    setScanState('scanning');
    setStatusLabel(
      lang === 'ar' ? 'جاري قراءة صفحة الجواز والاسم بالعربية...' : 'Lecture du passeport en cours...'
    );

    const dataUrl = await compressImageDataUrl(rawDataUrl);

    // 1. Primary: Vision AI endpoint
    try {
      const res = await fetch('/api/mrz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType: 'image/jpeg' }),
      });

      if (res.ok) {
        const json = (await res.json()) as { result?: MrzParsedResult };
        if (json.result) {
          finishAndNavigate(json.result, dataUrl);
          return;
        }
      }
    } catch {
      // Fall through to local OCR
    }

    // 2. Offline local fallback (MRZ + Arabic VIZ)
    try {
      const parsed = await runLocalPassportOcr(dataUrl, (stage) => {
        setStatusLabel(
          stage === 'arabic'
            ? lang === 'ar'
              ? 'جاري قراءة الاسم باللغة العربية...'
              : 'Lecture du nom en arabe...'
            : lang === 'ar'
              ? 'جاري قراءة بيانات الجواز...'
              : 'Analyse du passeport...'
        );
      });

      if (parsed) {
        finishAndNavigate(parsed, dataUrl);
      } else {
        setScanState('ready');
        setErrorMsg(
          lang === 'ar'
            ? 'تعذّر قراءة الجواز بوضوح. يرجى إعادة التصوير بإضاءة جيدة وبدون انعكاس.'
            : 'Impossible de lire le passeport clairement. Veuillez réessayer avec un bon éclairage.'
        );
      }
    } catch (err) {
      setScanState('ready');
      setErrorMsg(err instanceof Error ? err.message : 'OCR failed');
    }
  };

  const startLiveCamera = async () => {
    try {
      setErrorMsg(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : lang === 'ar'
            ? 'تعذّر فتح الكاميرا.'
            : 'Impossible d’accéder à la caméra.'
      );
    }
  };

  const stopLiveCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const captureCameraFrame = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    stopLiveCamera();
    processImage(dataUrl);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const loadSamplePassport = () => {
    const sampleL1 = 'P<MRTBRAHIM<<OUMAR<<<<<<<<<<<<<<<<<<<<<<<<<<';
    const sampleL2 = 'B029925486MRT0201025M3008188<<<<<<<<<<<<<<02';
    const parsed = parseTd3MrzLines(sampleL1, sampleL2, 'manual');
    finishAndNavigate({
      ...parsed,
      firstNameAr: 'عمار',
      lastNameAr: 'ابراهيم',
      arabicSource: 'passport_printed',
    });
  };

  const activeStep = scanState === 'ready' ? 1 : scanState === 'scanning' ? 2 : 3;

  // Full-screen Camera Viewfinder overlay
  if (cameraOpen) {
    return (
      <div className="fixed inset-0 z-50 bg-black flex flex-col justify-between">
        <video
          ref={videoRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover"
        />

        {/* Top bar */}
        <div className="relative z-10 flex items-center justify-between px-5 pt-6">
          <button
            type="button"
            onClick={stopLiveCamera}
            className="w-10 h-10 rounded-full bg-black/55 backdrop-blur-md text-white flex items-center justify-center"
            aria-label="Close camera"
          >
            <X className="w-5 h-5" />
          </button>
          <span className="px-3.5 py-1.5 rounded-full bg-black/55 backdrop-blur-md text-white text-xs font-bold">
            {lang === 'ar' ? 'ضع صفحة الجواز داخل الإطار' : 'Alignez le passeport dans le cadre'}
          </span>
          <div className="w-10" />
        </div>

        {/* Center Mauritanian Passport Alignment Frame */}
        <div className="relative z-10 px-5 flex-1 flex items-center justify-center pointer-events-none">
          <div className="w-full max-w-md aspect-[1.42/1] border-2 border-emerald-400 rounded-2xl bg-emerald-400/5 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] flex flex-col justify-between p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="w-16 h-20 border border-dashed border-white/70 rounded-lg bg-black/25 flex items-center justify-center text-[10px] text-white/90">
                {lang === 'ar' ? 'صورة' : 'Photo'}
              </div>
              <div className="w-28 border border-emerald-300 rounded-lg bg-emerald-500/20 px-2 py-1 text-right">
                <div className="text-[10px] font-bold text-emerald-200">الاسم العائلي</div>
                <div className="text-[10px] font-bold text-emerald-200">الاسم الشخصي</div>
              </div>
            </div>
            <div className="h-9 border border-dashed border-[#E6A23C] rounded-lg bg-black/35 flex items-center justify-center">
              <span className="text-[10px] font-mono text-[#E6A23C]">P&lt;MRT... MRZ</span>
            </div>
          </div>
        </div>

        {/* Bottom Shutter Bar */}
        <div className="relative z-10 pb-10 pt-4 flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => {
              stopLiveCamera();
              fileInputRef.current?.click();
            }}
            className="w-12 h-12 rounded-full bg-white/15 backdrop-blur-md text-white flex items-center justify-center"
            aria-label="Upload photo"
          >
            <Upload className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={captureCameraFrame}
            className="w-20 h-20 rounded-full bg-white p-1.5 shadow-2xl active:scale-95 transition"
            aria-label="Take photo"
          >
            <span className="w-full h-full rounded-full border-4 border-[#0B497D] bg-white flex items-center justify-center">
              <Camera className="w-7 h-7 text-[#0B497D]" />
            </span>
          </button>

          <div className="w-12" />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileUpload}
          className="hidden"
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="flex-1 w-full max-w-md mx-auto px-6 pt-6 pb-8 flex flex-col justify-between">
        {/* Top Section: Back Arrow + Minimal Stepper (01 | 02 | 03) + Title */}
        <div className="space-y-6">
          <div>
            <Link
              href="/"
              className="inline-flex items-center justify-center w-9 h-9 -ms-2 rounded-full hover:bg-slate-100 text-[#0F172A] transition"
              aria-label="Back"
            >
              <BackChevron className="w-6 h-6" strokeWidth={2.3} />
            </Link>

            {/* Step Indicator 01 | 02 | 03 (exact match to mockup) */}
            <div className="mt-4 grid grid-cols-3 gap-3">
              {[1, 2, 3].map((step) => {
                const isActive = step <= activeStep;
                return (
                  <div key={step} className="space-y-1.5">
                    <div
                      className={`text-xs font-bold tabular-nums ${
                        isActive ? 'text-[#0B497D]' : 'text-slate-300'
                      }`}
                    >
                      0{step}
                    </div>
                    <div
                      className={`h-[2.5px] rounded-full transition-colors ${
                        isActive ? 'bg-[#0B497D]' : 'bg-slate-200'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Heading + Clear Instruction */}
          <div className="space-y-2 pt-2">
            <h1 className="text-[28px] font-black text-[#0F172A] leading-tight tracking-tight">
              {scanState === 'done'
                ? lang === 'ar'
                  ? 'تمت قراءة الجواز'
                  : 'Passeport scanné'
                : lang === 'ar'
                  ? 'امسح جواز السفر'
                  : 'Scanner le passeport'}
            </h1>
            <p className="text-sm text-slate-500 leading-relaxed">
              {scanState === 'scanning'
                ? statusLabel
                : scanState === 'done'
                  ? lang === 'ar'
                    ? 'جاري فتح صفحة البيانات المقروءة...'
                    : 'Ouverture des données extraites...'
                  : lang === 'ar'
                    ? 'افتح صفحة الصورة في جواز السفر وقم بمحاذاة المعلومات داخل الإطار لقراءة الاسم بالعربية وكافة البيانات.'
                    : 'Ouvrez la page photo du passeport et alignez les informations dans le cadre.'}
            </p>
          </div>
        </div>

        {/* Center Illustration */}
        <div className="my-6 flex flex-col items-center justify-center">
          <PassportScanIllustration state={scanState} />

          {scanState === 'scanning' && (
            <div className="mt-3 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#EEF5FC] text-[#0B497D] text-xs font-bold">
              <Loader2 className="w-4 h-4 animate-spin text-[#E6A23C]" />
              <span>{statusLabel}</span>
            </div>
          )}

          {errorMsg && (
            <div className="mt-4 w-full flex items-start gap-2 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-[#C81650] text-xs font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Bottom Primary CTA (exact match to mockup's full-width dark button) */}
        <div className="space-y-3">
          <button
            type="button"
            disabled={scanState !== 'ready'}
            onClick={startLiveCamera}
            className="w-full h-14 rounded-2xl bg-[#0B497D] hover:bg-[#0E5691] active:scale-[0.99] text-white font-extrabold text-base shadow-[0_10px_26px_rgba(11,73,125,0.22)] transition disabled:opacity-50"
          >
            {lang === 'ar' ? 'ابدأ المسح' : 'Commencer le scan'}
          </button>

          <div className="flex items-center justify-between gap-2 pt-1">
            <button
              type="button"
              disabled={scanState !== 'ready'}
              onClick={() => fileInputRef.current?.click()}
              className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-[#0B497D] transition disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5 text-[#E6A23C]" />
              <span>{lang === 'ar' ? 'رفع صورة / واتساب' : 'Importer une photo'}</span>
            </button>

            <button
              type="button"
              disabled={scanState !== 'ready'}
              onClick={loadSamplePassport}
              className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 rounded-xl border border-dashed border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-500 transition disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E6A23C]" />
              <span>{lang === 'ar' ? 'تجربة' : 'Démo'}</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </div>
      </div>
    </div>
  );
}
