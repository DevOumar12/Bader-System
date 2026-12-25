'use client';

import React, { useEffect, useState } from 'react';
import { PackagePlus, Trash2, Calendar, Coins } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import type { UmrahPackage } from '@/lib/types';

export default function PackagesPage() {
  const { t } = useLanguage();
  const [packages, setPackages] = useState<UmrahPackage[]>([]);
  const [name, setName] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState('MRU');
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setPackages(demoStore.getPackages());
      return;
    }
    const { data } = await supabase
      .from('umrah_packages')
      .select('*')
      .order('created_at', { ascending: false });
    setPackages((data as UmrahPackage[]) || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);

    const payload = {
      name: name.trim(),
      departure_date: departureDate || null,
      price: price ? Number(price) : null,
      currency: currency.trim() || 'MRU',
    };

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      demoStore.savePackage(payload);
    } else {
      const { error: err } = await supabase.from('umrah_packages').insert(payload);
      if (err) {
        setError(err.message);
        return;
      }
    }

    setName('');
    setDepartureDate('');
    setPrice('');
    await load();
  };

  const handleDelete = async (id: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      demoStore.deletePackage(id);
    } else {
      const { error: err } = await supabase.from('umrah_packages').delete().eq('id', id);
      if (err) {
        setError(err.message);
        return;
      }
    }
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B1F3A]">{t.packages.title}</h1>
        <p className="text-sm text-slate-500 mt-1">{t.packages.subtitle}</p>
      </div>

      {/* Add Package Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 font-bold text-[#0B1F3A] text-sm">
          <PackagePlus className="w-4 h-4 text-[#7A1C2E]" />
          <span>{t.packages.addPackage}</span>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t.packages.name}
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
          />
          <input
            type="date"
            value={departureDate}
            onChange={(e) => setDepartureDate(e.target.value)}
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
          />
          <input
            type="number"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder={t.packages.price}
            className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#0B1F3A]"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              className="w-24 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-[#0B1F3A]"
            />
            <button
              type="submit"
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#0B1F3A] hover:bg-[#16355F] text-white font-bold text-sm border border-[#C9A227]/60 transition"
            >
              {t.packages.createBtn}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
            {error}
          </div>
        )}
      </form>

      {/* Packages Grid */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
        {packages.length === 0 ? (
          <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
            {t.packages.noPackages}
          </div>
        ) : (
          packages.map((pkg) => (
            <div
              key={pkg.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4 border-t-4 border-t-[#0B1F3A]"
            >
              <div>
                <h2 className="font-extrabold text-[#0B1F3A] text-base">{pkg.name}</h2>
                <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#7A1C2E]" />
                    <span>{pkg.departure_date || '—'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Coins className="w-4 h-4 text-[#C9A227]" />
                    <span className="font-bold text-[#0B1F3A] text-sm">
                      {pkg.price != null ? `${Number(pkg.price).toLocaleString()} ${pkg.currency}` : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleDelete(pkg.id)}
                className="self-end inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-600 hover:bg-red-50 transition"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.packages.deleteBtn}</span>
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
