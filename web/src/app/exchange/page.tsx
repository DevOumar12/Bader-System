'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, RefreshCw, TrendingUp, Loader2, Sparkles } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';

interface CurrencyMeta {
  code: string;
  nameAr: string;
  nameFr: string;
  flag: string;
}

const CURRENCIES: CurrencyMeta[] = [
  { code: 'MRU', nameAr: 'الأوقية الموريتانية', nameFr: 'Ouguiya mauritanien', flag: '🇲🇷' },
  { code: 'SAR', nameAr: 'الريال السعودي', nameFr: 'Riyal saoudien', flag: '🇸🇦' },
  { code: 'EUR', nameAr: 'اليورو الأوروبي', nameFr: 'Euro', flag: '🇪🇺' },
  { code: 'USD', nameAr: 'الدولار الأمريكي', nameFr: 'Dollar US', flag: '🇺🇸' },
  { code: 'AED', nameAr: 'الدرهم الإماراتي', nameFr: 'Dirham EAU', flag: '🇦🇪' },
  { code: 'MAD', nameAr: 'الدرهم المغربي', nameFr: 'Dirham marocain', flag: '🇲🇦' },
  { code: 'XOF', nameAr: 'الفرنك الأفريقي', nameFr: 'Franc CFA', flag: '🇸🇳' },
  { code: 'TRY', nameAr: 'الليرة التركية', nameFr: 'Livre turque', flag: '🇹🇷' },
];

const QUICK_AMOUNTS = [100, 500, 1000, 5000, 10000];

