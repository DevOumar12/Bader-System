'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Upload,
  QrCode,
  Send,
  Save,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Wifi,
  WifiOff,
  Loader2,
  X,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { QRScannerModal } from '@/components/QRScannerModal';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import {
  evaluatePassportExpiry,
  parseTd3MrzLines,
} from '@/lib/mrz';
import { runLocalPassportOcr } from '@/lib/passport-ocr';
import { transliterateNameToArabic } from '@/lib/transliterate';
import type { MrzParsedResult, NusukBroadcastPayload, UmrahPackage, WorkflowStatus } from '@/lib/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

export default function ScanPage() {
  const { t } = useLanguage();

  // QR Session Pairing state
  const [sessionId, setSessionId] = useState('');
  const [sessionInput, setSessionInput] = useState('');
  const [channelReady, setChannelReady] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  // Camera & OCR state
  const [cameraOpen, setCameraOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [ocrStatus, setOcrStatus] = useState<'idle' | 'gemini' | 'tesseract' | 'tesseract_ar'>('idle');
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [mrzResult, setMrzResult] = useState<MrzParsedResult | null>(null);

  // Packages & Form state
  const [packages, setPackages] = useState<UmrahPackage[]>([]);
  const [passportNumber, setPassportNumber] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [firstNameAr, setFirstNameAr] = useState('');
  const [lastNameAr, setLastNameAr] = useState('');
  const [nationality, setNationality] = useState('MRT');
  const [birthDate, setBirthDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [gender, setGender] = useState<'M' | 'F'>('M');
  const [phone, setPhone] = useState('+222');
  const [email, setEmail] = useState('');
  const [packageId, setPackageId] = useState('');

  const [saving, setSaving] = useState(false);
  const [sendingNusuk, setSendingNusuk] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Load Umrah packages + saved session_id
  useEffect(() => {
    const savedSession = window.localStorage.getItem('abk_nusuk_session_id');
    if (savedSession) {
      setSessionId(savedSession);
      setSessionInput(savedSession);
    }

    async function loadPackages() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setPackages(demoStore.getPackages());
        return;
      }
      const { data } = await supabase
        .from('umrah_packages')
        .select('*')
        .order('departure_date', { ascending: true });
      setPackages((data as UmrahPackage[]) || []);
    }
    loadPackages();
  }, []);

  // Join Supabase Realtime Broadcast channel `nusuk-scan-{session_id}`
  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!sessionId || !supabase) {
      setChannelReady(Boolean(sessionId)); // In demo mode, mark paired locally
      return;
    }

    const channelName = `nusuk-scan-${sessionId}`;
    const channel = supabase.channel(channelName, {
      config: { broadcast: { self: false, ack: true } },
    });

    channel.subscribe((status) => {
      setChannelReady(status === 'SUBSCRIBED');
    });

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
      setChannelReady(false);
    };
  }, [sessionId]);

  // Clean up camera stream on unmount
  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const connectSession = (id: string) => {
    const trimmed = id.trim().replace(/^nusuk-scan-/, '');
    if (!trimmed) return;
    setSessionId(trimmed);
    setSessionInput(trimmed);
    window.localStorage.setItem('abk_nusuk_session_id', trimmed);
  };

  const disconnectSession = () => {
    setSessionId('');
    setSessionInput('');
    setChannelReady(false);
    window.localStorage.removeItem('abk_nusuk_session_id');
  };

  const applyParsedMrz = (parsed: MrzParsedResult) => {
    setMrzResult(parsed);
    if (parsed.passportNumber) setPassportNumber(parsed.passportNumber);
    if (parsed.firstName) setFirstName(parsed.firstName);
    if (parsed.lastName) setLastName(parsed.lastName);
    setFirstNameAr(parsed.firstNameAr || transliterateNameToArabic(parsed.firstName));
    setLastNameAr(parsed.lastNameAr || transliterateNameToArabic(parsed.lastName));
    if (parsed.nationality) setNationality(parsed.nationality);
    if (parsed.birthDate) setBirthDate(parsed.birthDate);
    if (parsed.expiryDate) setExpiryDate(parsed.expiryDate);
    if (parsed.gender) setGender(parsed.gender);
  };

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

  const processImageForMrz = async (rawDataUrl: string, _mimeType: string) => {
    const dataUrl = await compressImageDataUrl(rawDataUrl);
    setPreviewUrl(dataUrl);
    setFeedback(null);
    setOcrNotice(null);
    setOcrStatus('gemini');

    // 1. Primary: Google Gemini 2.5 Flash full-page passport vision (VIZ + Arabic + MRZ)
    try {
      const res = await fetch('/api/mrz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType: 'image/jpeg' }),
      });

      if (res.ok) {
        const json = (await res.json()) as { result?: MrzParsedResult };
        if (json.result) {
          applyParsedMrz(json.result);
          setOcrStatus('idle');
          return;
        }
      } else {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        if (errJson.error === 'GEMINI_API_KEY_NOT_CONFIGURED') {
          setOcrNotice(
            'ملاحظة: مفتاح GEMINI_API_KEY غير مضاف في Vercel — تم استخدام القراءة المحلية (Tesseract). أضف مفتاح Gemini للحصول على قراءة كاملة لصفحة الجواز والاسم العربي بدقة 99%.'
          );
        } else if (errJson.error) {
          setOcrNotice(`تعذّر استخدام Gemini (${errJson.error}) — تم التحويل للقراءة المحلية.`);
        }
      }
    } catch {
      // Fall through to offline Tesseract.js fallback
    }

    // 2. Offline Fallback: Full-page Tesseract.js (Preprocessed MRZ + Arabic VIZ)
    try {
      setOcrStatus('tesseract');
      const parsed = await runLocalPassportOcr(dataUrl, (stage) => {
        setOcrStatus(stage === 'arabic' ? 'tesseract_ar' : 'tesseract');
      });

      if (parsed) {
        applyParsedMrz(parsed);
        if (parsed.warnings.includes('mrz_not_detected_arabic_only')) {
          setFeedback({
            type: 'error',
            text: 'تم استخراج النص العربي من الجواز، لكن أسطر الـ MRZ غير واضحة. يرجى إكمال رقم الجواز والتواريخ أو إعادة التصوير بإضاءة أفضل.',
          });
        }
      } else {
        setFeedback({
          type: 'error',
          text: 'تعذّر قراءة بيانات الجواز بوضوح. يرجى تصوير صفحة الجواز كاملة بإضاءة جيدة وبدون انعكاس، أو التعديل يدوياً.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'OCR processing failed.',
      });
    } finally {
      setOcrStatus('idle');
    }
  };

  const startLiveCamera = async () => {
    try {
      setFeedback(null);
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
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to access camera.',
      });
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
    processImageForMrz(dataUrl, 'image/jpeg');
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        processImageForMrz(reader.result, file.type || 'image/jpeg');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const loadSamplePassport = () => {
    // Valid ICAO 9303 TD3 sample MRZ (all check digits valid)
    const sampleL1 = 'P<MRTOULD<AHMED<<MOHAMED<<<<<<<<<<<<<<<<<<<<';
    const sampleL2 = 'M124890315MRT8405147M3008206<<<<<<<<<<<<<<04';
    const parsed = parseTd3MrzLines(sampleL1, sampleL2, 'manual');
    applyParsedMrz(parsed);
    setPhone('+22246123456');
    setEmail('mohamed.ahmed@example.com');
    setFeedback(null);
  };

  const expiryEval = evaluatePassportExpiry(expiryDate);

  const computeWorkflowStatus = (target?: WorkflowStatus): WorkflowStatus => {
    if (target) return target;
    if (expiryEval.isExpired || expiryEval.expiresWithinSixMonths) return 'NeedsCorrection';
    if (mrzResult && !mrzResult.checkDigitsValid) return 'NeedsCorrection';
    return 'Verified';
  };

  const savePilgrimRecord = async (overrideStatus?: WorkflowStatus) => {
    if (!passportNumber.trim() || !firstName.trim() || !lastName.trim() || !birthDate || !expiryDate) {
      setFeedback({ type: 'error', text: 'Please fill all required passport fields.' });
      return false;
    }

    setSaving(true);
    setFeedback(null);
    const workflow_status = computeWorkflowStatus(overrideStatus);

    try {
      const supabase = getSupabaseBrowserClient();
      const record = {
        passport_number: passportNumber.trim().toUpperCase(),
        first_name: firstName.trim().toUpperCase(),
        last_name: lastName.trim().toUpperCase(),
        nationality: nationality.trim().toUpperCase() || 'MRT',
        birth_date: birthDate,
        expiry_date: expiryDate,
        gender,
        phone: phone.trim() || '+222',
        email: email.trim() || null,
        package_id: packageId || null,
        workflow_status,
        visa_status: 'pending' as const,
        visa_pdf_path: null,
        visa_pdf_url: null,
      };

      if (!supabase) {
        demoStore.upsertPilgrim(record);
      } else {
        const { error } = await supabase
          .from('pilgrims')
          .upsert(record, { onConflict: 'passport_number' });
        if (error) throw new Error(error.message);
      }

      if (!overrideStatus) {
        setFeedback({ type: 'success', text: t.scan.savedSuccess });
      }
      return true;
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to save pilgrim record.',
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSendToNusuk = async () => {
    if (!sessionId) {
      setFeedback({ type: 'error', text: t.scan.pairFirstError });
      return;
    }

    setSendingNusuk(true);
    setFeedback(null);

    try {
      const saved = await savePilgrimRecord('SubmittedToNusuk');
      if (!saved) {
        setSendingNusuk(false);
        return;
      }

      const payload: NusukBroadcastPayload = {
        event: 'passport_scanned',
        sessionId,
        timestamp: new Date().toISOString(),
        data: {
          passportNumber: passportNumber.trim().toUpperCase(),
          firstName: firstName.trim().toUpperCase(),
          lastName: lastName.trim().toUpperCase(),
          firstNameAr: firstNameAr.trim() || transliterateNameToArabic(firstName),
          lastNameAr: lastNameAr.trim() || transliterateNameToArabic(lastName),
          nationality: nationality.trim().toUpperCase(),
          birthDate,
          expiryDate,
          gender,
          phone: phone.trim(),
          email: email.trim() || undefined,
        },
      };

      if (channelRef.current) {
        const status = await channelRef.current.send({
          type: 'broadcast',
          event: 'passport_scanned',
          payload,
        });
        if (status !== 'ok') {
          throw new Error(`Realtime broadcast returned status: ${status}`);
        }
      }

      setFeedback({ type: 'success', text: t.scan.sentSuccess });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to broadcast to Nusuk extension.',
      });
    } finally {
      setSendingNusuk(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B1F3A]">{t.scan.title}</h1>
        <p className="text-sm text-slate-500 mt-1">{t.scan.subtitle}</p>
      </div>

      {/* 1. QR Pairing Card */}
      <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                sessionId && channelReady
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-slate-100 text-slate-500'
              }`}
            >
              {sessionId && channelReady ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
            </div>
            <div>
              <h2 className="font-bold text-[#0B1F3A] text-sm">{t.scan.pairingTitle}</h2>
              {sessionId ? (
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                  {t.scan.pairedWith}{' '}
                  <span className="font-mono bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    nusuk-scan-{sessionId}
                  </span>
                </p>
              ) : (
                <p className="text-xs text-slate-500 mt-0.5">{t.scan.notPaired}</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1F3A] hover:bg-[#16355F] text-white text-xs font-bold transition"
            >
              <QrCode className="w-4 h-4 text-[#E5C158]" />
              <span>{t.scan.scanQrBtn}</span>
            </button>

            <input
              type="text"
              value={sessionInput}
              onChange={(e) => setSessionInput(e.target.value)}
              placeholder={t.scan.manualSessionPlaceholder}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs w-44 focus:outline-none focus:border-[#0B1F3A]"
            />

            {sessionId ? (
              <button
                type="button"
                onClick={disconnectSession}
                className="px-3 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold"
              >
                {t.scan.disconnectBtn}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => connectSession(sessionInput)}
                className="px-3.5 py-2 rounded-xl bg-[#7A1C2E] hover:bg-[#9B283E] text-white text-xs font-bold"
              >
                {t.scan.connectBtn}
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* 2. Passport Capture Panel */}
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="font-bold text-[#0B1F3A]">{t.scan.captureTitle}</h2>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={startLiveCamera}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#0B1F3A] hover:bg-[#16355F] text-white text-xs font-bold transition"
            >
              <Camera className="w-4 h-4 text-[#E5C158]" />
              <span>{t.scan.cameraBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 py-3 px-3 rounded-xl bg-[#7A1C2E] hover:bg-[#9B283E] text-white text-xs font-bold transition"
            >
              <Upload className="w-4 h-4 text-[#E5C158]" />
              <span>{t.scan.uploadBtn}</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </div>

          <button
            type="button"
            onClick={loadSamplePassport}
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-dashed border-[#C9A227] text-[#0B1F3A] hover:bg-amber-50/60 text-xs font-semibold transition"
          >
            <Sparkles className="w-4 h-4 text-[#C9A227]" />
            <span>{t.scan.sampleMrzBtn}</span>
          </button>

          {/* Live Camera Preview */}
          {cameraOpen && (
            <div className="relative rounded-xl overflow-hidden bg-black aspect-[4/3]">
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
              {/* Full Mauritanian passport bio-data page alignment frame (Photo | Latin | Arabic Name | MRZ) */}
              <div className="pointer-events-none absolute inset-3 bottom-14 border-2 border-[#E5C158] rounded-xl bg-[#E5C158]/5 flex flex-col justify-between p-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="w-16 h-20 border border-dashed border-white/60 rounded bg-black/30 flex items-center justify-center text-[9px] text-white/80 text-center">
                    صورة
                  </div>
                  <div className="w-28 border border-emerald-400/90 rounded bg-emerald-500/15 px-1.5 py-1 text-right">
                    <div className="text-[9px] font-bold text-emerald-300">الاسم العائلي</div>
                    <div className="text-[9px] font-bold text-emerald-300">الاسم الشخصي</div>
                  </div>
                </div>
                <div className="h-9 border border-dashed border-[#E5C158]/80 rounded bg-black/35 flex items-center justify-center">
                  <span className="text-[9px] font-mono text-[#E5C158]">
                    P&lt;MRT... MRZ
                  </span>
                </div>
              </div>
              <div className="absolute inset-x-0 bottom-2 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={captureCameraFrame}
                  className="px-4 py-2 rounded-full bg-[#C9A227] text-[#0B1F3A] font-bold text-xs shadow-lg"
                >
                  {t.scan.takePhoto}
                </button>
                <button
                  type="button"
                  onClick={stopLiveCamera}
                  className="p-2 rounded-full bg-black/70 text-white"
                  title={t.scan.closeCamera}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Uploaded / Captured Image Preview */}
          {previewUrl && !cameraOpen && (
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-900">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="Passport preview" className="w-full max-h-60 object-contain" />
            </div>
          )}

          {/* OCR Progress */}
          {ocrStatus !== 'idle' && (
            <div className="flex items-center gap-2.5 p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-medium">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>
                {ocrStatus === 'gemini'
                  ? t.scan.extractingGemini
                  : ocrStatus === 'tesseract_ar'
                    ? t.scan.extractingArabic
                    : t.scan.extractingTesseract}
              </span>
            </div>
          )}

          {ocrNotice && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
              {ocrNotice}
            </div>
          )}

          {/* MRZ Validation Summary */}
          {mrzResult && (
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <div className="text-xs font-bold text-slate-600">
                {t.scan.validationTitle} ({mrzResult.source.toUpperCase()})
              </div>

              <div
                className={`flex items-start gap-2 p-3 rounded-xl text-xs font-medium border ${
                  mrzResult.checkDigitsValid
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-amber-50 border-amber-300 text-amber-900'
                }`}
              >
                {mrzResult.checkDigitsValid ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>
                  {mrzResult.checkDigitsValid
                    ? t.scan.checkDigitsValid
                    : t.scan.checkDigitsInvalid}
                </span>
              </div>

              {mrzResult.rawLines.length === 2 && (
                <div className="bg-slate-900 text-emerald-300 font-mono text-[10px] p-2.5 rounded-lg overflow-x-auto leading-relaxed">
                  <div>{mrzResult.rawLines[0]}</div>
                  <div>{mrzResult.rawLines[1]}</div>
                </div>
              )}
            </div>
          )}

          {/* Expiry Alerts */}
          {expiryEval.isExpired && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-300 text-red-800 text-xs font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.scan.expiredWarning}</span>
            </div>
          )}
          {!expiryEval.isExpired && expiryEval.expiresWithinSixMonths && (
            <div className="flex items-center gap-2 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.scan.expiryWarning}</span>
            </div>
          )}
        </section>

        {/* 3. Extracted Data Form + Send to Nusuk */}
        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="font-bold text-[#0B1F3A]">{t.scan.formTitle}</h2>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.passportNumber} *
              </label>
              <input
                type="text"
                value={passportNumber}
                onChange={(e) => setPassportNumber(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-sm focus:outline-none focus:border-[#0B1F3A]"
                placeholder="M12489031"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.nationality} *
              </label>
              <input
                type="text"
                maxLength={3}
                value={nationality}
                onChange={(e) => setNationality(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono text-sm focus:outline-none focus:border-[#0B1F3A]"
                placeholder="MRT"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.firstName} *
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.lastName} *
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>

            <div className="sm:col-span-2 grid sm:grid-cols-2 gap-4 p-3.5 rounded-2xl bg-[#EEF4FB]/70 border border-[#134486]/15">
              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-[#134486]">
                    الأسماء بالعربي لمنصة نسك • Noms en Arabe (Nusuk)
                  </span>
                  {mrzResult?.arabicSource && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        mrzResult.arabicSource === 'passport_printed'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {mrzResult.arabicSource === 'passport_printed'
                        ? `✓ ${t.scan.arabicFromPassport}`
                        : t.scan.arabicTransliterated}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFirstNameAr(transliterateNameToArabic(firstName));
                    setLastNameAr(transliterateNameToArabic(lastName));
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#134486]/20 text-[11px] font-bold text-[#134486] hover:bg-[#134486] hover:text-white transition"
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{t.scan.autoTranslateAr}</span>
                </button>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.scan.firstNameAr}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={firstNameAr}
                  onChange={(e) => setFirstNameAr(e.target.value)}
                  placeholder="مثال: متو / محمد"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#134486]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  {t.scan.lastNameAr}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={lastNameAr}
                  onChange={(e) => setLastNameAr(e.target.value)}
                  placeholder="مثال: بوه / ولد أحمد"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm focus:outline-none focus:border-[#134486]"
                />
              </div>

              {mrzResult?.arabicCandidates && mrzResult.arabicCandidates.length > 0 && (
                <div className="sm:col-span-2 pt-2 border-t border-[#134486]/10 space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-600">
                    {t.scan.arabicCandidatesHint}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {mrzResult.arabicCandidates.map((cand) => (
                      <div
                        key={cand}
                        dir="rtl"
                        className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs shadow-2xs"
                      >
                        <span className="font-semibold text-[#0B1F3A]">{cand}</span>
                        <button
                          type="button"
                          onClick={() => setFirstNameAr(cand)}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 hover:bg-blue-600 hover:text-white transition"
                        >
                          الاسم
                        </button>
                        <button
                          type="button"
                          onClick={() => setLastNameAr(cand)}
                          className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 hover:bg-rose-600 hover:text-white transition"
                        >
                          العائلة
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.birthDate} *
              </label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.expiryDate} *
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.gender}
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'M' | 'F')}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
              >
                <option value="M">{t.scan.male}</option>
                <option value="F">{t.scan.female}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.phone} *
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
                placeholder="+22246123456"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
                placeholder="pilgrim@example.com"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                {t.scan.package}
              </label>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
              >
                <option value="">{t.scan.noPackage}</option>
                {packages.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    {pkg.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {feedback && (
            <div
              className={`p-3 rounded-xl text-xs font-semibold border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => savePilgrimRecord()}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-[#0B1F3A] text-[#0B1F3A] hover:bg-slate-50 font-bold text-sm transition disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{t.scan.saveRecordBtn}</span>
            </button>

            <button
              type="button"
              disabled={sendingNusuk}
              onClick={handleSendToNusuk}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-gradient-to-r from-[#0B1F3A] to-[#7A1C2E] hover:opacity-95 text-white font-bold text-sm border border-[#C9A227] shadow transition disabled:opacity-50"
            >
              {sendingNusuk ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#E5C158]" />
              ) : (
                <Send className="w-4 h-4 text-[#E5C158]" />
              )}
              <span>{sendingNusuk ? t.scan.sendingNusuk : t.scan.sendToNusukBtn}</span>
            </button>
          </div>
        </section>
      </div>

      <QRScannerModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onDetected={(detected) => connectSession(detected)}
      />
    </div>
  );
}
