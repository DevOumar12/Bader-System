'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  ChevronLeft,
  Settings,
  QrCode,
  Wifi,
  WifiOff,
  Languages,
  LogOut,
  LogIn,
  User,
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

type SettingsSection = 'menu' | 'branding' | 'browser' | 'language' | 'account';

export default function SettingsPage() {
  const { lang, dir, t, toggleLang } = useLanguage();
  const { user, signOut } = useAuth();

  const [activeSection, setActiveSection] = useState<SettingsSection>('menu');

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
  const GoChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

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

  const hasBranding = Boolean(assets.letterheadDataUrl || assets.stampDataUrl);

  // --- MAIN COLLAPSED MENU VIEW (exact match to clean stacked card design) ---
  if (activeSection === 'menu') {
    const menuRows: Array<{
      id: Exclude<SettingsSection, 'menu'>;
      title: string;
      badge?: string;
      badgeTone?: 'default' | 'success';
      icon: React.ComponentType<{ className?: string }>;
      iconCircle: string;
    }> = [
      {
        id: 'branding',
        title: lang === 'ar' ? 'الترويسة والختم (En-tête & Cachet)' : 'En-tête & Cachet Officiel',
        badge: hasBranding ? (lang === 'ar' ? 'مفعّل' : 'Actif') : undefined,
        badgeTone: 'success',
        icon: FileText,
        iconCircle: 'bg-[#FBF5E6] text-[#C88A2E]',
      },
      {
        id: 'browser',
        title: lang === 'ar' ? 'ربط المتصفح وإضافة Chrome' : 'Jumelage Navigateur (Chrome)',
        badge: sessionId && channelReady
          ? (lang === 'ar' ? 'متصل' : 'Connecté')
          : (lang === 'ar' ? 'غير متصل' : 'Hors ligne'),
        badgeTone: sessionId && channelReady ? 'success' : 'default',
        icon: Chrome,
        iconCircle: 'bg-emerald-50 text-emerald-600',
      },
      {
        id: 'language',
        title: lang === 'ar' ? 'لغة التطبيق' : 'Langue de l’application',
        badge: lang === 'ar' ? 'AR' : 'FR',
        badgeTone: 'default',
        icon: Languages,
        iconCircle: 'bg-[#EEF5FC] text-[#0B497D]',
      },
      {
        id: 'account',
        title: lang === 'ar' ? 'إدارة الحساب' : 'Gestion du compte',
        badge: user ? user.role.toUpperCase() : undefined,
        badgeTone: 'default',
        icon: User,
        iconCircle: 'bg-[#FBF5E6] text-[#C88A2E]',
      },
    ];

    return (
      <div className="min-h-screen bg-[#F6F8FB]">
        <div className="max-w-xl mx-auto px-4 sm:px-5 pt-5 pb-12 space-y-3.5">
          {/* Header Card (exact match to mockup top card) */}
          <div className="rounded-[24px] bg-white border border-slate-100/90 shadow-[0_6px_24px_rgba(15,41,66,0.045)] px-5 py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#FBF5E6] flex items-center justify-center shrink-0">
                <Settings className="w-6 h-6 text-[#C88A2E]" strokeWidth={2.2} />
              </div>
              <h1 className="text-[22px] font-black text-[#0F172A] tracking-tight">
                {lang === 'ar' ? 'الإعدادات' : 'Paramètres'}
              </h1>
            </div>

            <Link
              href="/"
              aria-label="Back to home"
              className="w-10 h-10 rounded-full hover:bg-slate-100 text-slate-500 flex items-center justify-center transition"
            >
              <BackChevron className="w-5 h-5" strokeWidth={2.4} />
            </Link>
          </div>

          {/* Clean Stacked Menu Cards (nothing exposed until clicked) */}
          <div className="space-y-3 pt-1">
            {menuRows.map((row) => {
              const Icon = row.icon;
              return (
                <button
                  key={row.id}
                  type="button"
                  onClick={() => setActiveSection(row.id)}
                  className="w-full rounded-[22px] bg-white hover:bg-[#FCFDFE] border border-slate-100/90 shadow-[0_6px_22px_rgba(15,41,66,0.045)] hover:shadow-[0_10px_28px_rgba(15,41,66,0.08)] active:scale-[0.99] px-5 py-4 flex items-center justify-between gap-3 transition text-start"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${row.iconCircle}`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="font-extrabold text-[15px] sm:text-base text-[#0F172A] truncate">
                      {row.title}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    {row.badge && (
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                          row.badgeTone === 'success'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-[#EEF2F6] text-slate-600'
                        }`}
                      >
                        {row.badge}
                      </span>
                    )}
                    <GoChevron className="w-5 h-5 text-slate-400" strokeWidth={2.2} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // --- SUB-VIEWS (opened cleanly when user taps a row) ---
  const subTitleMap: Record<Exclude<SettingsSection, 'menu'>, string> = {
    branding: lang === 'ar' ? 'الترويسة والختم' : 'En-tête & Cachet',
    browser: lang === 'ar' ? 'ربط المتصفح' : 'Jumelage Navigateur',
    language: lang === 'ar' ? 'لغة التطبيق' : 'Langue',
    account: lang === 'ar' ? 'إدارة الحساب' : 'Gestion du compte',
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 pt-5 pb-14 space-y-5">
        {/* Back to Settings Menu Header */}
        <header className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveSection('menu')}
            className="inline-flex items-center gap-1.5 group"
          >
            <BackChevron
              className="w-6 h-6 text-[#0F172A] group-hover:text-[#0B497D] transition"
              strokeWidth={2.5}
            />
            <h1 className="text-[22px] font-black text-[#0F172A] tracking-tight">
              {subTitleMap[activeSection]}
            </h1>
          </button>

          {activeSection === 'branding' && (
            <button
              type="button"
              onClick={refreshAssets}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0F172A] transition"
            >
              <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
              <span>{lang === 'ar' ? 'تحديث' : 'Actualiser'}</span>
            </button>
          )}
        </header>

        {/* SUB-VIEW 1: En-tête & Cachet */}
        {activeSection === 'branding' && (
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
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#C81650] hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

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
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#C81650] hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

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
        )}

        {/* SUB-VIEW 2: Browser / Chrome Extension Pairing */}
        {activeSection === 'browser' && (
          <section className="max-w-xl mx-auto rounded-[24px] bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(11,73,125,0.07)] overflow-hidden">
            <div className="p-5 bg-gradient-to-l from-[#0B497D] to-[#135591] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                  <Chrome className="w-5 h-5 text-[#E6A23C]" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-extrabold text-base">
                    {lang === 'ar' ? 'ربط المتصفح (إضافة Chrome)' : 'Jumelage Navigateur'}
                  </h2>
                  <p className="text-xs text-blue-100/85 mt-0.5">
                    {lang === 'ar'
                      ? 'إرسال بيانات الجواز مباشرة إلى أي موقع أو منصة نسك'
                      : 'Envoyer les passeports vers Nusuk ou tout site'}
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
                      <div className="text-xs font-bold text-emerald-900">{t.scan.pairedWith}</div>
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
                <p className="text-xs text-slate-500 leading-relaxed">{t.scan.notPaired}</p>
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
        )}

        {/* SUB-VIEW 3: Language */}
        {activeSection === 'language' && (
          <section className="max-w-xl mx-auto rounded-[24px] bg-white border border-slate-200/80 shadow-[0_6px_24px_rgba(11,73,125,0.06)] p-5 space-y-3">
            <button
              type="button"
              onClick={() => {
                if (lang !== 'ar') toggleLang();
              }}
              className={`w-full p-4 rounded-2xl border flex items-center justify-between transition ${
                lang === 'ar'
                  ? 'border-[#0B497D] bg-[#EEF5FC]/70 text-[#0B497D]'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <span className="font-extrabold text-sm">العربية (Arabic)</span>
              {lang === 'ar' && <CheckCircle2 className="w-5 h-5 text-[#0B497D]" />}
            </button>

            <button
              type="button"
              onClick={() => {
                if (lang !== 'fr') toggleLang();
              }}
              className={`w-full p-4 rounded-2xl border flex items-center justify-between transition ${
                lang === 'fr'
                  ? 'border-[#0B497D] bg-[#EEF5FC]/70 text-[#0B497D]'
                  : 'border-slate-200 hover:bg-slate-50 text-slate-700'
              }`}
            >
              <span className="font-extrabold text-sm">Français (French)</span>
              {lang === 'fr' && <CheckCircle2 className="w-5 h-5 text-[#0B497D]" />}
            </button>
          </section>
        )}

        {/* SUB-VIEW 4: Account */}
        {activeSection === 'account' && (
          <section className="max-w-xl mx-auto rounded-[24px] bg-white border border-slate-200/80 shadow-[0_6px_24px_rgba(11,73,125,0.06)] p-5 space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-full bg-[#FBF5E6] text-[#C88A2E] flex items-center justify-center shrink-0">
                <User className="w-6 h-6" />
              </div>
              <div className="min-w-0">
                <div className="font-black text-base text-[#0F172A] truncate">
                  {user ? user.fullName : lang === 'ar' ? 'غير مسجل الدخول' : 'Non connecté'}
                </div>
                <div className="text-xs text-slate-500 truncate">
                  {user ? `${user.email} • ${user.role}` : lang === 'ar' ? 'سجّل الدخول لحفظ بيانات المعتمرين' : 'Connectez-vous pour enregistrer les dossiers'}
                </div>
              </div>
            </div>

            {user ? (
              <button
                type="button"
                onClick={signOut}
                className="w-full py-3 rounded-2xl bg-rose-50 hover:bg-rose-100 text-[#C81650] font-extrabold text-sm inline-flex items-center justify-center gap-2 transition"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.nav.logout}</span>
              </button>
            ) : (
              <Link
                href="/login"
                className="w-full py-3 rounded-2xl bg-[#0B497D] hover:bg-[#135591] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 transition"
              >
                <LogIn className="w-4 h-4 text-[#E6A23C]" />
                <span>{t.nav.login}</span>
              </Link>
            )}
          </section>
        )}
      </div>

      <QRScannerModal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        onDetected={(detected) => connectSession(detected)}
      />
    </div>
  );
}
