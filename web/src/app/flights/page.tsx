'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Plane,
  Search,
  RefreshCw,
  Clock,
  MapPin,
  Gauge,
  AlertCircle,
  Loader2,
  Radio,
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

export default function FlightsRadarPage() {
  const { lang } = useLanguage();
  const [searchInput, setSearchInput] = useState('');
  const [activeAirport, setActiveAirport] = useState('NKC');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'scheduled' | 'landed'>('all');

  const [flights, setFlights] = useState<FlightRadarItem[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
          configured?: boolean;
          flights?: FlightRadarItem[];
          error?: string;
        };

        if (!res.ok) {
          throw new Error(json.error || 'Failed to load flight radar data');
        }
        setConfigured(Boolean(json.configured));
        setFlights(json.flights || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to fetch flights');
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

  const formatTime = (iso: string) => {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso.slice(11, 16) || '—';
    return d.toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'fr-FR', {
      hour: '2-digit',
      minute: '2-digit',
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
          label: lang === 'ar' ? 'متأخرة / غير محدد' : 'Retardé',
          cls: 'bg-amber-50 text-amber-700 border-amber-200',
          dot: 'bg-amber-500',
        };
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      {/* Hero Radar Header */}
      <section className="rounded-[24px] bg-gradient-to-l from-[#0B497D] via-[#0E538C] to-[#135C9B] p-5 sm:p-6 text-white shadow-[0_14px_34px_rgba(11,73,125,0.22)] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#E6A23C] bg-white/10 px-3 py-1 rounded-full mb-2">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              <span>AeroDataBox Live Radar</span>
            </div>
            <h1 className="text-2xl font-black">
              {lang === 'ar' ? 'رادار تتبع الرحلات الجوية' : 'Radar des Vols en Direct'}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/85 mt-0.5">
              {lang === 'ar'
                ? 'تتبع مباشر لرحلات العمرة والطيران من وإلى نواكشوط، جدة، المدينة المنورة والعالم'
                : 'Suivi en temps réel des vols Omra et internationaux (NKC, JED, MED, CMN, IST)'}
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

      {/* Aviationstack API Key Notice when in demo preview */}
      {!configured && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs leading-relaxed">
          <AlertCircle className="w-4 h-4 text-[#D98B1F] shrink-0 mt-0.5" />
          <div>
            <strong>{lang === 'ar' ? 'وضع المعاينة:' : 'Mode Aperçu :'}</strong>{' '}
            {lang === 'ar'
              ? 'أضف مفتاح AERODATABOX_API_KEY في ملف .env.local وفي إعدادات Vercel لتفعيل بيانات الرحلات المباشرة.'
              : 'Ajoutez AERODATABOX_API_KEY dans .env.local et Vercel pour activer le suivi live des vols.'}
          </div>
        </div>
      )}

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
            {lang === 'ar' ? 'جاري جلب بيانات الرادار المباشرة...' : 'Chargement du radar en direct...'}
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
              <article
                key={flight.id}
                className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_rgba(11,73,125,0.06)] p-4 sm:p-5 space-y-4"
              >
                {/* Top Row: Airline + Flight Number + Status Badge */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-[#EEF5FC] text-[#0B497D] font-black text-xs flex items-center justify-center shrink-0">
                      {flight.airlineIata || '✈'}
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-[#0B497D] truncate">
                        {flight.airlineName}
                      </div>
                      <div className="text-xs font-mono font-bold text-[#C82A5B]">
                        {flight.flightNumber}
                      </div>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${st.cls}`}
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
                    {flight.departureDelay && flight.departureDelay > 0 ? (
                      <span className="mt-1 text-[10px] font-bold text-[#C82A5B]">
                        +{flight.departureDelay}m
                      </span>
                    ) : null}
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

                {/* Metadata Footer: Terminal / Gate / Live Telemetry */}
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
                  <div className="flex flex-wrap items-center gap-3">
                    {flight.departureTerminal && (
                      <span>
                        {lang === 'ar' ? 'صالة المغادرة:' : 'Terminal Dép:'}{' '}
                        <strong className="text-[#0B497D]">{flight.departureTerminal}</strong>
                      </span>
                    )}
                    {flight.departureGate && (
                      <span>
                        {lang === 'ar' ? 'البوابة:' : 'Porte:'}{' '}
                        <strong className="text-[#0B497D]">{flight.departureGate}</strong>
                      </span>
                    )}
                    {flight.arrivalTerminal && (
                      <span>
                        {lang === 'ar' ? 'صالة الوصول:' : 'Terminal Arr:'}{' '}
                        <strong className="text-[#0B497D]">{flight.arrivalTerminal}</strong>
                      </span>
                    )}
                  </div>

                  {flight.liveAltitude || flight.liveSpeed ? (
                    <div className="inline-flex items-center gap-2 text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full font-bold">
                      <Gauge className="w-3.5 h-3.5" />
                      {flight.liveAltitude ? <span>{Math.round(flight.liveAltitude)} m</span> : null}
                      {flight.liveSpeed ? <span>• {Math.round(flight.liveSpeed)} km/h</span> : null}
                    </div>
                  ) : null}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
