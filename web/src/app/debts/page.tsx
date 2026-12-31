'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Clock, Trash2, X, Phone } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { SectionListShell } from '@/components/SectionListShell';
import { agencyRecords, type DebtRecord } from '@/lib/agency-records';

export default function DebtsPage() {
  const { lang } = useLanguage();
  const [items, setItems] = useState<DebtRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'settled'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [clientName, setClientName] = useState('');
  const [phone, setPhone] = useState('+222');
  const [reason, setReason] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [paidAmount, setPaidAmount] = useState('0');
  const [currency, setCurrency] = useState<'MRU' | 'SAR' | 'EUR' | 'USD'>('MRU');
  const [dueDate, setDueDate] = useState('');

  const load = () => setItems(agencyRecords.getDebts());

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return items.filter((d) => {
      const okStatus = statusFilter === 'all' || d.status === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return okStatus;
      return (
        okStatus &&
        `${d.clientName} ${d.phone} ${d.reason}`.toLowerCase().includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientName.trim() || !totalAmount) return;
    agencyRecords.addDebt({
      clientName: clientName.trim(),
      phone: phone.trim(),
      reason: reason.trim() || (lang === 'ar' ? 'رصيد متبقي' : 'Solde restant'),
      totalAmount: Number(totalAmount) || 0,
      paidAmount: Number(paidAmount) || 0,
      currency,
      dueDate: dueDate || new Date().toISOString().slice(0, 10),
    });
    setClientName('');
    setPhone('+222');
    setReason('');
    setTotalAmount('');
    setPaidAmount('0');
    setModalOpen(false);
    load();
  };

  return (
    <>
      <SectionListShell
        title={lang === 'ar' ? 'دفتر الديون' : 'Carnet des Créances'}
        actionLabel={lang === 'ar' ? 'دين' : 'Créance'}
        onActionClick={() => setModalOpen(true)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={lang === 'ar' ? 'بحث في دفتر الديون ...' : 'Rechercher une créance ...'}
        onRefresh={load}
        filterContent={
          <div className="flex items-center gap-2">
            {(['all', 'open', 'settled'] as const).map((st) => (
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
                  : st === 'open'
                    ? lang === 'ar' ? 'غير مسددة' : 'En cours'
                    : lang === 'ar' ? 'مسددة' : 'Soldées'}
              </button>
            ))}
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100 p-10 text-center text-sm font-semibold text-slate-400">
            {lang === 'ar' ? 'لا توجد ديون مسجلة بعد — اضغط (+ دين) لإضافة سجل جديد.' : 'Aucune créance enregistrée.'}
          </div>
        ) : (
          filtered.map((d) => {
            const remaining = Math.max(0, d.totalAmount - d.paidAmount);
            return (
              <div
                key={d.id}
                className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100/90 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="font-extrabold text-sm sm:text-base text-[#0B497D] truncate">
                    {d.clientName}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                    <span>{d.reason}</span>
                    {d.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3 h-3 text-[#E6A23C]" />
                        {d.phone}
                      </span>
                    )}
                    <span>• {d.dueDate}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-end">
                    <div className="font-black text-base text-[#C81650] tabular-nums">
                      {remaining.toLocaleString('en-US')}{' '}
                      <span className="text-xs font-bold text-slate-500">{d.currency}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setItems(agencyRecords.settleDebt(d.id))}
                      className={`mt-1 inline-flex items-center gap-1 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full border ${
                        d.status === 'settled'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-700 border-amber-200'
                      }`}
                    >
                      {d.status === 'settled' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      <span>
                        {d.status === 'settled'
                          ? lang === 'ar' ? 'مسدد' : 'Soldé'
                          : lang === 'ar' ? 'متبقي' : 'Restant'}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setItems(agencyRecords.deleteDebt(d.id))}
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="absolute inset-0 bg-[#0B2540]/50 backdrop-blur-xs" onClick={() => setModalOpen(false)} />
          <form
            onSubmit={handleAdd}
            className="relative z-10 w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-[#0B497D]">
                {lang === 'ar' ? 'إضافة دين جديد' : 'Nouvelle Créance'}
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
                placeholder={lang === 'ar' ? 'اسم العميل' : 'Nom du client'}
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
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={lang === 'ar' ? 'السبب / البيان' : 'Motif'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  required
                  value={totalAmount}
                  onChange={(e) => setTotalAmount(e.target.value)}
                  placeholder={lang === 'ar' ? 'إجمالي المبلغ' : 'Montant total'}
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
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={paidAmount}
                  onChange={(e) => setPaidAmount(e.target.value)}
                  placeholder={lang === 'ar' ? 'المدفوع' : 'Payé'}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
                />
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#C81650] hover:bg-[#AE1245] text-white font-extrabold text-sm shadow-sm transition"
            >
              {lang === 'ar' ? 'حفظ في دفتر الديون' : 'Enregistrer'}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
