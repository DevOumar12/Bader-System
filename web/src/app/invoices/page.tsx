'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Trash2, X, Plus, FileDown } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { SectionListShell } from '@/components/SectionListShell';
import {
  agencyRecords,
  type InvoiceLineItem,
  type InvoiceRecord,
} from '@/lib/agency-records';
import { numberToFrenchWords, openFacturePdf } from '@/lib/pdf-documents';

const EMPTY_ROW: InvoiceLineItem = {
  ticketNumber: '',
  passengerName: '',
  travelClass: 'ECO',
  parcours: 'NKC-JED-NKC',
  amount: 0,
};

export default function InvoicesPage() {
  const { lang } = useLanguage();
  const [items, setItems] = useState<InvoiceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  // Official Facture fields
  const [clientName, setClientName] = useState('');
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [currency, setCurrency] = useState<'MRU' | 'SAR' | 'EUR' | 'USD'>('MRU');
  const [acompte, setAcompte] = useState('');
  const [status, setStatus] = useState<'paid' | 'pending'>('paid');
  const [rows, setRows] = useState<InvoiceLineItem[]>([{ ...EMPTY_ROW }]);

  const load = () => setItems(agencyRecords.getInvoices());

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return items.filter((inv) => {
      const okStatus = statusFilter === 'all' || inv.status === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return okStatus;
      const rowText = (inv.items || [])
        .map((r) => `${r.ticketNumber} ${r.passengerName} ${r.parcours}`)
        .join(' ');
      return (
        okStatus &&
        `${inv.invoiceNumber} ${inv.clientName} ${inv.service} ${rowText}`.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const liveTotal = rows.reduce((sum, r) => sum + (Number(r.amount) || 0), 0);
  const liveAcompte = Number(acompte) || 0;
  const liveNet = Math.max(0, liveTotal - liveAcompte);

  const updateRow = (idx: number, patch: Partial<InvoiceLineItem>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRow = (idx: number) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSave = (andPrintPdf: boolean) => {
    if (!clientName.trim()) return;
    const validRows = rows.filter((r) => r.passengerName.trim() || r.ticketNumber.trim() || Number(r.amount) > 0);
    if (validRows.length === 0) return;

    const created = agencyRecords.addInvoice({
      invoiceNumber: invoiceNumber.trim() || undefined,
      clientName: clientName.trim(),
      phone: '',
      service: validRows.map((r) => r.parcours).filter(Boolean).join(' • ') || 'Billetterie',
      amount: liveTotal,
      acompte: liveAcompte,
      currency,
      status,
      date,
      items: validRows.map((r) => ({
        ...r,
        passengerName: r.passengerName.trim().toUpperCase(),
        travelClass: r.travelClass.trim().toUpperCase() || 'ECO',
        parcours: r.parcours.trim().toUpperCase(),
        amount: Number(r.amount) || 0,
      })),
    });

    setClientName('');
    setInvoiceNumber('');
    setAcompte('');
    setRows([{ ...EMPTY_ROW }]);
    setModalOpen(false);
    load();

    if (andPrintPdf) {
      openFacturePdf(created);
    }
  };

  return (
    <>
      <SectionListShell
        title="Factures"
        backHref="/reports"
        actionLabel={lang === 'ar' ? 'فاتورة' : 'Facture'}
        onActionClick={() => setModalOpen(true)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={lang === 'ar' ? 'بحث عن فاتورة أو مسافر أو رقم تذكرة ...' : 'Rechercher une facture ...'}
        onRefresh={load}
        filterContent={
          <div className="flex items-center gap-2">
            {(['all', 'paid', 'pending'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                  statusFilter === st
                    ? 'bg-[#0B497D] text-white border-[#0B497D]'
                    : 'bg-white text-slate-600 border-slate-200'
                }`}
              >
                {st === 'all'
                  ? lang === 'ar' ? 'الكل' : 'Toutes'
                  : st === 'paid'
                    ? lang === 'ar' ? 'مدفوعة' : 'Payées'
                    : lang === 'ar' ? 'معلّقة' : 'En attente'}
              </button>
            ))}
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100 p-10 text-center text-sm font-semibold text-slate-400">
            {lang === 'ar' ? 'لا توجد فواتير مسجلة بعد — اضغط (+ فاتورة) لإنشاء فاتورة PDF.' : 'Aucune facture enregistrée.'}
          </div>
        ) : (
          filtered.map((inv) => {
            const net = Math.max(0, (Number(inv.amount) || 0) - (Number(inv.acompte) || 0));
            return (
              <div
                key={inv.id}
                className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100/90 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-extrabold text-sm sm:text-base text-[#0B497D] truncate">
                        {inv.clientName}
                      </span>
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#EEF5FC] text-[#0B497D]">
                        N° {inv.invoiceNumber}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                      <span>{inv.date}</span>
                      {inv.items && inv.items.length > 0 && (
                        <span>
                          • {inv.items.length} {lang === 'ar' ? 'تذكرة' : 'billet(s)'}
                        </span>
                      )}
                      {inv.service && <span className="truncate">• {inv.service}</span>}
                    </div>
                  </div>

                  <div className="text-end shrink-0">
                    <div className="font-black text-base text-[#0B497D] tabular-nums">
                      {net.toLocaleString('en-US')}{' '}
                      <span className="text-xs font-bold text-[#E6A23C]">{inv.currency}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setItems(agencyRecords.toggleInvoiceStatus(inv.id))}
                      className={`mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                        inv.status === 'paid'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {inv.status === 'paid' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>
                        {inv.status === 'paid'
                          ? lang === 'ar' ? 'مدفوعة' : 'Payée'
                          : lang === 'ar' ? 'معلّقة' : 'En attente'}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Action Footer: PDF Download + Delete */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openFacturePdf(inv)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0B497D] hover:bg-[#135591] text-white text-xs font-extrabold shadow-2xs transition"
                  >
                    <FileDown className="w-3.5 h-3.5 text-[#E6A23C]" />
                    <span>{lang === 'ar' ? 'تحميل / طباعة PDF' : 'Télécharger PDF'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setItems(agencyRecords.deleteInvoice(inv.id))}
                    aria-label="Delete"
                    className="p-2 rounded-xl text-slate-300 hover:text-[#C81650] hover:bg-rose-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </SectionListShell>

      {/* Official Facture Creation Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-[#0B2540]/55 backdrop-blur-xs" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-black text-[#0B497D]">
                {lang === 'ar' ? 'إنشاء فاتورة جديدة (FACTURE PDF)' : 'Nouvelle Facture PDF'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {/* Client + Facture N° + Date */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-500 mb-1">CLIENT *</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ex: ATD Solar"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] focus:outline-none focus:border-[#0B497D]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Date</label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-[#0B497D]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-500 mb-1">
                  FACTURE N° ({lang === 'ar' ? 'اختياري — يُولّد تلقائياً' : 'auto si vide'})
                </label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  placeholder="002215/ABK/01/27"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm text-[#0B497D]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Devise</label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'MRU' | 'SAR' | 'EUR' | 'USD')}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] bg-white"
                >
                  <option value="MRU">MRU</option>
                  <option value="SAR">SAR</option>
                  <option value="EUR">EUR</option>
                  <option value="USD">USD</option>
                </select>
              </div>
            </div>

            {/* Dynamic Ticket Rows */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0B497D]">
                  {lang === 'ar' ? 'تذاكر الفاتورة (N° BILLET / PASSAGER / CLASSE / PARCOURS / MONTANT)' : 'Lignes de facturation'}
                </span>
                <button
                  type="button"
                  onClick={() => setRows((prev) => [...prev, { ...EMPTY_ROW }])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF5FC] text-[#0B497D] text-xs font-bold hover:bg-[#dcebfb]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إضافة سطر' : 'Ajouter ligne'}</span>
                </button>
              </div>

              {rows.map((row, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={row.ticketNumber}
                      onChange={(e) => updateRow(idx, { ticketNumber: e.target.value })}
                      placeholder="N° DU BILLET (495-900...)"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono text-xs text-[#0B497D]"
                    />
                    <input
                      type="text"
                      value={row.passengerName}
                      onChange={(e) => updateRow(idx, { passengerName: e.target.value })}
                      placeholder="NOM DU PASSAGER (MR ...)"
                      className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0B497D]"
                    />
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 items-center">
                    <select
                      value={row.travelClass}
                      onChange={(e) => updateRow(idx, { travelClass: e.target.value })}
                      className="px-2.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0B497D]"
                    >
                      <option value="ECO">ECO</option>
                      <option value="BUSINESS">BUSINESS</option>
                      <option value="FIRST">FIRST</option>
                    </select>
                    <input
                      type="text"
                      value={row.parcours}
                      onChange={(e) => updateRow(idx, { parcours: e.target.value.toUpperCase() })}
                      placeholder="CMN-NKC-CMN"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono text-xs text-[#0B497D]"
                    />
                    <input
                      type="number"
                      value={row.amount || ''}
                      onChange={(e) => updateRow(idx, { amount: Number(e.target.value) || 0 })}
                      placeholder="MONTANT"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-extrabold text-[#0B497D]"
                    />
                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(idx)}
                        className="justify-self-end p-2 rounded-lg text-rose-500 hover:bg-rose-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Acompte + Totals + French Words Preview */}
            <div className="rounded-2xl bg-[#EEF5FC]/70 border border-[#B9D2EA] p-4 space-y-2.5">
              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">ACOMPTE ({currency})</label>
                  <input
                    type="number"
                    value={acompte}
                    onChange={(e) => setAcompte(e.target.value)}
                    placeholder="0"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#0B497D]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    {lang === 'ar' ? 'الحالة' : 'Statut'}
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as 'paid' | 'pending')}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-sm font-bold text-[#0B497D]"
                  >
                    <option value="paid">{lang === 'ar' ? 'مدفوعة' : 'Payée'}</option>
                    <option value="pending">{lang === 'ar' ? 'معلّقة' : 'En attente'}</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#B9D2EA]/60 text-sm">
                <span className="font-bold text-[#0B497D]">NET A PAYER EN {currency}:</span>
                <span className="font-black text-xl text-[#0B497D] tabular-nums">
                  {liveNet.toLocaleString('en-US', { minimumFractionDigits: 2 })} {currency}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 italic" dir="ltr">
                {numberToFrenchWords(liveNet, currency)}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="py-3 rounded-xl bg-[#0B497D] hover:bg-[#135591] text-white font-extrabold text-sm transition"
              >
                {lang === 'ar' ? 'حفظ الفاتورة' : 'Enregistrer'}
              </button>
              <button
                type="button"
                onClick={() => handleSave(true)}
                className="inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-[#C81650] hover:bg-[#AE1245] text-white font-extrabold text-sm shadow-sm transition"
              >
                <FileDown className="w-4 h-4" />
                <span>{lang === 'ar' ? 'حفظ وتوليد PDF' : 'Enregistrer & PDF'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
