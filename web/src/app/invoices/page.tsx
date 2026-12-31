'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Trash2, X, Phone } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { SectionListShell } from '@/components/SectionListShell';
import { agencyRecords, type InvoiceRecord } from '@/lib/agency-records';

export default function InvoicesPage() {
  const { lang } = useLanguage();
  const [items, setItems] = useState<InvoiceRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('+222');
  const [service, setService] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<'MRU' | 'SAR' | 'EUR' | 'USD'>('MRU');
  const [status, setStatus] = useState<'paid' | 'pending'>('paid');

  const load = () => setItems(agencyRecords.getInvoices());

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return items.filter((inv) => {
      const okStatus = statusFilter === 'all' || inv.status === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return okStatus;
      return (
        okStatus &&
        `${inv.invoiceNumber} ${inv.clientName} ${inv.service} ${inv.phone}`.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !amount) return;
    agencyRecords.addInvoice({
      clientName: clientName.trim(),
      phone: phone.trim(),
      service: service.trim() || (lang === 'ar' ? 'باقة عمرة' : 'Pack Omra'),
      amount: Number(amount) || 0,
      currency,
      status,
      date: new Date().toISOString().slice(0, 10),
    });
    setClientName('');
    setPhone('+222');
    setService('');
    setAmount('');
    setModalOpen(false);
    load();
  };

  return (
    <>
      <SectionListShell
        title={lang === 'ar' ? 'الفواتير' : 'Factures'}
        actionLabel={lang === 'ar' ? 'فاتورة' : 'Facture'}
        onActionClick={() => setModalOpen(true)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={lang === 'ar' ? 'بحث عن فاتورة ...' : 'Rechercher une facture ...'}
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
            {lang === 'ar' ? 'لا توجد فواتير مسجلة بعد — اضغط (+ فاتورة) لإضافة أول فاتورة.' : 'Aucune facture enregistrée.'}
          </div>
        ) : (
          filtered.map((inv) => (
            <div
              key={inv.id}
              className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100/90 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm sm:text-base text-[#0B497D] truncate">
                    {inv.clientName}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-slate-400">
                    {inv.invoiceNumber}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                  <span>{inv.service}</span>
                  <span>• {inv.date}</span>
                  {inv.phone && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3 text-[#E6A23C]" />
                      {inv.phone}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-end">
                  <div className="font-black text-base text-[#0B497D] tabular-nums">
                    {inv.amount.toLocaleString('en-US')}{' '}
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
          ))
        )}
      </SectionListShell>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-[#0B2540]/50 backdrop-blur-xs" onClick={() => setModalOpen(false)} />
          <form
            onSubmit={handleAdd}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-[#0B497D]">
                {lang === 'ar' ? 'إضافة فاتورة جديدة' : 'Nouvelle Facture'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم العميل / المعتمر' : 'Nom du client'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
              />
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+222..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
              />
              <input
                type="text"
                value={service}
                onChange={(e) => setService(e.target.value)}
                placeholder={lang === 'ar' ? 'الخدمة (مثلاً: باقة عمرة رمضان / تذكرة جدة)' : 'Service (ex: Pack Omra)'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={lang === 'ar' ? 'المبلغ' : 'Montant'}
                  className="col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
                />
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as 'MRU' | 'SAR' | 'EUR' | 'USD')}
                  className="px-2.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] bg-white"
                >
                  <option value="MRU">MRU</option>
                  <option value="SAR">SAR</option>
                  <option value="EUR">EUR</option>
                  <option value="USD">USD</option>
                </select>
              </div>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'paid' | 'pending')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] bg-white"
              >
                <option value="paid">{lang === 'ar' ? 'مدفوعة' : 'Payée'}</option>
                <option value="pending">{lang === 'ar' ? 'معلّقة' : 'En attente'}</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#C81650] hover:bg-[#AE1245] text-white font-extrabold text-sm shadow-sm transition"
            >
              {lang === 'ar' ? 'حفظ الفاتورة' : 'Enregistrer la facture'}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
