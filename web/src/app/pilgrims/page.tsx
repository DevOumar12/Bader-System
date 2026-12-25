'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Search,
  Upload,
  MessageCircle,
  Mail,
  ExternalLink,
  Loader2,
  FileCheck2,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { StatusBadge } from '@/components/StatusBadge';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import { buildWhatsAppUrl } from '@/lib/notifications';
import type { Pilgrim, WorkflowStatus } from '@/lib/types';

export default function PilgrimsPage() {
  const { t } = useLanguage();
  const [pilgrims, setPilgrims] = useState<Pilgrim[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [emailingId, setEmailingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadPilgrims = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setPilgrims(demoStore.getPilgrims());
      return;
    }
    const { data } = await supabase
      .from('pilgrims')
      .select('*, umrah_packages(name)')
      .order('created_at', { ascending: false });
    setPilgrims((data as Pilgrim[]) || []);
  };

  useEffect(() => {
    loadPilgrims();
  }, []);

  const filtered = useMemo(() => {
    return pilgrims.filter((p) => {
      const matchesStatus = statusFilter === 'ALL' || p.workflow_status === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return matchesStatus;
      const haystack = `${p.first_name} ${p.last_name} ${p.passport_number} ${p.phone}`.toLowerCase();
      return matchesStatus && haystack.includes(q);
    });
  }, [pilgrims, search, statusFilter]);

  const handleVisaUpload = async (pilgrim: Pilgrim, file: File) => {
    if (file.type !== 'application/pdf') {
      setToast({ type: 'error', text: 'Please select a valid PDF file.' });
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

      // 1. Upload to private `visas` bucket
      const { error: uploadErr } = await supabase.storage
        .from('visas')
        .upload(storagePath, file, { contentType: 'application/pdf', upsert: true });

      if (uploadErr) throw new Error(uploadErr.message);

      // 2. Generate 7-day expiring Signed URL
      const { data: signedData, error: signedErr } = await supabase.storage
        .from('visas')
        .createSignedUrl(storagePath, 60 * 60 * 24 * 7);

      if (signedErr || !signedData?.signedUrl) {
        throw new Error(signedErr?.message || 'Failed to create signed URL');
      }

      // 3. Update pilgrim record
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
        // Demo Mode simulation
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

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B1F3A]">{t.pilgrims.title}</h1>
        <p className="text-sm text-slate-500 mt-1">{t.pilgrims.subtitle}</p>
      </div>

      {toast && (
        <div
          className={`p-3.5 rounded-xl text-xs font-semibold border ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.pilgrims.searchPlaceholder}
            className="w-full ps-10 pe-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#0B1F3A]"
        >
          <option value="ALL">{t.pilgrims.allStatuses}</option>
          {statuses.map((st) => (
            <option key={st} value={st}>
              {t.statuses[st]}
            </option>
          ))}
        </select>
      </div>

      {/* Pilgrims List */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
            {t.dashboard.noPilgrims}
          </div>
        ) : (
          filtered.map((pilgrim) => (
            <div
              key={pilgrim.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 md:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-[#0B1F3A] text-base">
                    {pilgrim.first_name} {pilgrim.last_name}
                  </span>
                  <span className="font-mono text-xs bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                    {pilgrim.passport_number}
                  </span>
                  <StatusBadge status={pilgrim.workflow_status} />
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span>{pilgrim.nationality} • {pilgrim.gender}</span>
                  <span>DOB: {pilgrim.birth_date}</span>
                  <span>EXP: {pilgrim.expiry_date}</span>
                  <span>{pilgrim.phone}</span>
                  {pilgrim.email && <span>{pilgrim.email}</span>}
                </div>

                {pilgrim.umrah_packages?.name && (
                  <div className="text-xs font-medium text-[#7A1C2E]">
                    {pilgrim.umrah_packages.name}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2">
                {/* Upload Visa PDF */}
                <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 hover:border-[#0B1F3A] bg-slate-50 text-xs font-bold text-[#0B1F3A] transition">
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
                    className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t.pilgrims.downloadVisa}</span>
                  </a>
                )}

                {/* WhatsApp AR */}
                <button
                  type="button"
                  disabled={!pilgrim.visa_pdf_url}
                  onClick={() => handleSendWhatsApp(pilgrim, 'ar')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-40"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{t.pilgrims.sendWhatsAppAr}</span>
                </button>

                {/* WhatsApp FR */}
                <button
                  type="button"
                  disabled={!pilgrim.visa_pdf_url}
                  onClick={() => handleSendWhatsApp(pilgrim, 'fr')}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition disabled:opacity-40"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{t.pilgrims.sendWhatsAppFr}</span>
                </button>

                {/* Brevo Email */}
                <button
                  type="button"
                  disabled={!pilgrim.visa_pdf_url || !pilgrim.email || emailingId === pilgrim.id}
                  onClick={() => handleSendEmail(pilgrim)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B1F3A] hover:bg-[#16355F] text-white border border-[#C9A227]/60 text-xs font-bold transition disabled:opacity-40"
                >
                  {emailingId === pilgrim.id ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Mail className="w-3.5 h-3.5 text-[#E5C158]" />
                  )}
                  <span>
                    {emailingId === pilgrim.id ? t.pilgrims.sendingEmail : t.pilgrims.sendEmail}
                  </span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
