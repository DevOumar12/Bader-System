'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  ChevronLeft,
  QrCode,
  Wifi,
  WifiOff,
  Languages,
  LogOut,
  LogIn,
  UserCheck,
  CheckCircle2,
  Chrome,
  FileText,
  Stamp,
  Upload,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { useAuth } from '@/components/AuthProvider';
import { QRScannerModal } from '@/components/QRScannerModal';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  brandingAssets,
  optimizeImageFile,
  type BrandingAssets,
} from '@/lib/branding-assets';

export default function SettingsPage() {
  const { lang, dir, t, toggleLang } = useLanguage();
  const { user, signOut } = useAuth();

  // Browser pairing state
  const [sessionId, setSessionId] = useState('');
  const [sessionInput, setSessionInput] = useState('');
  const [channelReady, setChannelReady] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  // En-tête & Cachet state
  const [assets, setAssets] = useState<BrandingAssets>({
    letterheadDataUrl: null,
    letterheadUpdatedAt: null,
    stampDataUrl: null,
    stampUpdatedAt: null,
  });
  const [brandingBusy, setBrandingBusy] = useState<'letterhead' | 'stamp' | null>(null);
  const letterheadInputRef = useRef<HTMLInputElement | null>(null);
  const stampInputRef = useRef<HTMLInputElement | null>(null);

  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;

  const refreshAssets = () => setAssets(brandingAssets.get());

  useEffect(() => {
    const saved = window.localStorage.getItem('abk_nusuk_session_id');
    if (saved) {
      setSessionId(saved);
      setSessionInput(saved);
    }
    refreshAssets();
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

    return () => {
      supabase.removeChannel(channel);
      setChannelReady(false);
    };
  }, [sessionId]);

  const connectSession = (rawId: string) => {
    const trimmed = rawId.trim().replace(/^nusuk-scan-/, '');
    if (!trimmed) return;
    setSessionId(trimmed);
    setSessionInput(trimmed);
    window.localStorage.setItem('abk_nusuk_session_id', trimmed);
    setSavedNotice(
      lang === 'ar'
        ? 'تم ربط المتصفح بنجاح — يمكنك الآن إرسال الجوازات مباشرة من صفحة المسح.'
        : 'Navigateur jumelé avec succès !'
    );
  };

  const disconnectSession = () => {
    setSessionId('');
    setSessionInput('');
    setChannelReady(false);
    window.localStorage.removeItem('abk_nusuk_session_id');
    setSavedNotice(null);
  };

  const handleUploadLetterhead = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBrandingBusy('letterhead');
    try {
      const optimized = await optimizeImageFile(file, { maxWidth: 1240, preserveAlpha: false });
      setAssets(brandingAssets.setLetterhead(optimized));
    } finally {
      setBrandingBusy(null);
    }
  };

  const handleUploadStamp = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBrandingBusy('stamp');
    try {
      const optimized = await optimizeImageFile(file, { maxWidth: 640, preserveAlpha: true });
      setAssets(brandingAssets.setStamp(optimized));
    } finally {
      setBrandingBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F9FC]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-14 space-y-6">
        {/* Clean Minimal Header */}
        <header className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-1.5 group">
            <BackChevron
              className="w-6 h-6 text-black group-hover:text-[#0B497D] transition"
              strokeWidth={2.5}
            />
            <h1 className="text-[22px] sm:text-2xl font-black text-black tracking-tight">
              {lang === 'ar' ? 'الإعدادات' : 'Paramètres'}
            </h1>
          </Link>
        </header>

        {/* 1. En-tête & Cachet Section (exact match to design) */}
        <section className="space-y-4">
          {/* Top Header Bar */}
          <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_4px_18px_rgba(11,73,125,0.05)] px-5 py-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-black text-[#0F172A]">
                {lang === 'ar' ? 'الترويسة والختم • En-tête & Cachet' : 'En-tête & Cachet'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'ar'
                  ? 'تخصيص الورق الرسمي A4 والختم والتوقيع لجميع الفواتير وعروض الأسعار المطبوعة'
                  : 'Personnalisation du papier en-tête A4 et du tampon/signature pour tous les documents imprimés'}
              </p>
            </div>
            <button
              type="button"
              onClick={refreshAssets}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] transition shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
              <span>{lang === 'ar' ? 'تحديث' : 'Actualiser'}</span>
            </button>
          </div>

          {/* 2 Side-by-Side Cards: Papier En-tête Officiel A4 | Cachet & Signature Officielle */}
          <div className="grid md:grid-cols-2 gap-4">
            {/* Card 1: Papier En-tête Officiel A4 */}
            <div className="rounded-[22px] bg-white border border-slate-200/80 shadow-[0_6px_24px_rgba(11,73,125,0.06)] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-50 border border-blue-100 text-[#0B497D] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-[#0F172A]">
                      Papier En-tête Officiel A4
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {lang === 'ar'
                        ? 'الخلفية الرسمية المطبوعة (الشعار + الترويسة + التذييل)'
                        : 'Fond officiel imprimé (Logo + En-tête + Pied de page)'}
                    </p>
                  </div>
                </div>
                {assets.letterheadDataUrl && (
                  <button
                    type="button"
                    onClick={() => setAssets(brandingAssets.setLetterhead(null))}
                    title={lang === 'ar' ? 'حذف' : 'Supprimer'}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#C81650] hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* A4 Preview Frame */}
              <div className="aspect-[1/1.414] w-full rounded-2xl border border-slate-200 bg-[#FAFBFD] overflow-hidden flex items-center justify-center p-2">
                {assets.letterheadDataUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={assets.letterheadDataUrl}
                    alt="Papier En-tête A4"
                    className="w-full h-full object-contain rounded-xl"
                  />
                ) : (
                  <div className="text-center px-6 space-y-2">
                    <FileText className="w-10 h-10 text-slate-300 mx-auto" />
                    <div className="text-xs font-bold text-slate-400">
                      {lang === 'ar'
                        ? 'لم يتم رفع الورق الرسمي A4 بعد'
                        : 'Aucun papier en-tête A4 importé'}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-100 text-[11px] font-semibold text-slate-500">
                  {lang === 'ar' ? 'آخر تعديل:' : 'Dernière modification :'}{' '}
                  <span className="font-mono text-[#0F172A]">
                    {assets.letterheadUpdatedAt || '—'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={brandingBusy === 'letterhead'}
                  onClick={() => letterheadInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0B497D] to-[#1D5ED7] hover:opacity-95 text-white font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-sm transition disabled:opacity-50"
                >
                  <Upload className="w-4 h-4" />
                  <span>
                    {brandingBusy === 'letterhead'
                      ? lang === 'ar' ? 'جاري الرفع...' : 'Importation...'
                      : lang === 'ar' ? 'تغيير الورق الرسمي A4' : 'Changer le Papier En-tête'}
                  </span>
                </button>
                <input
                  ref={letterheadInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadLetterhead}
                  className="hidden"
                />
              </div>
            </div>

            {/* Card 2: Cachet & Signature Officielle */}
            <div className="rounded-[22px] bg-white border border-slate-200/80 shadow-[0_6px_24px_rgba(11,73,125,0.06)] p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                    <Stamp className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-sm text-[#0F172A]">
                      Cachet &amp; Signature Officielle
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      {lang === 'ar'
                        ? 'يُضاف تلقائياً على جميع الفواتير وعروض الأسعار'
                        : 'Apposé automatiquement sur vos factures et devis'}
                    </p>
                  </div>
                </div>
                {assets.stampDataUrl && (
                  <button
                    type="button"
                    onClick={() => setAssets(brandingAssets.setStamp(null))}
                    title={lang === 'ar' ? 'حذف' : 'Supprimer'}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#C81650] hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Stamp Preview Frame */}
              <div className="aspect-[1/1.414] w-full rounded-2xl border border-slate-200 bg-[#FAFBFD] overflow-hidden flex flex-col items-center justify-center p-6">
                {assets.stampDataUrl ? (
                  <div className="flex flex-col items-center">
                    <span className="text-xs font-bold underline text-slate-700 mb-1">
                      Signature et Cachet
                    </span>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={assets.stampDataUrl}
                      alt="Cachet & Signature"
                      className="max-w-[210px] max-h-[180px] object-contain"
                    />
                  </div>
                ) : (
                  <div className="text-center px-6 space-y-2">
                    <Stamp className="w-10 h-10 text-slate-300 mx-auto" />
                    <div className="text-xs font-bold text-slate-400">
                      {lang === 'ar'
                        ? 'لم يتم رفع صورة الختم والتوقيع بعد (يفضل PNG شفاف)'
                        : 'Aucun cachet importé (PNG transparent recommandé)'}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <div className="px-3 py-2 rounded-xl bg-[#F8FAFC] border border-slate-100 text-[11px] font-semibold text-slate-500">
                  {lang === 'ar' ? 'آخر تعديل:' : 'Dernière modification :'}{' '}
                  <span className="font-mono text-[#0F172A]">
                    {assets.stampUpdatedAt || '—'}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={brandingBusy === 'stamp'}
                  onClick={() => stampInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0F172A] font-extrabold text-xs sm:text-sm inline-flex items-center justify-center gap-2 shadow-2xs transition disabled:opacity-50"
                >
                  <Upload className="w-4 h-4 text-[#0B497D]" />
                  <span>
                    {brandingBusy === 'stamp'
                      ? lang === 'ar' ? 'جاري الرفع...' : 'Importation...'
                      : lang === 'ar' ? 'تغيير الختم والتوقيع' : 'Changer le Cachet'}
                  </span>
                </button>
                <input
                  ref={stampInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleUploadStamp}
                  className="hidden"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. Browser / Chrome Extension Pairing Section */}
        <section className="rounded-[24px] bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(11,73,125,0.07)] overflow-hidden">
          <div className="p-5 bg-gradient-to-l from-[#0B497D] to-[#135591] text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <Chrome className="w-5 h-5 text-[#E6A23C]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-extrabold text-base">
                  {lang === 'ar' ? 'ربط المتصفح (إضافة Chrome)' : 'Jumelage Navigateur (Extension Chrome)'}
                </h2>
                <p className="text-xs text-blue-100/85 mt-0.5">
                  {lang === 'ar'
                    ? 'اقترن بإضافة Chrome على الحاسوب لإرسال بيانات الجواز مباشرة إلى أي موقع أو منصة نسك'
                    : 'Jumelez l’extension Chrome PC pour envoyer les passeports vers Nusuk ou tout site'}
                </p>
              </div>
            </div>

            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold shrink-0 ${
                sessionId && channelReady
                  ? 'bg-emerald-400/20 text-emerald-100 border border-emerald-300/40'
                  : 'bg-white/10 text-blue-100 border border-white/15'
              }`}
            >
              {sessionId && channelReady ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-300" />
                  <span>{lang === 'ar' ? 'متصل' : 'Connecté'}</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-300" />
                  <span>{lang === 'ar' ? 'غير متصل' : 'Non connecté'}</span>
                </>
              )}
            </span>
          </div>

          <div className="p-5 space-y-4">
            {sessionId ? (
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-emerald-50/80 border border-emerald-200/80">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-emerald-900">
                      {t.scan.pairedWith}
                    </div>
                    <div className="font-mono text-xs font-extrabold text-emerald-700 truncate">
                      nusuk-scan-{sessionId}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={disconnectSession}
                  className="px-3.5 py-2 rounded-xl bg-white border border-rose-200 text-[#C81650] hover:bg-rose-50 text-xs font-bold transition"
                >
                  {t.scan.disconnectBtn}
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                {t.scan.notPaired}
              </p>
            )}

            <button
              type="button"
              onClick={() => setQrModalOpen(true)}
              className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-2xl bg-[#0B497D] hover:bg-[#135591] text-white font-extrabold text-sm shadow-sm transition"
            >
              <QrCode className="w-5 h-5 text-[#E6A23C]" />
              <span>{t.scan.scanQrBtn}</span>
            </button>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={sessionInput}
                onChange={(e) => setSessionInput(e.target.value)}
                placeholder={t.scan.manualSessionPlaceholder}
                className="flex-1 h-11 px-3.5 rounded-xl border border-[#B9D2EA] text-sm text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
              />
              <button
                type="button"
                onClick={() => connectSession(sessionInput)}
                className="h-11 px-5 rounded-xl bg-[#C81650] hover:bg-[#AE1245] text-white text-xs font-extrabold transition shrink-0"
              >
                {t.scan.connectBtn}
              </button>
            </div>

            {savedNotice && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold">
                {savedNotice}
              </div>
            )}
          </div>
        </section>

        {/* 3. Language & Staff Account */}
        <div className="grid sm:grid-cols-2 gap-4">
          <section className="rounded-[22px] bg-white border border-slate-200/80 shadow-[0_6px_22px_rgba(11,73,125,0.06)] p-4 sm:p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EEF5FC] text-[#0B497D] flex items-center justify-center">
                <Languages className="w-5 h-5 text-[#E6A23C]" />
              </div>
              <div>
                <div className="font-extrabold text-sm text-[#0B497D]">
                  {lang === 'ar' ? 'لغة التطبيق' : 'Langue'}
                </div>
                <div className="text-xs text-slate-400">
                  {lang === 'ar' ? 'العربية' : 'Français'}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleLang}
              className="px-3.5 py-2 rounded-xl border border-[#B9D2EA] hover:bg-[#EEF5FC] text-xs font-extrabold text-[#0B497D] transition"
            >
              {lang === 'ar' ? 'Français' : 'العربية'}
            </button>
          </section>

          <section className="rounded-[22px] bg-white border border-slate-200/80 shadow-[0_6px_22px_rgba(11,73,125,0.06)] p-4 sm:p-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-[#C81650] flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-extrabold text-sm text-[#0B497D] truncate">
                  {user ? user.fullName : lang === 'ar' ? 'حساب الموظف' : 'Compte'}
                </div>
                <div className="text-xs text-slate-400 capitalize">
                  {user ? user.role : lang === 'ar' ? 'غير مسجل' : 'Déconnecté'}
                </div>
              </div>
            </div>

            {user ? (
              <button
                type="button"
                onClick={signOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#C81650] text-xs font-extrabold transition shrink-0"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.nav.logout}</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B497D] hover:bg-[#135591] text-white text-xs font-extrabold transition shrink-0"
              >
                <LogIn className="w-4 h-4 text-[#E6A23C]" />
                <span>{t.nav.login}</span>
              </Link>
            )}
          </section>
        </div>
      </div>

      <QRScannerModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onDetected={(detected) => connectSession(detected)}
      />
    </div>
  );
}