export default function ExchangePage() {
  const { lang } = useLanguage();
  const [fromCode, setFromCode] = useState('SAR');
  const [toCode, setToCode] = useState('MRU');
  const [amount, setAmount] = useState('1000');

  const [rates, setRates] = useState<Record<string, number>>({});
  const [updatedAt, setUpdatedAt] = useState<string>('');
  const [source, setSource] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRates = useCallback(async (base: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/exchange?base=${encodeURIComponent(base)}`);
      const json = (await res.json()) as {
        rates?: Record<string, number>;
        updatedAt?: string;
        source?: string;
        error?: string;
      };
      if (!res.ok || !json.rates) {
        throw new Error(json.error || 'Failed to load live exchange rates');
      }
      setRates(json.rates);
      setUpdatedAt(json.updatedAt || '');
      setSource(json.source || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch rates');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRates(fromCode);
  }, [fromCode, fetchRates]);

  const numericAmount = Number(amount.replace(/,/g, '')) || 0;
  const currentRate = rates[toCode] ?? 0;
  const converted = numericAmount * currentRate;

  const swapCurrencies = () => {
    setFromCode(toCode);
    setToCode(fromCode);
  };

  const formatNum = (val: number) =>
    new Intl.NumberFormat(lang === 'ar' ? 'en-US' : 'fr-FR', {
      maximumFractionDigits: val >= 100 ? 2 : 4,
    }).format(val);

  const getCurrency = (code: string) => CURRENCIES.find((c) => c.code === code) || CURRENCIES[0];

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black text-[#0B497D]">
            {lang === 'ar' ? 'محول العملات المباشر' : 'Convertisseur de Devises'}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {lang === 'ar'
              ? 'أسعار الصرف الفورية عبر ExchangeRate API — الأوقية الموريتانية، الريال السعودي والعملات العالمية'
              : 'Taux de change en temps réel via ExchangeRate API (MRU, SAR, EUR, USD)'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => fetchRates(fromCode)}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:border-[#0B497D]/40 text-xs font-bold text-[#0B497D] shadow-2xs transition disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#E6A23C] ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'ar' ? 'تحديث' : 'Actualiser'}</span>
        </button>
      </div>

      {/* Main Converter Card */}
      <section className="rounded-[24px] bg-gradient-to-br from-[#0B497D] via-[#0E538C] to-[#135C9B] p-5 sm:p-7 text-white shadow-[0_14px_34px_rgba(11,73,125,0.22)] space-y-5">
        {/* Amount Input */}
        <div>
          <label className="block text-xs font-semibold text-blue-100/90 mb-2">
            {lang === 'ar' ? 'المبلغ المراد تحويله' : 'Montant à convertir'}
          </label>
          <div className="flex items-center gap-3 bg-white/10 border border-white/20 rounded-2xl px-4 py-3 focus-within:border-[#E6A23C] transition">
            <input
              type="number"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-transparent text-2xl sm:text-3xl font-black text-white placeholder:text-white/40 focus:outline-none tabular-nums"
              placeholder="1000"
            />
            <span className="text-sm font-extrabold text-[#E6A23C] shrink-0">{fromCode}</span>
          </div>

          {/* Quick Amount Chips */}
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {QUICK_AMOUNTS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(String(preset))}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                  amount === String(preset)
                    ? 'bg-[#E6A23C] text-[#0B2540]'
                    : 'bg-white/10 text-white/85 hover:bg-white/20'
                }`}
              >
                {preset.toLocaleString('en-US')}
              </button>
            ))}
          </div>
        </div>

        {/* Currency Selectors + Swap Button */}
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-blue-100/80 mb-1.5">
              {lang === 'ar' ? 'من' : 'De'}
            </label>
            <select
              value={fromCode}
              onChange={(e) => setFromCode(e.target.value)}
              className="w-full px-3 py-3 rounded-2xl bg-white text-[#0B497D] font-extrabold text-sm focus:outline-none shadow-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.code} — {lang === 'ar' ? c.nameAr : c.nameFr}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={swapCurrencies}
            aria-label="Swap currencies"
            className="w-11 h-11 rounded-2xl bg-[#E6A23C] hover:bg-[#f0b04e] text-[#0B2540] flex items-center justify-center shadow-md active:scale-95 transition"
          >
            <ArrowLeftRight className="w-5 h-5" strokeWidth={2.4} />
          </button>

          <div>
            <label className="block text-[11px] font-semibold text-blue-100/80 mb-1.5">
              {lang === 'ar' ? 'إلى' : 'Vers'}
            </label>
            <select
              value={toCode}
              onChange={(e) => setToCode(e.target.value)}
              className="w-full px-3 py-3 rounded-2xl bg-white text-[#0B497D] font-extrabold text-sm focus:outline-none shadow-sm"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.flag} {c.code} — {lang === 'ar' ? c.nameAr : c.nameFr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Result Display */}
        <div className="rounded-2xl bg-white/12 border border-white/15 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs text-blue-100/85 font-semibold">
              {formatNum(numericAmount)} {getCurrency(fromCode).flag} {fromCode} =
            </div>
            <div className="text-3xl sm:text-4xl font-black text-[#FCECD7] mt-1 tabular-nums flex items-baseline gap-2">
              {loading ? (
                <Loader2 className="w-7 h-7 animate-spin text-[#E6A23C]" />
              ) : (
                <>
                  <span>{formatNum(converted)}</span>
                  <span className="text-lg font-extrabold text-[#E6A23C]">{toCode}</span>
                </>
              )}
            </div>
          </div>

          {!loading && currentRate > 0 && (
            <div className="text-xs bg-white/10 rounded-xl px-3 py-2 text-blue-50 font-semibold self-start sm:self-center">
              1 {fromCode} = <span className="text-[#E6A23C] font-extrabold">{formatNum(currentRate)}</span> {toCode}
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-300/40 text-xs font-semibold text-rose-100">
            {error}
          </div>
        )}
      </section>

      {/* Live Reference Table */}
      <section className="bg-white rounded-[22px] border border-slate-200/80 shadow-[0_8px_24px_rgba(11,73,125,0.06)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#E6A23C]" />
            <h2 className="font-extrabold text-sm text-[#0B497D]">
              {lang === 'ar'
                ? `أسعار الصرف اليوم مقابل 1 ${fromCode}`
                : `Taux du jour pour 1 ${fromCode}`}
            </h2>
          </div>
          {source && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full bg-[#EEF4FB] text-[#0B497D]">
              <Sparkles className="w-3 h-3 text-[#E6A23C]" />
              {source === 'exchangerate-api' ? 'ExchangeRate API' : 'Open ER-API'}
            </span>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {CURRENCIES.filter((c) => c.code !== fromCode).map((c) => {
            const rate = rates[c.code];
            return (
              <button
                key={c.code}
                type="button"
                onClick={() => setToCode(c.code)}
                className={`w-full px-5 py-3.5 flex items-center justify-between gap-3 text-start hover:bg-[#F6F9FC] transition ${
                  toCode === c.code ? 'bg-[#EEF5FC]/70' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="text-xl">{c.flag}</span>
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm text-[#0B497D]">{c.code}</div>
                    <div className="text-xs text-slate-500 truncate">
                      {lang === 'ar' ? c.nameAr : c.nameFr}
                    </div>
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <div className="font-black text-base text-[#0B497D] tabular-nums">
                    {rate ? formatNum(rate) : '—'}
                  </div>
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    {rate ? `${formatNum(numericAmount * rate)} ${c.code}` : ''}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {updatedAt && (
          <div className="px-5 py-2.5 bg-[#F8FAFC] border-t border-slate-100 text-[11px] text-slate-400 text-center">
            {lang === 'ar' ? 'آخر تحديث:' : 'Dernière mise à jour :'} {updatedAt}
          </div>
        )}
      </section>
    </div>
  );
}
