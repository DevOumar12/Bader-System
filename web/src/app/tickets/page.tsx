'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Plane, Trash2, X, Calendar } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { SectionListShell } from '@/components/SectionListShell';
import { agencyRecords, type TicketRecord } from '@/lib/agency-records';

export default function TicketsPage() {
  const { lang } = useLanguage();
  const [items, setItems] = useState<TicketRecord[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'pending'>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [passengerName, setPassengerName] = useState('');
  const [airline, setAirline] = useState('Saudia');
  const [pnr, setPnr] = useState('');
  const [fromAirport, setFromAirport] = useState('NKC');
  const [toAirport, setToAirport] = useState('JED');
  const [travelDate, setTravelDate] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<'MRU' | 'SAR' | 'EUR' | 'USD'>('MRU');

  const load = () => setItems(agencyRecords.getTickets());

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    return items.filter((t) => {
      const okStatus = statusFilter === 'all' || t.status === statusFilter;
      const q = search.trim().toLowerCase();
      if (!q) return okStatus;
      return (
        okStatus &&
        `${t.passengerName} ${t.airline} ${t.pnr} ${t.fromAirport} ${t.toAirport}`
          .toLowerCase()
          .includes(q)
      );
    });
  }, [items, search, statusFilter]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passengerName.trim()) return;
    agencyRecords.addTicket({
      passengerName: passengerName.trim(),
      airline: airline.trim() || 'Saudia',
      pnr: pnr.trim().toUpperCase() || 'PNR001',
      fromAirport: fromAirport.trim().toUpperCase() || 'NKC',
      toAirport: toAirport.trim().toUpperCase() || 'JED',
      travelDate: travelDate || new Date().toISOString().slice(0, 10),
      price: Number(price) || 0,
      currency,
      status: 'confirmed',
    });
    setPassengerName('');
    setPnr('');
    setPrice('');
    setModalOpen(false);
    load();
  };

  return (
    <>
      <SectionListShell
        title={lang === 'ar' ? 'تذاكر السفر' : 'Billets d’Avion'}
        actionLabel={lang === 'ar' ? 'تذكرة' : 'Billet'}
        onActionClick={() => setModalOpen(true)}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder={lang === 'ar' ? 'بحث عن تذكرة أو مسافر أو PNR ...' : 'Rechercher un billet ...'}
        onRefresh={load}
        filterContent={
          <div className="flex items-center gap-2">
            {(['all', 'confirmed', 'pending'] as const).map((st) => (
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
                  : st === 'confirmed'
                    ? lang === 'ar' ? 'مؤكدة' : 'Confirmés'
                    : lang === 'ar' ? 'قيد الحجز' : 'En attente'}
              </button>
            ))}
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100 p-10 text-center text-sm font-semibold text-slate-400">
            {lang === 'ar' ? 'لا توجد تذاكر مسجلة بعد — اضغط (+ تذكرة) لإضافة أول تذكرة.' : 'Aucun billet enregistré.'}
          </div>
        ) : (
          filtered.map((t) => (
            <div
              key={t.id}
              className="rounded-2xl bg-white shadow-[0_6px_26px_rgba(11,73,125,0.08)] border border-slate-100/90 p-4 flex items-center justify-between gap-3"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm sm:text-base text-[#0B497D] truncate">
                    {t.passengerName}
                  </span>
                  <span className="font-mono text-[11px] font-extrabold px-2 py-0.5 rounded bg-[#EEF5FC] text-[#0B497D]">
                    {t.pnr}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1 font-bold text-[#0B497D]">
                    <span>{t.fromAirport}</span>
                    <Plane className="w-3.5 h-3.5 text-[#E6A23C]" />
                    <span>{t.toAirport}</span>
                  </span>
                  <span>{t.airline}</span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3 h-3 text-slate-400" />
                    {t.travelDate}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {t.price > 0 && (
                  <div className="font-black text-sm text-[#0B497D] tabular-nums">
                    {t.price.toLocaleString('en-US')}{' '}
                    <span className="text-[11px] font-bold text-[#E6A23C]">{t.currency}</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setItems(agencyRecords.deleteTicket(t.id))}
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
                {lang === 'ar' ? 'إضافة تذكرة سفر' : 'Nouveau Billet'}
              </h2>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1.5 rounded-xl hover:bg-slate-100">
                <X className="w-5 h-5 text-slate-400" />
              </button>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                required
                value={passengerName}
                onChange={(e) => setPassengerName(e.target.value)}
                placeholder={lang === 'ar' ? 'اسم المسافر' : 'Nom du passager'}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={airline}
                  onChange={(e) => setAirline(e.target.value)}
                  placeholder={lang === 'ar' ? 'شركة الطيران' : 'Compagnie'}
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
                />
                <input
                  type="text"
                  value={pnr}
                  onChange={(e) => setPnr(e.target.value.toUpperCase())}
                  placeholder="PNR (e.g. X7K9P2)"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm focus:outline-none focus:border-[#0B497D]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  maxLength={3}
                  value={fromAirport}
                  onChange={(e) => setFromAirport(e.target.value.toUpperCase())}
                  placeholder="NKC"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm focus:outline-none focus:border-[#0B497D]"
                />
                <input
                  type="text"
                  maxLength={3}
                  value={toAirport}
                  onChange={(e) => setToAirport(e.target.value.toUpperCase())}
                  placeholder="JED"
                  className="px-3.5 py-2.5 rounded-xl border border-slate-200 font-mono text-sm focus:outline-none focus:border-[#0B497D]"
                />
              </div>
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B497D]"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder={lang === 'ar' ? 'السعر' : 'Prix'}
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
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#C81650] hover:bg-[#AE1245] text-white font-extrabold text-sm shadow-sm transition"
            >
              {lang === 'ar' ? 'حفظ التذكرة' : 'Enregistrer le billet'}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
