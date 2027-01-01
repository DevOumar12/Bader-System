'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Trash2, X, Calendar } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { SectionListShell } from '@/components/SectionListShell';
import { agencyRecords, type StatementRecord } from '@/lib/agency-records';

export default function StatementPage() {
  const { lang } = useLanguage();
  const [items, setItems] = useState<StatementRecord[]>([]);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [accountName, setAccountName] = useState('');
  const [period, setPeriod] = useState('');
  const [totalDebit, setTotalDebit] = useState('');
  const [totalCredit, setTotalCredit] = useState('');
  const [currency, setCurrency] = useState<'MRU' | 'SAR' | 'EUR' | 'USD'>('MRU');

  const load = () => setItems(agencyRecords.getStatements());

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((s) =>
      `${s.refNumber} ${s.accountName} ${s.period}`.toLowerCase().includes(q)
    );
  }, [items, search]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountName.trim()) return;
    agencyRecords.addStatement({
      accountName: accountName.trim(),
      period: period.trim() || new Date().toISOString().slice(0, 7),
      totalDebit: Number(totalDebit) || 0,
      totalCredit: Number(totalCredit) || 0,
      currency,
      date: new Date().toISOString().slice(0, 10),
    });
    setAccountName('');
    setPeriod('');
    setTotalDebit('');
    setTotalCredit('');
    setModalOpen(false);
    load();
  };

  return (
    <>
      <SectionListShell
        title="Relevé de compte"
        backHref="/reports"
        actionLabel={lang === 'ar' ? 'كشف حساب' : 'Relevé'}
        onActionClick={() => setModalOpen(true)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={lang === 'ar' ? 'بحث في كشوف الحساب ...' : 'Rechercher un relevé ...'}
        onRefresh={load}
      >
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100 p-10 text-center text-sm font-semibold text-slate-400">
            {lang === 'ar'
              ? 'لا توجد كشوف حساب بعد — اضغط (+ كشف حساب) لإضافة كشف جديد.'
              : 'Aucun relevé de compte enregistré.'}
          </div>
        ) : (
          filtered.map((st) => {
            const balance = st.totalCredit - st.totalDebit;
            return (
              <div
                key={st.id}
                className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100/90 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-sm sm:text-base text-[#0B497D] truncate">
                      {st.accountName}
                    </span>
                    <span className="font-mono text-[11px] font-bold text-slate-400">
                      {st.refNumber}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-[#E6A23C]" />
                      {st.period}
                    </span>
                    <span>
                      {lang === 'ar' ? 'دائن:' : 'Crédit:'}{' '}
                      <strong className="text-emerald-700">{st.totalCredit.toLocaleString('en-US')}</strong>
                    </span>
                    <span>
                      {lang === 'ar' ? 'مدين:' : 'Débit:'}{' '}
                      <strong className="text-[#C81650]">{st.totalDebit.toLocaleString('en-US')}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-end">
                    <div className="text-[10px] font-bold text-slate-400">
                      {lang === 'ar' ? 'الرصيد' : 'Solde'}
                    </div>
                    <div
                      className={`font-black text-base tabular-nums ${
                        balance >= 0 ? 'text-emerald-700' : 'text-[#C81650]'
                      }`}
                    >
                      {balance.toLocaleString('en-US')}{' '}
                      <span className="text-xs font-bold text-[#E6A23C]">{st.currency}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setItems(agencyRecords.deleteStatement(st.id))}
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
                {lang === 'ar' ? 'إنشاء كشف حساب (Relevé de compte)' : 'Nouveau Relevé de compte'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم العميل أو الحساب' : 'Nom du compte / client'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
              />
              <input
                type="text"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                placeholder={lang === 'ar' ? 'الفترة (مثلاً: يناير 2027)' : 'Période (ex: Janvier 2027)'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  value={totalCredit}
                  onChange={(e) => setTotalCredit(e.target.value)}
                  placeholder={lang === 'ar' ? 'إجمالي الدائن (المدفوع)' : 'Total Crédit'}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
                />
                <input
                  type="number"
                  value={totalDebit}
                  onChange={(e) => setTotalDebit(e.target.value)}
                  placeholder={lang === 'ar' ? 'إجمالي المدين (المستحق)' : 'Total Débit'}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
                />
              </div>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'MRU' | 'SAR' | 'EUR' | 'USD')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-[#0B497D] bg-white"
              >
                <option value="MRU">MRU</option>
                <option value="SAR">SAR</option>
                <option value="EUR">EUR</option>
                <option value="USD">USD</option>
              </select>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#C81650] hover:bg-[#AE1245] text-white font-extrabold text-sm shadow-sm transition"
            >
              {lang === 'ar' ? 'حفظ كشف الحساب' : 'Enregistrer le relevé'}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
