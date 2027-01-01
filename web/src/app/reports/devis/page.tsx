'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Trash2, X, Plus, FileDown } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { SectionListShell } from '@/components/SectionListShell';
import {
  agencyRecords,
  type DevisLineItem,
  type DevisRecord,
} from '@/lib/agency-records';
import { numberToFrenchWords, openDevisPdf } from '@/lib/pdf-documents';

const EMPTY_DEVIS_ROW: DevisLineItem = {
  quantity: 1,
  designation: 'Titre de transport aérien en classe ECO',
  parcours: 'NKC-CMN-CDG-CMN-NKC',
  passengerName: '',
  unitPrice: 0,
};

export default function DevisPage() {
  const { lang } = useLanguage();
  const [items, setItems] = useState<DevisRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'accepted'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  // Official Devis fields
  const [clientName, setClientName] = useState('');
  const [devisNumber, setDevisNumber] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [currency, setCurrency] = useState<'MRU' | 'SAR' | 'EUR' | 'USD'>('MRU');
  const [rows, setRows] = useState<DevisLineItem[]>([{ ...EMPTY_DEVIS_ROW }]);

  const load = () => setItems(agencyRecords.getDevis());

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return items.filter((d) => {
      const okStatus = statusFilter === 'all' || d.status === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return okStatus;
      const rowText = (d.items || [])
        .map((r) => `${r.designation} ${r.parcours} ${r.passengerName}`)
        .join(' ');
      return (
        okStatus &&
        `${d.devisNumber} ${d.clientName} ${d.description} ${rowText}`.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const liveTotal = rows.reduce(
    (sum, r) => sum + (Number(r.quantity) || 1) * (Number(r.unitPrice) || 0),
    0
  );

  const updateRow = (idx: number, patch: Partial<DevisLineItem>) => {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const removeRow = (idx: number) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev));
  };

  const handleSave = (andPrintPdf: boolean) => {
    if (!clientName.trim()) return;
    const validRows = rows.filter((r) => r.designation.trim() || Number(r.unitPrice) > 0);
    if (validRows.length === 0) return;

    const created = agencyRecords.addDevis({
      devisNumber: devisNumber.trim() || undefined,
      clientName: clientName.trim(),
      phone: '',
      description: validRows[0].parcours || validRows[0].designation,
      amount: liveTotal,
      currency,
      date,
      validUntil: date,
      status: 'draft',
      items: validRows.map((r) => ({
        quantity: Math.max(1, Number(r.quantity) || 1),
        designation: r.designation.trim() || 'Titre de transport aérien en classe ECO',
        parcours: r.parcours.trim().toUpperCase(),
        passengerName: r.passengerName.trim(),
        unitPrice: Number(r.unitPrice) || 0,
      })),
    });

    setClientName('');
    setDevisNumber('');
    setRows([{ ...EMPTY_DEVIS_ROW }]);
    setModalOpen(false);
    load();

    if (andPrintPdf) {
      openDevisPdf(created);
    }
  };

  return (
    <>
      <SectionListShell
        title="Devis"
        backHref="/reports"
        actionLabel={lang === 'ar' ? 'عرض سعر' : 'Devis'}
        onActionClick={() => setModalOpen(true)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={lang === 'ar' ? 'بحث في عروض الأسعار (عميل / مسار / رقم) ...' : 'Rechercher un devis ...'}
        onRefresh={load}
        filterContent={
          <div className="flex items-center gap-2">
            {(['all', 'accepted', 'draft'] as const).map((st) => (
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
                  ? lang === 'ar' ? 'الكل' : 'Tous'
                  : st === 'accepted'
                    ? lang === 'ar' ? 'مقبول' : 'Acceptés'
                    : lang === 'ar' ? 'مسودة' : 'Brouillon'}
              </button>
            ))}
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100 p-10 text-center text-sm font-semibold text-slate-400">
            {lang === 'ar'
              ? 'لا توجد عروض أسعار بعد — اضغط (+ عرض سعر) لإنشاء Devis PDF.'
              : 'Aucun devis enregistré.'}
          </div>
        ) : (
          filtered.map((d) => (
            <div
              key={d.id}
              className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100/90 p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-extrabold text-sm sm:text-base text-[#0B497D] truncate">
                      {d.clientName}
                    </span>
                    <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#EEF5FC] text-[#0B497D]">
                      N° {d.devisNumber}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                    <span>{d.date || d.validUntil}</span>
                    {d.items && d.items.length > 0 && (
                      <span>
                        • {d.items.length} {lang === 'ar' ? 'بند' : 'ligne(s)'}
                      </span>
                    )}
                    {d.description && <span className="truncate">• {d.description}</span>}
                  </div>
                </div>

                <div className="text-end shrink-0">
                  <div className="font-black text-base text-[#0B497D] tabular-nums">
                    {d.amount.toLocaleString('en-US')}{' '}
                    <span className="text-xs font-bold text-[#E6A23C]">{d.currency}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setItems(agencyRecords.toggleDevisStatus(d.id))}
                    className={`mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                      d.status === 'accepted'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {d.status === 'accepted' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                    <span>
                      {d.status === 'accepted'
                        ? lang === 'ar' ? 'مقبول' : 'Accepté'
                        : lang === 'ar' ? 'مسودة' : 'Brouillon'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Action Footer: PDF Download + Delete */}
              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => openDevisPdf(d)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0B497D] hover:bg-[#135591] text-white text-xs font-extrabold shadow-2xs transition"
                >
                  <FileDown className="w-3.5 h-3.5 text-[#E6A23C]" />
                  <span>{lang === 'ar' ? 'تحميل / طباعة PDF' : 'Télécharger PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setItems(agencyRecords.deleteDevis(d.id))}
                  aria-label="Delete"
                  className="p-2 rounded-xl text-slate-300 hover:text-[#C81650] hover:bg-rose-50 transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </SectionListShell>

      {/* Official Devis Creation Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-[#0B2540]/55 backdrop-blur-xs" onClick={() => setModalOpen(false)} />
          <div className="relative z-10 w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-white rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-black text-[#0B497D]">
                {lang === 'ar' ? 'إنشاء عرض سعر جديد (DEVIS PDF)' : 'Nouveau Devis PDF'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            {/* Client + Devis N° + Date */}
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-500 mb-1">CLIENT *</label>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Ex: Centre Hospitalier National"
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
                  Devis N° ({lang === 'ar' ? 'اختياري — يُولّد تلقائياً' : 'auto si vide'})
                </label>
                <input
                  type="text"
                  value={devisNumber}
                  onChange={(e) => setDevisNumber(e.target.value)}
                  placeholder="10002336/ABK/01/27"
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

            {/* Dynamic Devis Rows */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0B497D]">
                  {lang === 'ar' ? 'بنود عرض السعر (QUANTITE / DESIGNATION / PARCOURS / PASSAGER / P.U)' : 'Lignes du devis'}
                </span>
                <button
                  type="button"
                  onClick={() => setRows((prev) => [...prev, { ...EMPTY_DEVIS_ROW }])}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EEF5FC] text-[#0B497D] text-xs font-bold hover:bg-[#dcebfb]"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'إضافة بند' : 'Ajouter ligne'}</span>
                </button>
              </div>

              {rows.map((row, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3 space-y-2.5"
                >
                  <div className="grid grid-cols-4 gap-2">
                    <input
                      type="number"
                      min={1}
                      value={row.quantity}
                      onChange={(e) => updateRow(idx, { quantity: Number(e.target.value) || 1 })}
                      placeholder="QTE"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0B497D]"
                    />
                    <input
                      type="text"
                      value={row.designation}
                      onChange={(e) => updateRow(idx, { designation: e.target.value })}
                      placeholder="DESIGNATION (Titre de transport aérien...)"
                      className="col-span-3 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#0B497D]"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 items-center">
                    <input
                      type="text"
                      value={row.parcours}
                      onChange={(e) => updateRow(idx, { parcours: e.target.value.toUpperCase() })}
                      placeholder="PARCOURS (NKC-CMN-CDG...)"
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white font-mono text-xs text-[#0B497D]"
                    />
                    <input
                      type="text"
                      value={row.passengerName}
                      onChange={(e) => updateRow(idx, { passengerName: e.target.value })}
                      placeholder="En faveur: Mr ..."
                      className="px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs text-[#0B497D]"
                    />
                    <input
                      type="number"
                      value={row.unitPrice || ''}
                      onChange={(e) => updateRow(idx, { unitPrice: Number(e.target.value) || 0 })}
                      placeholder="P/UNITAIRE"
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

            {/* Live Total + Auto French Words Preview */}
            <div className="rounded-2xl bg-[#EEF5FC]/70 border border-[#B9D2EA] p-4 space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-[#0B497D]">TOTAL EN {currency}:</span>
                <span className="font-black text-xl text-[#0B497D] tabular-nums">
                  {liveTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} {currency}
                </span>
              </div>
              <div className="text-[11px] text-slate-600 italic" dir="ltr">
                Arrêté le présent devis à la somme de: {numberToFrenchWords(liveTotal, currency)}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleSave(false)}
                className="py-3 rounded-xl bg-[#0B497D] hover:bg-[#135591] text-white font-extrabold text-sm transition"
              >
                {lang === 'ar' ? 'حفظ عرض السعر' : 'Enregistrer'}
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
