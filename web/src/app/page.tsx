'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ScanLine, Users, CheckCircle2, FileCheck2, Send, Clock, ArrowUpRight } from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { StatusBadge } from '@/components/StatusBadge';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import type { Pilgrim } from '@/lib/types';

export default function DashboardPage() {
  const { t } = useLanguage();
  const [pilgrims, setPilgrims] = useState<Pilgrim[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setPilgrims(demoStore.getPilgrims());
        setLoading(false);
        return;
      }

      const { data } = await supabase
        .from('pilgrims')
        .select('*, umrah_packages(name)')
        .order('created_at', { ascending: false })
        .limit(50);

      setPilgrims((data as Pilgrim[]) || []);
      setLoading(false);
    }
    load();
  }, []);

  const total = pilgrims.length;
  const issued = pilgrims.filter((p) => p.visa_status === 'issued' || p.visa_status === 'notified').length;
  const notified = pilgrims.filter((p) => p.visa_status === 'notified').length;
  const pending = pilgrims.filter((p) => p.visa_status === 'pending').length;

  const stats = [
    { label: t.dashboard.totalPilgrims, value: total, icon: Users, accent: 'bg-[#0B1F3A] text-[#E5C158]' },
    { label: t.dashboard.pendingNusuk, value: pending, icon: Clock, accent: 'bg-indigo-600 text-white' },
    { label: t.dashboard.visasIssued, value: issued, icon: FileCheck2, accent: 'bg-emerald-600 text-white' },
    { label: t.dashboard.notified, value: notified, icon: CheckCircle2, accent: 'bg-[#7A1C2E] text-[#E5C158]' },
  ];

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-br from-[#0B1F3A] via-[#16355F] to-[#7A1C2E] text-white p-6 md:p-8 border-b-4 border-[#C9A227] shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-xs font-bold tracking-widest uppercase text-[#E5C158] mb-1">
              {t.agencyName}
            </div>
            <h1 className="text-2xl md:text-3xl font-extrabold">{t.dashboard.title}</h1>
            <p className="text-slate-200 text-sm mt-1.5 max-w-2xl">{t.dashboard.subtitle}</p>
          </div>
          <Link
            href="/scan"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#C9A227] hover:bg-[#E5C158] text-[#0B1F3A] font-bold text-sm shadow transition shrink-0"
          >
            <ScanLine className="w-5 h-5" />
            <span>{t.dashboard.quickScan}</span>
          </Link>
        </div>
      </section>

      {/* KPI Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.label}
              className="bg-white rounded-2xl p-4 md:p-5 border border-slate-200 shadow-sm flex items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs font-medium text-slate-500">{stat.label}</div>
                <div className="text-2xl md:text-3xl font-extrabold text-[#0B1F3A] mt-1">
                  {loading ? '—' : stat.value}
                </div>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${stat.accent}`}>
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </section>

      {/* Quick Action Cards */}
      <section className="grid md:grid-cols-2 gap-4">
        <Link
          href="/scan"
          className="group bg-white rounded-2xl p-5 border border-slate-200 hover:border-[#C9A227] shadow-sm hover:shadow-md transition flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#0B1F3A] text-[#E5C158] flex items-center justify-center shrink-0">
              <ScanLine className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-[#0B1F3A] group-hover:text-[#7A1C2E] transition">
                {t.dashboard.quickScan}
              </h2>
              <p className="text-xs text-slate-500 mt-1">{t.dashboard.quickScanDesc}</p>
            </div>
          </div>
          <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-[#7A1C2E] shrink-0" />
        </Link>

        <Link
          href="/pilgrims"
          className="group bg-white rounded-2xl p-5 border border-slate-200 hover:border-[#C9A227] shadow-sm hover:shadow-md transition flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-[#7A1C2E] text-[#E5C158] flex items-center justify-center shrink-0">
              <Send className="w-6 h-6" />
            </div>
            <div>
              <h2 className="font-bold text-[#0B1F3A] group-hover:text-[#7A1C2E] transition">
                {t.dashboard.managePilgrims}
              </h2>
              <p className="text-xs text-slate-500 mt-1">{t.dashboard.managePilgrimsDesc}</p>
            </div>
          </div>
          <ArrowUpRight className="w-5 h-5 text-slate-400 group-hover:text-[#7A1C2E] shrink-0" />
        </Link>
      </section>

      {/* Recent Pilgrims */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="font-bold text-[#0B1F3A]">{t.dashboard.recentPilgrims}</h2>
          <Link href="/pilgrims" className="text-xs font-semibold text-[#7A1C2E] hover:underline">
            {t.dashboard.viewAll}
          </Link>
        </div>

        {pilgrims.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">{t.dashboard.noPilgrims}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs">
                <tr>
                  <th className="py-3 px-4 text-start">{t.scan.firstName} / {t.scan.lastName}</th>
                  <th className="py-3 px-4 text-start">{t.scan.passportNumber}</th>
                  <th className="py-3 px-4 text-start">{t.scan.package}</th>
                  <th className="py-3 px-4 text-start">{t.logs.status}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pilgrims.slice(0, 6).map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-[#0B1F3A]">
                      {p.first_name} {p.last_name}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{p.passport_number}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {p.umrah_packages?.name || '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={p.workflow_status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
