'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  Upload,
  Send,
  Save,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Wifi,
  Settings,
  Loader2,
  X,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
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
  const { t, lang, dir } = useLanguage();
  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;

  // Browser pairing state (managed in /settings, read automatically here)
  const [sessionId, setSessionId] = useState('');
  const [channelReady, setChannelReady] = useState(false);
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

  useEffect(() => {
    const savedSession = window.localStorage.getItem('abk_nusuk_session_id');
    if (savedSession) {
      setSessionId(savedSession);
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

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!sessionId || !supabase) {
      setChannelReady(Boolean(sessionId));
      return;
    }

    const channel = supabase.channel(`nusuk-scan-${sessionId}`, {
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

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const resetForm = () => {
    setPreviewUrl(null);
    setMrzResult(null);
    setOcrNotice(null);
    setFeedback(null);
    setPassportNumber('');
    setFirstName('');
    setLastName('');
    setFirstNameAr('');
    setLastNameAr('');
    setNationality('MRT');
    setBirthDate('');
    setExpiryDate('');
    setGender('M');
    setPhone('+222');
    setEmail('');
    setPackageId('');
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
        if (errJson.error && errJson.error !== 'GEMINI_API_KEY_NOT_CONFIGURED') {
          setOcrNotice(
            lang === 'ar'
              ? 'تم استخدام القراءة المحلية — يرجى مراجعة البيانات المستخرجة.'
              : 'Lecture locale utilisée — veuillez vérifier les champs.'
          );
        }
      }
    } catch {
      // Fall through to local OCR
    }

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
          text: 'تعذّر قراءة بيانات الجواز بوضوح. يرجى تصوير صفحة الجواز كاملة بإضاءة جيدة وبدون انعكاس.',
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
    const sampleL1 = 'P<MRTBRAHIM<<OUMAR<<<<<<<<<<<<<<<<<<<<<<<<<<';
    const sampleL2 = 'B029925486MRT0201025M3008188<<<<<<<<<<<<<<02';
    const parsed = parseTd3MrzLines(sampleL1, sampleL2, 'manual');
    applyParsedMrz({
      ...parsed,
      firstNameAr: 'عمار',
      lastNameAr: 'ابراهيم',
      arabicSource: 'passport_printed',
    });
    setPhone('+22246123456');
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
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'يرجى إكمال الحقول المطلوبة للجواز.' : 'Veuillez remplir tous les champs requis.',
      });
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
        const {
          data: { user: authUser },
        } = await supabase.auth.getUser();
        if (!authUser) {
          throw new Error(
            lang === 'ar'
              ? 'يرجى تسجيل الدخول بحساب الموظف أولاً لحفظ بيانات المعتمر.'
              : 'Veuillez vous connecter d’abord pour enregistrer le pèlerin.'
          );
        }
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
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'يرجى ربط المتصفح أولاً من صفحة الإعدادات في القائمة الجانبية.'
            : 'Veuillez d’abord jumeler le navigateur dans Paramètres.',
      });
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
    <div className="min-h-screen bg-white">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-5">
        {/* Clean Standalone Header */}
        <header className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-1.5 group min-w-0">
            <BackChevron
              className="w-6 h-6 text-black group-hover:text-[#0B497D] transition shrink-0"
              strokeWidth={2.5}
            />
            <h1 className="text-[22px] sm:text-2xl font-black text-black tracking-tight truncate">
              {lang === 'ar' ? 'مسح جواز السفر' : 'Scanner Passeport'}
            </h1>
          </Link>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/settings"
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-extrabold border transition ${
                sessionId && channelReady
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-[#F3F7FB] text-[#0B497D] border-slate-200 hover:bg-[#E7F0FA]'
              }`}
            >
              {sessionId && channelReady ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{lang === 'ar' ? 'متصل بنسك' : 'Nusuk Actif'}</span>
                </>
              ) : (
                <>
                  <Settings className="w-3.5 h-3.5 text-[#E6A23C]" />
                  <span>{lang === 'ar' ? 'ربط المتصفح' : 'Jumeler PC'}</span>
                </>
              )}
            </Link>

            {(previewUrl || passportNumber) && (
              <button
                type="button"
                onClick={resetForm}
                title={lang === 'ar' ? 'مسح جديد' : 'Nouveau scan'}
                className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-[#0B497D] hover:bg-slate-50 transition"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Hero Capture Card */}
        <section className="rounded-[24px] bg-gradient-to-l from-[#0B497D] via-[#0E538C] to-[#135C9B] p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(11,73,125,0.20)] space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="text-lg sm:text-xl font-black">
                {lang === 'ar' ? 'التقاط صفحة الجواز كاملة' : 'Capture complète du passeport'}
              </div>
              <p className="text-xs sm:text-sm text-blue-100/85">
                {lang === 'ar'
                  ? 'قراءة تلقائية للاسم بالعربية والإنجليزية وجميع بيانات الجواز في ثوانٍ'
                  : 'Lecture automatique du nom en arabe, latin et de toutes les données'}
              </p>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/mrt-passport.png"
              alt="Passport"
              className="hidden sm:block h-20 w-auto object-contain drop-shadow-lg shrink-0"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={startLiveCamera}
              className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#E6A23C] hover:bg-[#f0b04e] text-[#0B2540] font-extrabold text-sm shadow-md active:scale-[0.98] transition"
            >
              <Camera className="w-4 h-4" strokeWidth={2.4} />
              <span>{t.scan.cameraBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-extrabold text-sm active:scale-[0.98] transition"
            >
              <Upload className="w-4 h-4 text-[#E6A23C]" strokeWidth={2.4} />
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
            className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-blue-100 text-xs font-bold transition"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#E6A23C]" />
            <span>{t.scan.sampleMrzBtn}</span>
          </button>
        </section>

        {/* Live Camera Viewfinder */}
        {cameraOpen && (
          <div className="relative rounded-[24px] overflow-hidden bg-black aspect-[4/3] shadow-xl">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <div className="pointer-events-none absolute inset-3 bottom-16 border-2 border-[#E6A23C] rounded-2xl bg-[#E6A23C]/5 flex flex-col justify-between p-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="w-16 h-20 border border-dashed border-white/60 rounded-lg bg-black/30 flex items-center justify-center text-[10px] text-white/80">
                  صورة
                </div>
                <div className="w-28 border border-emerald-400/90 rounded-lg bg-emerald-500/15 px-2 py-1 text-right">
                  <div className="text-[10px] font-bold text-emerald-300">الاسم العائلي</div>
                  <div className="text-[10px] font-bold text-emerald-300">الاسم الشخصي</div>
                </div>
              </div>
              <div className="h-9 border border-dashed border-[#E6A23C]/80 rounded-lg bg-black/35 flex items-center justify-center">
                <span className="text-[10px] font-mono text-[#E6A23C]">P&lt;MRT... MRZ</span>
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-3 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={captureCameraFrame}
                className="px-6 py-2.5 rounded-full bg-[#E6A23C] text-[#0B2540] font-extrabold text-sm shadow-lg"
              >
                {t.scan.takePhoto}
              </button>
              <button
                type="button"
                onClick={stopLiveCamera}
                className="p-2.5 rounded-full bg-black/70 text-white"
                title={t.scan.closeCamera}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Preview & OCR Progress */}
        {previewUrl && !cameraOpen && (
          <div className="rounded-[22px] overflow-hidden border border-slate-200/80 bg-slate-950 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl} alt="Passport preview" className="w-full max-h-64 object-contain" />
          </div>
        )}

        {ocrStatus !== 'idle' && (
          <div className="flex items-center gap-2.5 p-3.5 rounded-2xl bg-[#EEF5FC] border border-[#B9D2EA] text-[#0B497D] text-xs font-bold">
            <Loader2 className="w-4 h-4 animate-spin text-[#E6A23C] shrink-0" />
            <span>
              {ocrStatus === 'gemini'
                ? lang === 'ar'
                  ? 'جاري قراءة صفحة الجواز كاملة والاسم العربي...'
                  : 'Lecture complète du passeport...'
                : ocrStatus === 'tesseract_ar'
                  ? t.scan.extractingArabic
                  : t.scan.extractingTesseract}
            </span>
          </div>
        )}

        {ocrNotice && (
          <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
            {ocrNotice}
          </div>
        )}

        {/* Validation & Expiry Alerts */}
        {mrzResult && (
          <div
            className={`flex items-center gap-2 p-3.5 rounded-2xl text-xs font-bold border ${
              mrzResult.checkDigitsValid
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            {mrzResult.checkDigitsValid ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>
              {mrzResult.checkDigitsValid ? t.scan.checkDigitsValid : t.scan.checkDigitsInvalid}
            </span>
          </div>
        )}

        {expiryEval.isExpired && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-[#C81650] text-xs font-extrabold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{t.scan.expiredWarning}</span>
          </div>
        )}
        {!expiryEval.isExpired && expiryEval.expiresWithinSixMonths && (
          <div className="flex items-center gap-2 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{t.scan.expiryWarning}</span>
          </div>
        )}

        {/* Clean Modern Extracted Data Form */}
        <section className="rounded-[24px] bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(11,73,125,0.07)] p-5 sm:p-6 space-y-5">
          <h2 className="font-black text-base text-[#0B497D]">{t.scan.formTitle}</h2>

          {/* Arabic Name Highlight Card */}
          <div className="grid sm:grid-cols-2 gap-3.5 p-4 rounded-2xl bg-[#EEF5FC]/70 border border-[#B9D2EA]/70">
            <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold text-[#0B497D]">
                  {lang === 'ar' ? 'الاسم باللغة العربية' : 'Nom en Arabe'}
                </span>
                {mrzResult?.arabicSource && (
                  <span
                    className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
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
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#B9D2EA] text-[11px] font-bold text-[#0B497D] hover:bg-[#0B497D] hover:text-white transition"
              >
                <Sparkles className="w-3 h-3 text-[#E6A23C]" />
                <span>{t.scan.autoTranslateAr}</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.firstNameAr}
              </label>
              <input
                type="text"
                dir="rtl"
                value={firstNameAr}
                onChange={(e) => setFirstNameAr(e.target.value)}
                placeholder="مثال: عمار / محمد"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#B9D2EA] bg-white text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.lastNameAr}
              </label>
              <input
                type="text"
                dir="rtl"
                value={lastNameAr}
                onChange={(e) => setLastNameAr(e.target.value)}
                placeholder="مثال: ابراهيم / ولد أحمد"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#B9D2EA] bg-white text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            {mrzResult?.arabicCandidates && mrzResult.arabicCandidates.length > 0 && (
              <div className="sm:col-span-2 pt-2 border-t border-[#B9D2EA]/50 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  {t.scan.arabicCandidatesHint}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {mrzResult.arabicCandidates.map((cand) => (
                    <div
                      key={cand}
                      dir="rtl"
                      className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg px-2 py-1 text-xs"
                    >
                      <span className="font-bold text-[#0B497D]">{cand}</span>
                      <button
                        type="button"
                        onClick={() => setFirstNameAr(cand)}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-[#0B497D] hover:bg-[#0B497D] hover:text-white transition"
                      >
                        الاسم
                      </button>
                      <button
                        type="button"
                        onClick={() => setLastNameAr(cand)}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-rose-50 text-[#C81650] hover:bg-[#C81650] hover:text-white transition"
                      >
                        العائلة
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Standard Passport Fields */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.passportNumber} *
              </label>
              <input
                type="text"
                value={passportNumber}
                onChange={(e) => setPassportNumber(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
                placeholder="B02992548"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.nationality} *
              </label>
              <input
                type="text"
                maxLength={3}
                value={nationality}
                onChange={(e) => setNationality(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
                placeholder="MRT"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.firstName} *
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.lastName} *
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.birthDate} *
              </label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.expiryDate} *
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.gender}
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'M' | 'F')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
              >
                <option value="M">{t.scan.male}</option>
                <option value="F">{t.scan.female}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.phone} *
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
                placeholder="+22246123456"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
                placeholder="pilgrim@example.com"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">
                {t.scan.package}
              </label>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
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
              className={`p-3.5 rounded-2xl text-xs font-bold border ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-[#C81650]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Bottom Primary Actions */}
          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              disabled={saving}
              onClick={() => savePilgrimRecord()}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#0B497D] hover:bg-[#135591] text-white font-extrabold text-sm shadow-sm transition disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-[#E6A23C]" />}
              <span>{t.scan.saveRecordBtn}</span>
            </button>

            <button
              type="button"
              disabled={sendingNusuk}
              onClick={handleSendToNusuk}
              className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#C81650] hover:bg-[#AE1245] text-white font-extrabold text-sm shadow-[0_8px_20px_rgba(200,22,80,0.24)] transition disabled:opacity-50"
            >
              {sendingNusuk ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              <span>{sendingNusuk ? t.scan.sendingNusuk : t.scan.sendToNusukBtn}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
