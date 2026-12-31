'use client';

import React, { useEffect, useState } from 'react';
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
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { useAuth } from '@/components/AuthProvider';
import { QRScannerModal } from '@/components/QRScannerModal';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function SettingsPage() {
  const { lang, dir, t, toggleLang } = useLanguage();
  const { user, signOut } = useAuth();

  const [sessionId, setSessionId] = useState('');
  const [sessionInput, setSessionInput] = useState('');
  const [channelReady, setChannelReady] = useState(false);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;

  useEffect(() => {
    const saved = window.localStorage.getItem('abk_nusuk_session_id');
    if (saved) {
      setSessionId(saved);
      setSessionInput(saved);
    }
  }, []);

  // Verify live channel connection when sessionId is set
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

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-2xl mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-5">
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

        {/* 1. Browser / Chrome Extension Pairing Section */}
        <section className="rounded-[24px] bg-white border border-slate-200/80 shadow-[0_8px_28px_rgba(11,73,125,0.07)] overflow-hidden">
          <div className="p-5 bg-gradient-to-l from-[#0B497D] to-[#135591] text-white flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-white/15 flex items-center justify-center shrink-0">
                <Chrome className="w-5 h-5 text-[#E6A23C]" />
              </div>
              <div className="min-w-0">
                <h2 className="font-extrabold text-base">
                  {lang === 'ar' ? 'ربط المتصفح (إضافة نسك)' : 'Jumelage Navigateur (Extension Nusuk)'}
                </h2>
                <p className="text-xs text-blue-100/85 mt-0.5">
                  {lang === 'ar'
                    ? 'اقترن بإضافة Chrome على الحاسوب لإرسال بيانات الجواز مباشرة إلى منصة نسك'
                    : 'Jumelez l’extension Chrome PC pour envoyer les passeports vers Nusuk'}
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

        {/* 2. Language Settings */}
        <section className="rounded-[22px] bg-white border border-slate-200/80 shadow-[0_6px_22px_rgba(11,73,125,0.06)] p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#EEF5FC] text-[#0B497D] flex items-center justify-center">
              <Languages className="w-5 h-5 text-[#E6A23C]" />
            </div>
            <div>
              <div className="font-extrabold text-sm text-[#0B497D]">
                {lang === 'ar' ? 'لغة التطبيق' : 'Langue de l’application'}
              </div>
              <div className="text-xs text-slate-400">
                {lang === 'ar' ? 'العربية (حالي)' : 'Français (actuel)'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={toggleLang}
            className="px-4 py-2 rounded-xl border border-[#B9D2EA] hover:bg-[#EEF5FC] text-xs font-extrabold text-[#0B497D] transition"
          >
            {lang === 'ar' ? 'التبديل إلى Français' : 'Passer en العربية'}
          </button>
        </section>

        {/* 3. Staff Account */}
        <section className="rounded-[22px] bg-white border border-slate-200/80 shadow-[0_6px_22px_rgba(11,73,125,0.06)] p-4 sm:p-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-[#C81650] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-extrabold text-sm text-[#0B497D] truncate">
                {user ? user.fullName : lang === 'ar' ? 'حساب الموظف' : 'Compte Personnel'}
              </div>
              <div className="text-xs text-slate-400 capitalize">
                {user ? user.role : lang === 'ar' ? 'غير مسجل الدخول' : 'Non connecté'}
              </div>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={signOut}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-[#C81650] text-xs font-extrabold transition shrink-0"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.nav.logout}</span>
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0B497D] hover:bg-[#135591] text-white text-xs font-extrabold transition shrink-0"
            >
              <LogIn className="w-4 h-4 text-[#E6A23C]" />
              <span>{t.nav.login}</span>
            </Link>
          )}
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
