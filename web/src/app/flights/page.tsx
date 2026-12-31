'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Plane,
  Search,
  RefreshCw,
  Clock,
  MapPin,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  PlaneTakeoff,
  PlaneLanding,
  Luggage,
  Info,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import type { FlightRadarItem } from '@/app/api/flights/route';

const QUICK_AIRPORTS = [
  { code: 'NKC', labelAr: 'نواكشوط', labelFr: 'Nouakchott' },
  { code: 'JED', labelAr: 'جدة', labelFr: 'Jeddah' },
  { code: 'MED', labelAr: 'المدينة المنورة', labelFr: 'Médine' },
  { code: 'CMN', labelAr: 'الدار البيضاء', labelFr: 'Casablanca' },
  { code: 'IST', labelAr: 'إسطنبول', labelFr: 'Istanbul' },
];

function AirlineLogo({ iata, name, size = 'md' }: { iata: string; name: string; size?: 'md' | 'lg' }) {
  const [failed, setFailed] = useState(false);
  const code = (iata || '').trim().toUpperCase();
  const dim = size === 'lg' ? 'w-14 h-14 rounded-2xl' : 'w-11 h-11 rounded-xl';

  if (!code || code.length < 2 || failed) {
    return (
      <div
        className={`${dim} bg-[#EEF5FC] border border-slate-200/70 text-[#0B497D] font-black text-xs flex items-center justify-center shrink-0`}
      >
        {code || '✈'}
      </div>
    );
  }

  return (
    <div
      className={`${dim} bg-white border border-slate-200/80 p-1.5 flex items-center justify-center shrink-0 shadow-2xs overflow-hidden`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://images.kiwi.com/airlines/64/${encodeURIComponent(code)}.png`}
        alt={name}
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export default function FlightsPage() {
  const { lang, dir } = useLanguage();
  const [searchInput, setSearchInput] = useState('');
  const [activeAirport, setActiveAirport] = useState('NKC');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'scheduled' | 'landed'>('all');

  const [flights, setFlights] = useState<FlightRadarItem[]>([]);
  const [selectedFlight, setSelectedFlight] = useState<FlightRadarItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const loadFlights = useCallback(
    async (opts?: { q?: string; airport?: string; status?: string }) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        const qVal = (opts?.q ?? searchInput).trim();
        const airportVal = opts?.airport !== undefined ? opts.airport : activeAirport;
        const statusVal = opts?.status ?? statusFilter;

        if (qVal) {
          params.set('q', qVal);
        } else if (airportVal) {
          params.set('dep_iata', airportVal);
        }
        if (statusVal && statusVal !== 'all') {
          params.set('status', statusVal);
        }

        const res = await fetch(`/api/flights?${params.toString()}`);
        const json = (await res.json()) as {
          flights?: FlightRadarItem[];
          error?: string;
        };

        if (!res.ok) {
          throw new Error(json.error || 'تعذّر تحميل بيانات الرحلات');
        }
        setFlights(json.flights || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'تعذّر تحميل بيانات الرحلات');
      } finally {
        setLoading(false);
      }
    },
    [searchInput, activeAirport, statusFilter]
  );

  useEffect(() => {
    loadFlights({ airport: activeAirport, status: statusFilter });
  }, [activeAirport, statusFilter, loadFlights]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadFlights({ q: searchInput, airport: '' });
  };

  const formatTime = (iso?: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(11, 16) || '—';
    return d.toLocaleTimeString(lang === 'ar' ? 'en-GB' : 'fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDate = (iso?: string | null) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(0, 10) || '—';
    return d.toLocaleDateString(lang === 'ar' ? 'ar-SA' : 'fr-FR', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  };

  const statusMeta = (status: FlightRadarItem['status']) => {
    switch (status) {
      case 'active':
        return {
          label: lang === 'ar' ? 'في الجو الآن' : 'En vol',
          cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          dot: 'bg-emerald-500 animate-pulse',
        };
      case 'scheduled':
        return {
          label: lang === 'ar' ? 'مجدولة' : 'Prévu',
          cls: 'bg-sky-50 text-[#0B497D] border-sky-200',
          dot: 'bg-sky-500',
        };
      case 'landed':
        return {
          label: lang === 'ar' ? 'هبطت' : 'Atterri',
          cls: 'bg-slate-100 text-slate-600 border-slate-200',
          dot: 'bg-slate-400',
        };
      case 'cancelled':
        return {
          label: lang === 'ar' ? 'ملغاة' : 'Annulé',
          cls: 'bg-rose-50 text-[#C82A5B] border-rose-200',
          dot: 'bg-[#C82A5B]',
        };
      default:
        return {
          label: lang === 'ar' ? 'متأخرة' : 'Retardé',
          cls: 'bg-amber-50 text-amber-700 border-amber-200',
          dot: 'bg-amber-500',
        };
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Header Banner */}
      <section className="rounded-[24px] bg-gradient-to-l from-[#0B497D] via-[#0E538C] to-[#135C9B] p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(11,73,125,0.22)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#E6A23C] bg-white/10 px-3 py-1 rounded-full mb-2">
              <Plane className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'متابعة مباشرة للرحلات' : 'Suivi des vols en direct'}</span>
            </div>
            <h1 className="text-2xl font-black">
              {lang === 'ar' ? 'تتبع الرحلات الجوية' : 'Suivi des Vols'}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/85 mt-0.5">
              {lang === 'ar'
                ? 'تتبع رحلات العمرة والطيران من وإلى نواكشوط، جدة، المدينة المنورة والعالم'
                : 'Suivez les vols Omra et internationaux (NKC, JED, MED, CMN, IST)'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadFlights()}
            disabled={loading}
            className="p-2.5 rounded-xl bg-white/12 hover:bg-white/20 text-[#E6A23C] transition disabled:opacity-50 shrink-0"
            aria-label="Refresh flights"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Search Bar */}
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute start-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value.toUpperCase())}
              placeholder={
                lang === 'ar'
                  ? 'ابحث برقم الرحلة (مثل SV452 أو L6104) أو رمز المطار (NKC, JED)...'
                  : 'N° de vol (ex: SV452, L6104) ou aéroport (NKC, JED)...'
              }
              className="w-full ps-10 pe-4 py-3 rounded-2xl bg-white text-[#0B497D] placeholder:text-slate-400 text-sm font-bold focus:outline-none shadow-sm"
            />
          </div>
          <button
            type="submit"
            className="px-5 py-3 rounded-2xl bg-[#E6A23C] hover:bg-[#f0b04e] text-[#0B2540] font-extrabold text-sm shadow-sm transition shrink-0"
          >
            {lang === 'ar' ? 'بحث' : 'Chercher'}
          </button>
        </form>

        {/* Quick Airport Pills */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {QUICK_AIRPORTS.map((ap) => {
            const selected = activeAirport === ap.code && !searchInput;
            return (
              <button
                key={ap.code}
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setActiveAirport(ap.code);
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition shrink-0 ${
                  selected
                    ? 'bg-[#E6A23C] text-[#0B2540]'
                    : 'bg-white/12 text-white hover:bg-white/20'
                }`}
              >
                <MapPin className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? ap.labelAr : ap.labelFr}</span>
                <span className="font-mono opacity-80">({ap.code})</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Status Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        {(
          [
            { id: 'all', ar: 'جميع الرحلات', fr: 'Tous les vols' },
            { id: 'active', ar: 'في الجو الآن', fr: 'En vol' },
            { id: 'scheduled', ar: 'مجدولة', fr: 'Prévus' },
            { id: 'landed', ar: 'هبطت', fr: 'Atterris' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setStatusFilter(tab.id)}
            className={`px-4 py-2 rounded-full text-xs font-bold whitespace-nowrap border transition ${
              statusFilter === tab.id
                ? 'bg-[#0B497D] text-white border-[#0B497D] shadow-xs'
                : 'bg-white text-slate-600 border-slate-200 hover:border-[#0B497D]/40'
            }`}
          >
            {lang === 'ar' ? tab.ar : tab.fr}
          </button>
        ))}
      </div>

      {/* Error */}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-[#C82A5B] text-xs font-bold">
          {error}
        </div>
      )}

      {/* Flights List */}
      {loading ? (
        <div className="bg-white rounded-[22px] border border-slate-200/80 p-12 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-7 h-7 animate-spin text-[#0B497D]" />
          <span className="text-xs font-semibold">
            {lang === 'ar' ? 'جاري تحميل بيانات الرحلات...' : 'Chargement des vols...'}
          </span>
        </div>
      ) : flights.length === 0 ? (
        <div className="bg-white rounded-[22px] border border-slate-200/80 p-10 text-center space-y-2">
          <Plane className="w-8 h-8 text-slate-300 mx-auto" />
          <div className="text-sm font-bold text-[#0B497D]">
            {lang === 'ar' ? 'لا توجد رحلات مطابقة للبحث حالياً' : 'Aucun vol trouvé pour cette recherche'}
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {flights.map((flight) => {
            const st = statusMeta(flight.status);
            return (
              <button
                key={flight.id}
                type="button"
                onClick={() => setSelectedFlight(flight)}
                className="w-full text-start bg-white hover:bg-[#FAFBFD] rounded-[22px] border border-slate-200/80 hover:border-[#0B497D]/30 shadow-[0_8px_24px_rgba(11,73,125,0.06)] hover:shadow-[0_12px_30px_rgba(11,73,125,0.10)] p-4 sm:p-5 space-y-4 transition active:scale-[0.99]"
              >
                {/* Top Row: Airline Logo + Name + Flight Number + Status Badge */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <AirlineLogo iata={flight.airlineIata} name={flight.airlineName} />
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#0B497D] truncate">
                        {flight.airlineName}
                      </div>
                      <div className="text-xs font-mono font-bold text-[#C82A5B] flex items-center gap-2">
                        <span>{flight.flightNumber}</span>
                        {flight.aircraftModel && (
                          <span className="font-sans text-[11px] text-slate-400 font-medium truncate">
                            • {flight.aircraftModel}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border shrink-0 ${st.cls}`}
                  >
                    <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                    {st.label}
                  </span>
                </div>

                {/* Route Visual: Departure -> Plane -> Arrival */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 bg-[#F8FAFC] rounded-2xl p-3.5">
                  <div className="text-start min-w-0">
                    <div className="text-2xl font-black text-[#0B497D] font-mono leading-none">
                      {flight.departureIata}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-1">
                      {flight.departureAirport}
                    </div>
                    <div className="text-xs font-extrabold text-[#0B497D] mt-1 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#E6A23C]" />
                      <span>{formatTime(flight.departureTime)}</span>
                    </div>
                  </div>

                  <div className="flex flex-col items-center px-2">
                    <div className="flex items-center gap-1.5 text-[#0B497D]">
                      <span className="w-6 sm:w-10 h-[2px] border-t-2 border-dashed border-[#0B497D]/30" />
                      <Plane className="w-5 h-5 text-[#E6A23C] -rotate-45 rtl:rotate-45" />
                      <span className="w-6 sm:w-10 h-[2px] border-t-2 border-dashed border-[#0B497D]/30" />
                    </div>
                  </div>

                  <div className="text-end min-w-0">
                    <div className="text-2xl font-black text-[#0B497D] font-mono leading-none">
                      {flight.arrivalIata}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate mt-1">
                      {flight.arrivalAirport}
                    </div>
                    <div className="text-xs font-extrabold text-[#0B497D] mt-1 inline-flex items-center justify-end gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#E6A23C]" />
                      <span>{formatTime(flight.arrivalTime)}</span>
                    </div>
                  </div>
                </div>

                {/* Footer Hint */}
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                  <div className="flex flex-wrap items-center gap-3">
                    {flight.departureTerminal && (
                      <span>
                        {lang === 'ar' ? 'الصالة:' : 'Terminal:'}{' '}
                        <strong className="text-[#0B497D]">{flight.departureTerminal}</strong>
                      </span>
                    )}
                    {flight.departureGate && (
                      <span>
                        {lang === 'ar' ? 'البوابة:' : 'Porte:'}{' '}
                        <strong className="text-[#0B497D]">{flight.departureGate}</strong>
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[#0B497D] font-bold">
                    <span>{lang === 'ar' ? 'التفاصيل' : 'Détails'}</span>
                    <ChevronIcon className="w-3.5 h-3.5 text-[#E6A23C]" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Full Flight Details Modal / Bottom Sheet */}
      {selectedFlight && (() => {
        const st = statusMeta(selectedFlight.status);
        return (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
            <div
              className="absolute inset-0 bg-[#0B2540]/55 backdrop-blur-xs"
              onClick={() => setSelectedFlight(null)}
            />
            <div className="relative z-10 w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-white rounded-t-[28px] sm:rounded-[28px] shadow-2xl border border-slate-200/80">
              {/* Top Header */}
              <div className="sticky top-0 z-10 bg-gradient-to-l from-[#0B497D] to-[#135591] text-white p-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <AirlineLogo
                    iata={selectedFlight.airlineIata}
                    name={selectedFlight.airlineName}
                    size="lg"
                  />
                  <div className="min-w-0">
                    <div className="font-black text-base truncate">{selectedFlight.airlineName}</div>
                    <div className="text-xs font-mono font-bold text-[#FCECD7] flex items-center gap-2 mt-0.5">
                      <span>{selectedFlight.flightNumber}</span>
                      {selectedFlight.callSign && (
                        <span className="opacity-80">({selectedFlight.callSign})</span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedFlight(null)}
                  className="p-2 rounded-xl bg-white/15 hover:bg-white/25 text-white transition shrink-0"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-5 space-y-5">
                {/* Status + Date Bar */}
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold border ${st.cls}`}
                  >
                    <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                    {st.label}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    {formatDate(selectedFlight.departureTime || selectedFlight.arrivalTime)}
                  </span>
                </div>

                {/* Departure & Arrival Full Cards */}
                <div className="grid sm:grid-cols-2 gap-3.5">
                  {/* Departure Card */}
                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/70 p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0B497D]">
                      <PlaneTakeoff className="w-4 h-4 text-[#E6A23C]" />
                      <span>{lang === 'ar' ? 'المغادرة' : 'Départ'}</span>
                    </div>
                    <div>
                      <div className="text-2xl font-black text-[#0B497D] font-mono leading-none">
                        {selectedFlight.departureIata}
                        {selectedFlight.departureIcao && (
                          <span className="text-xs text-slate-400 font-semibold ms-1.5">
                            / {selectedFlight.departureIcao}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 mt-1">
                        {selectedFlight.departureAirport}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-200/70 space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">{lang === 'ar' ? 'الوقت المجدول:' : 'Prévu :'}</span>
                        <strong className="text-[#0B497D] font-mono">
                          {formatTime(selectedFlight.departureScheduled || selectedFlight.departureTime)}
                        </strong>
                      </div>
                      {selectedFlight.departureRevised && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">{lang === 'ar' ? 'الوقت المحدّث:' : 'Estimé :'}</span>
                          <strong className="text-[#C82A5B] font-mono">
                            {formatTime(selectedFlight.departureRevised)}
                          </strong>
                        </div>
                      )}
                      {selectedFlight.departureRunway && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">{lang === 'ar' ? 'الإقلاع الفعلي:' : 'Piste :'}</span>
                          <strong className="text-emerald-700 font-mono">
                            {formatTime(selectedFlight.departureRunway)}
                          </strong>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-500">{lang === 'ar' ? 'الصالة / البوابة:' : 'Terminal / Porte :'}</span>
                        <strong className="text-[#0B497D]">
                          {selectedFlight.departureTerminal || '—'} / {selectedFlight.departureGate || '—'}
                        </strong>
                      </div>
                      {selectedFlight.departureCheckInDesk && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">{lang === 'ar' ? 'كاونتر التسجيل:' : 'Comptoir :'}</span>
                          <strong className="text-[#0B497D]">{selectedFlight.departureCheckInDesk}</strong>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Arrival Card */}
                  <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/70 p-4 space-y-2.5">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0B497D]">
                      <PlaneLanding className="w-4 h-4 text-[#C82A5B]" />
                      <span>{lang === 'ar' ? 'الوصول' : 'Arrivée'}</span>
                    </div>
                    <div>
                      <div className="text-2xl font-black text-[#0B497D] font-mono leading-none">
                        {selectedFlight.arrivalIata}
                        {selectedFlight.arrivalIcao && (
                          <span className="text-xs text-slate-400 font-semibold ms-1.5">
                            / {selectedFlight.arrivalIcao}
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-slate-600 mt-1">
                        {selectedFlight.arrivalAirport}
                      </div>
                    </div>
                    <div className="pt-2 border-t border-slate-200/70 space-y-1 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-500">{lang === 'ar' ? 'الوقت المجدول:' : 'Prévu :'}</span>
                        <strong className="text-[#0B497D] font-mono">
                          {formatTime(selectedFlight.arrivalScheduled || selectedFlight.arrivalTime)}
                        </strong>
                      </div>
                      {selectedFlight.arrivalRevised && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">{lang === 'ar' ? 'الوقت المحدّث:' : 'Estimé :'}</span>
                          <strong className="text-[#C82A5B] font-mono">
                            {formatTime(selectedFlight.arrivalRevised)}
                          </strong>
                        </div>
                      )}
                      {selectedFlight.arrivalRunway && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">{lang === 'ar' ? 'الهبوط الفعلي:' : 'Piste :'}</span>
                          <strong className="text-emerald-700 font-mono">
                            {formatTime(selectedFlight.arrivalRunway)}
                          </strong>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <span className="text-slate-500">{lang === 'ar' ? 'الصالة / البوابة:' : 'Terminal / Porte :'}</span>
                        <strong className="text-[#0B497D]">
                          {selectedFlight.arrivalTerminal || '—'} / {selectedFlight.arrivalGate || '—'}
                        </strong>
                      </div>
                      {selectedFlight.arrivalBaggageBelt && (
                        <div className="flex justify-between items-center">
                          <span className="text-slate-500 inline-flex items-center gap-1">
                            <Luggage className="w-3.5 h-3.5 text-[#E6A23C]" />
                            {lang === 'ar' ? 'سير الأمتعة:' : 'Bagages :'}
                          </span>
                          <strong className="text-[#0B497D]">{selectedFlight.arrivalBaggageBelt}</strong>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Aircraft & Flight Extra Info */}
                <div className="rounded-2xl bg-[#EEF5FC]/60 border border-[#0B497D]/10 p-4 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#0B497D]">
                    <Info className="w-4 h-4 text-[#E6A23C]" />
                    <span>{lang === 'ar' ? 'معلومات الطائرة والرحلة' : 'Informations appareil & vol'}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 text-xs pt-1">
                    <div>
                      <div className="text-slate-500">{lang === 'ar' ? 'طراز الطائرة' : 'Appareil'}</div>
                      <div className="font-extrabold text-[#0B497D] mt-0.5">
                        {selectedFlight.aircraftModel || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">{lang === 'ar' ? 'تسجيل الطائرة' : 'Immatriculation'}</div>
                      <div className="font-extrabold font-mono text-[#0B497D] mt-0.5">
                        {selectedFlight.aircraftReg || '—'}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">{lang === 'ar' ? 'رمز شركة الطيران' : 'Code compagnie'}</div>
                      <div className="font-extrabold font-mono text-[#0B497D] mt-0.5">
                        {selectedFlight.airlineIata}
                        {selectedFlight.airlineIcao ? ` / ${selectedFlight.airlineIcao}` : ''}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">{lang === 'ar' ? 'حالة الرحلة التفصيلية' : 'Statut détaillé'}</div>
                      <div className="font-extrabold text-[#0B497D] mt-0.5">
                        {selectedFlight.rawStatus || st.label}
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedFlight(null)}
                  className="w-full py-3 rounded-2xl bg-[#0B497D] hover:bg-[#135591] text-white font-extrabold text-sm transition"
                >
                  {lang === 'ar' ? 'إغلاق' : 'Fermer'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
