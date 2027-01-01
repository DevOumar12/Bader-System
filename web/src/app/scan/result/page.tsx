'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  ChevronLeft,
  Save,
  Send,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Wifi,
  Settings,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import { evaluatePassportExpiry } from '@/lib/mrz';
import { transliterateNameToArabic } from '@/lib/transliterate';
import type { MrzParsedResult, NusukBroadcastPayload, UmrahPackage, WorkflowStatus } from '@/lib/types';
import type { RealtimeChannel } from '@supabase/supabase-js';

export default function ScanResultPage() {
  const { t, lang, dir } = useLanguage();
  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;

  const [sessionId, setSessionId] = useState('');
  const [channelReady, setChannelReady] = useState(false);
  const channelRef = useRef<RealtimeChannel | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mrzResult, setMrzResult] = useState<MrzParsedResult | null>(null);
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
    if (savedSession) setSessionId(savedSession);

    const raw = window.sessionStorage.getItem('abk_last_scan_result');
    if (raw) {
      try {
        const data = JSON.parse(raw) as { parsed?: MrzParsedResult; previewUrl?: string | null };
        if (data.previewUrl) setPreviewUrl(data.previewUrl);
        if (data.parsed) {
          const p = data.parsed;
          setMrzResult(p);
          setPassportNumber(p.passportNumber || '');
          setFirstName(p.firstName || '');
          setLastName(p.lastName || '');
          setFirstNameAr(p.firstNameAr || transliterateNameToArabic(p.firstName || ''));
          setLastNameAr(p.lastNameAr || transliterateNameToArabic(p.lastName || ''));
          setNationality(p.nationality || 'MRT');
          setBirthDate(p.birthDate || '');
          setExpiryDate(p.expiryDate || '');
          setGender(p.gender || 'M');
        }
      } catch {
        // ignore invalid storage
      }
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
        text: err instanceof Error ? err.message : 'Failed to broadcast to browser extension.',
      });
    } finally {
      setSendingNusuk(false);
    }
  };

  const fullArabicDisplay = `${firstNameAr} ${lastNameAr}`.trim();
  const fullLatinDisplay = `${firstName} ${lastName}`.trim();

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      <div className="max-w-xl mx-auto px-5 pt-5 pb-10 space-y-5">
        {/* Top Bar: Back to Re-scan + Stepper 03 + Pairing Pill */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/scan"
              className="inline-flex items-center gap-1 text-[#0F172A] hover:text-[#0B497D] font-bold text-sm transition"
            >
              <BackChevron className="w-5 h-5" strokeWidth={2.5} />
              <span>{lang === 'ar' ? 'إعادة المسح' : 'Rescanner'}</span>
            </Link>

            <Link
              href="/settings"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border transition ${
                sessionId && channelReady
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-white text-[#0B497D] border-slate-200'
              }`}
            >
              {sessionId && channelReady ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{lang === 'ar' ? 'متصل بالمتصفح' : 'Connecté PC'}</span>
                </>
              ) : (
                <>
                  <Settings className="w-3.5 h-3.5 text-[#E6A23C]" />
                  <span>{lang === 'ar' ? 'ربط المتصفح' : 'Jumeler PC'}</span>
                </>
              )}
            </Link>
          </div>

          {/* Stepper 01 ✓ | 02 ✓ | 03 Active */}
          <div className="grid grid-cols-3 gap-3">
            {[1, 2, 3].map((step) => (
              <div key={step} className="space-y-1.5">
                <div className="text-xs font-bold tabular-nums text-[#0B497D]">0{step}</div>
                <div className="h-[2.5px] rounded-full bg-[#0B497D]" />
              </div>
            ))}
          </div>
        </div>

        {/* Clean Passport Summary Hero Card */}
        <section className="rounded-[24px] bg-gradient-to-l from-[#0B497D] to-[#135591] p-5 text-white shadow-[0_14px_34px_rgba(11,73,125,0.20)] flex items-center justify-between gap-4">
          <div className="min-w-0 space-y-1">
            {mrzResult?.arabicSource === 'passport_printed' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-emerald-400/20 text-emerald-100 border border-emerald-300/30">
                <CheckCircle2 className="w-3 h-3" />
                {t.scan.arabicFromPassport}
              </span>
            )}
            <h1 className="text-2xl font-black leading-tight truncate">
              {fullArabicDisplay || (lang === 'ar' ? 'بيانات الجواز' : 'Données passeport')}
            </h1>
            <div className="text-xs font-bold text-blue-100/90 truncate">
              {fullLatinDisplay || '—'}
            </div>
            <div className="pt-1 flex items-center gap-2 text-xs font-mono font-bold text-[#E6A23C]">
              <span>{passportNumber || '—'}</span>
              <span>•</span>
              <span>{nationality || 'MRT'}</span>
            </div>
          </div>

          {previewUrl && (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={previewUrl}
              alt="Passport"
              className="w-20 h-14 rounded-xl object-cover border border-white/25 shadow-md shrink-0"
            />
          )}
        </section>

        {/* Expiry Alerts */}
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

        {/* Simplified Clean Editable Fields Card */}
        <section className="rounded-[24px] bg-white border border-slate-200/80 shadow-[0_8px_24px_rgba(11,73,125,0.06)] p-5 space-y-4">
          {/* Arabic Name Section */}
          <div className="space-y-3 pb-4 border-b border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-[#0B497D]">
                {lang === 'ar' ? 'الاسم باللغة العربية' : 'Nom en Arabe'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setFirstNameAr(transliterateNameToArabic(firstName));
                  setLastNameAr(transliterateNameToArabic(lastName));
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B497D] hover:underline"
              >
                <Sparkles className="w-3 h-3 text-[#E6A23C]" />
                <span>{t.scan.autoTranslateAr}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {lang === 'ar' ? 'الاسم الشخصي' : 'Prénom (AR)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={firstNameAr}
                  onChange={(e) => setFirstNameAr(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-extrabold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-400 mb-1">
                  {lang === 'ar' ? 'الاسم العائلي' : 'Nom (AR)'}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={lastNameAr}
                  onChange={(e) => setLastNameAr(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-extrabold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
                />
              </div>
            </div>
          </div>

          {/* Core Passport Fields */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.firstName}
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value.toUpperCase())}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.lastName}
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value.toUpperCase())}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.passportNumber}
              </label>
              <input
                type="text"
                value={passportNumber}
                onChange={(e) => setPassportNumber(e.target.value.toUpperCase())}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 font-mono text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.nationality}
              </label>
              <input
                type="text"
                maxLength={3}
                value={nationality}
                onChange={(e) => setNationality(e.target.value.toUpperCase())}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 font-mono text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.birthDate}
              </label>
              <input
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.expiryDate}
              </label>
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.gender}
              </label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'M' | 'F')}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              >
                <option value="M">{t.scan.male}</option>
                <option value="F">{t.scan.female}</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.phone}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+22246123456"
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.email}
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="email@example.com"
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-400 mb-1">
                {t.scan.package}
              </label>
              <select
                value={packageId}
                onChange={(e) => setPackageId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-sm font-bold text-[#0B497D] focus:bg-white focus:outline-none focus:border-[#0B497D]"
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
        </section>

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

        {/* Clean Bottom Actions */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={() => savePilgrimRecord()}
              className="h-13 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#0B497D] hover:bg-[#135591] text-white font-extrabold text-sm shadow-sm transition disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 text-[#E6A23C]" />}
              <span>{lang === 'ar' ? 'حفظ البيانات' : 'Enregistrer'}</span>
            </button>

            <button
              type="button"
              disabled={sendingNusuk}
              onClick={handleSendToNusuk}
              className="h-13 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C81650] hover:bg-[#AE1245] text-white font-extrabold text-sm shadow-[0_8px_20px_rgba(200,22,80,0.24)] transition disabled:opacity-50"
            >
              {sendingNusuk ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{lang === 'ar' ? 'إرسال للمتصفح' : 'Envoyer PC'}</span>
            </button>
          </div>

          <Link
            href="/scan"
            className="w-full h-11 rounded-2xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-600 inline-flex items-center justify-center gap-1.5 transition"
          >
            <RotateCcw className="w-3.5 h-3.5 text-[#E6A23C]" />
            <span>{lang === 'ar' ? 'مسح جواز آخر' : 'Scanner un autre passeport'}</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
