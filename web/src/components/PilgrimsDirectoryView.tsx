'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Upload,
  MessageCircle,
  Mail,
  ExternalLink,
  Loader2,
  FileCheck2,
  ChevronDown,
  Phone,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { StatusBadge } from '@/components/StatusBadge';
import { SectionListShell } from '@/components/SectionListShell';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import { buildWhatsAppUrl } from '@/lib/notifications';
import type { Pilgrim, WorkflowStatus } from '@/lib/types';

interface PilgrimsDirectoryViewProps {
  mode: 'all' | 'issued' | 'pending';
}

export function PilgrimsDirectoryView({ mode }: PilgrimsDirectoryViewProps) {
  const { t, lang } = useLanguage();
  const [pilgrims, setPilgrims] = useState<Pilgrim[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [emailingId, setEmailingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadPilgrims = useCallback(async () => {
    setLoading(true);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setPilgrims(demoStore.getPilgrims());
      setLoading(false);
      return;
    }
    const { data } = await supabase
      .from('pilgrims')
      .select('*, umrah_packages(name)')
      .order('created_at', { ascending: false });
    setPilgrims((data as Pilgrim[]) || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadPilgrims();
  }, [loadPilgrims]);

  const modeFiltered = useMemo(() => {
    if (mode === 'issued') {
      return pilgrims.filter((p) => p.visa_status === 'issued' || p.visa_status === 'notified');
    }
    if (mode === 'pending') {
      return pilgrims.filter((p) => p.visa_status === 'pending');
    }
    return pilgrims;
  }, [pilgrims, mode]);

  const filtered = useMemo(() => {
    return modeFiltered.filter((p) => {
      const matchesStatus = statusFilter === 'ALL' || p.workflow_status === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return matchesStatus;
      const haystack = `${p.first_name} ${p.last_name} ${p.passport_number} ${p.phone}`.toLowerCase();
      return matchesStatus && haystack.includes(q);
    });
  }, [modeFiltered, search, statusFilter]);

  const handleVisaUpload = async (pilgrim: Pilgrim, file: File) => {
    if (file.type !== 'application/pdf') {
      setToast({ type: 'error', text: lang === 'ar' ? 'يرجى اختيار ملف PDF صالح.' : 'Sélectionnez un PDF valide.' });
      return;
    }

    setUploadingId(pilgrim.id);
    setToast(null);

    try {
      const supabase = getSupabaseBrowserClient();
      const storagePath = `${pilgrim.passport_number}/visa-${Date.now()}.pdf`;

      if (!supabase) {
        const localBlobUrl = URL.createObjectURL(file);
        demoStore.updatePilgrim(pilgrim.id, {
          visa_status: 'issued',
          workflow_status: 'VisaIssued',
          visa_pdf_path: storagePath,
          visa_pdf_url: localBlobUrl,
        });
        await loadPilgrims();
        setToast({ type: 'success', text: t.pilgrims.visaUploadedSuccess });
        return;
      }

      const { error: uploadErr } = await supabase.storage
        .from('visas')
        .upload(storagePath, file, { contentType: 'application/pdf', upsert: true });
      if (uploadErr) throw new Error(uploadErr.message);

      const { data: signedData, error: signedErr } = await supabase.storage
        .from('visas')
        .createSignedUrl(storagePath, 60 * 60 * 24 * 7);
      if (signedErr || !signedData?.signedUrl) {
        throw new Error(signedErr?.message || 'Failed to create signed URL');
      }

      const { error: updateErr } = await supabase
        .from('pilgrims')
        .update({
          visa_status: 'issued',
          workflow_status: 'VisaIssued',
          visa_pdf_path: storagePath,
          visa_pdf_url: signedData.signedUrl,
        })
        .eq('id', pilgrim.id);
      if (updateErr) throw new Error(updateErr.message);

      await loadPilgrims();
      setToast({ type: 'success', text: t.pilgrims.visaUploadedSuccess });
    } catch (err) {
      setToast({
        type: 'error',
        text: err instanceof Error ? err.message : 'Visa upload failed.',
      });
    } finally {
      setUploadingId(null);
    }
  };

  const handleSendWhatsApp = async (pilgrim: Pilgrim, waLang: 'ar' | 'fr') => {
    if (!pilgrim.visa_pdf_url) {
      setToast({ type: 'error', text: t.pilgrims.noVisa });
      return;
    }

    const fullName = `${pilgrim.first_name} ${pilgrim.last_name}`.trim();
    const url = buildWhatsAppUrl({
      phone: pilgrim.phone,
      language: waLang,
      fullName,
      passportNumber: pilgrim.passport_number,
      visaDownloadLink: pilgrim.visa_pdf_url,
    });

    window.open(url, '_blank', 'noopener,noreferrer');

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      demoStore.addLog({
        pilgrim_id: pilgrim.id,
        channel: 'whatsapp',
        recipient: pilgrim.phone,
        status: 'sent',
      });
      demoStore.updatePilgrim(pilgrim.id, {
        visa_status: 'notified',
        workflow_status: 'Notified',
      });
      await loadPilgrims();
      setToast({ type: 'success', text: t.pilgrims.whatsappLogged });
      return;
    }

    await supabase.from('notification_logs').insert({
      pilgrim_id: pilgrim.id,
      channel: 'whatsapp',
      recipient: pilgrim.phone,
      status: 'sent',
      metadata: { language: waLang, via: 'wa.me' },
    });

    await supabase
      .from('pilgrims')
      .update({ visa_status: 'notified', workflow_status: 'Notified' })
      .eq('id', pilgrim.id);

    await loadPilgrims();
    setToast({ type: 'success', text: t.pilgrims.whatsappLogged });
  };

  const handleSendEmail = async (pilgrim: Pilgrim) => {
    if (!pilgrim.email) {
      setToast({ type: 'error', text: t.pilgrims.noEmail });
      return;
    }
    if (!pilgrim.visa_pdf_url) {
      setToast({ type: 'error', text: t.pilgrims.noVisa });
      return;
    }

    setEmailingId(pilgrim.id);
    setToast(null);

    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        demoStore.addLog({
          pilgrim_id: pilgrim.id,
          channel: 'email',
          recipient: pilgrim.email,
          status: 'sent',
          metadata: { provider: 'brevo-demo' },
        });
        demoStore.updatePilgrim(pilgrim.id, {
          visa_status: 'notified',
          workflow_status: 'Notified',
        });
        await loadPilgrims();
        setToast({ type: 'success', text: t.pilgrims.emailSentSuccess });
        return;
      }

      const { error } = await supabase.functions.invoke('send-visa-email', {
        body: { pilgrimId: pilgrim.id },
      });
      if (error) throw new Error(error.message);

      await loadPilgrims();
      setToast({ type: 'success', text: t.pilgrims.emailSentSuccess });
    } catch (err) {
      setToast({
        type: 'error',
        text: err instanceof Error ? err.message : 'Email delivery failed.',
      });
    } finally {
      setEmailingId(null);
    }
  };

  const statuses: WorkflowStatus[] = [
    'Scanned',
    'NeedsCorrection',
    'Verified',
    'SubmittedToNusuk',
    'VisaIssued',
    'Notified',
  ];

  const pageMeta = {
    all: {
      title: lang === 'ar' ? 'المعتمرين' : 'Pèlerins',
      actionLabel: lang === 'ar' ? 'معتمر' : 'Pèlerin',
      placeholder: lang === 'ar' ? 'بحث عن معتمر ...' : 'Rechercher un pèlerin ...',
    },
    issued: {
      title: lang === 'ar' ? 'التأشيرات الصادرة' : 'Visas Émis',
      actionLabel: lang === 'ar' ? 'تأشيرة' : 'Visa',
      placeholder: lang === 'ar' ? 'بحث عن تأشيرة أو معتمر ...' : 'Rechercher un visa ...',
    },
    pending: {
      title: lang === 'ar' ? 'قيد المعالجة' : 'En cours',
      actionLabel: lang === 'ar' ? 'معتمر' : 'Pèlerin',
      placeholder: lang === 'ar' ? 'بحث في الملفات قيد المعالجة ...' : 'Rechercher un dossier ...',
    },
  }[mode];

  return (
    <SectionListShell
      title={pageMeta.title}
      actionLabel={pageMeta.actionLabel}
      actionHref="/scan"
      searchValue={search}
      onSearchChange={setSearch}
      searchPlaceholder={pageMeta.placeholder}
      onRefresh={loadPilgrims}
      refreshing={loading}
      filterContent={
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
              statusFilter === 'ALL'
                ? 'bg-[#0B497D] text-white border-[#0B497D]'
                : 'bg-white text-slate-600 border-slate-200'
            }`}
          >
            {t.pilgrims.allStatuses}
          </button>
          {statuses.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap border transition ${
                statusFilter === st
                  ? 'bg-[#0B497D] text-white border-[#0B497D]'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {t.statuses[st]}
            </button>
          ))}
        </div>
      }
    >
      {toast && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-[#C81650]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100 p-10 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-[#0B497D]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100 p-10 text-center text-sm font-semibold text-slate-400">
          {t.dashboard.noPilgrims}
        </div>
      ) : (
        filtered.map((pilgrim) => {
          const isExpanded = expandedId === pilgrim.id;
          return (
            <div
              key={pilgrim.id}
              className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100/90 overflow-hidden transition"
            >
              {/* Clean Minimal Card Summary */}
              <button
                type="button"
                onClick={() => setExpandedId(isExpanded ? null : pilgrim.id)}
                className="w-full p-4 flex items-center justify-between gap-3 text-start hover:bg-slate-50/50 transition"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm sm:text-base text-[#0B497D] truncate">
                      {pilgrim.first_name} {pilgrim.last_name}
                    </span>
                    <StatusBadge status={pilgrim.workflow_status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-400">
                    <span className="font-mono font-bold text-slate-600">{pilgrim.passport_number}</span>
                    {pilgrim.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#E6A23C]" />
                        {pilgrim.phone}
                      </span>
                    )}
                    {pilgrim.umrah_packages?.name && (
                      <span className="text-[#C81650] font-semibold">{pilgrim.umrah_packages.name}</span>
                    )}
                  </div>
                </div>

                <ChevronDown
                  className={`w-5 h-5 text-slate-400 shrink-0 transition-transform ${
                    isExpanded ? 'rotate-180 text-[#0B497D]' : ''
                  }`}
                />
              </button>

              {/* Expandable Actions Drawer */}
              {isExpanded && (
                <div className="px-4 pb-4 pt-2 border-t border-slate-100 bg-[#FAFBFD] space-y-3">
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>{pilgrim.nationality} • {pilgrim.gender}</span>
                    <span>DOB: {pilgrim.birth_date}</span>
                    <span>EXP: {pilgrim.expiry_date}</span>
                    {pilgrim.email && <span>{pilgrim.email}</span>}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-[#0B497D] bg-white text-xs font-bold text-[#0B497D] transition">
                      {uploadingId === pilgrim.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : pilgrim.visa_pdf_url ? (
                        <FileCheck2 className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {uploadingId === pilgrim.id ? t.pilgrims.uploadingVisa : t.pilgrims.uploadVisa}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleVisaUpload(pilgrim, f);
                          e.target.value = '';
                        }}
                      />
                    </label>

                    {pilgrim.visa_pdf_url && (
                      <a
                        href={pilgrim.visa_pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{t.pilgrims.downloadVisa}</span>
                      </a>
                    )}

                    <button
                      type="button"
                      disabled={!pilgrim.visa_pdf_url}
                      onClick={() => handleSendWhatsApp(pilgrim, 'ar')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-40"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t.pilgrims.sendWhatsAppAr}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!pilgrim.visa_pdf_url}
                      onClick={() => handleSendWhatsApp(pilgrim, 'fr')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition disabled:opacity-40"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>{t.pilgrims.sendWhatsAppFr}</span>
                    </button>

                    <button
                      type="button"
                      disabled={!pilgrim.visa_pdf_url || !pilgrim.email || emailingId === pilgrim.id}
                      onClick={() => handleSendEmail(pilgrim)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B497D] hover:bg-[#135591] text-white text-xs font-bold transition disabled:opacity-40"
                    >
                      {emailingId === pilgrim.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Mail className="w-3.5 h-3.5 text-[#E6A23C]" />
                      )}
                      <span>
                        {emailingId === pilgrim.id ? t.pilgrims.sendingEmail : t.pilgrims.sendEmail}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}
    </SectionListShell>
  );
}
