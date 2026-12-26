'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ScanLine,
  Users,
  CheckCircle2,
  FileCheck2,
  Clock,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  ArrowLeft,
  Briefcase,
  Bell,
  MessageCircle,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { StatusBadge } from '@/components/StatusBadge';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import type { Pilgrim } from '@/lib/types';

export default function DashboardPage() {
  const { t, dir } = useLanguage();
  const [pilgrims, setPilgrims] = useState<Pilgrim[]>([]);
  const [loading, setLoading] = useState(true);

  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;
  const ArrowIcon = dir === 'rtl' ? ArrowLeft : ArrowRight;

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
    { label: t.dashboard.totalPilgrims, value: total, icon: Users, bg: 'bg-[#EEF4FB] text-[#134486]' },
    { label: t.dashboard.pendingNusuk, value: pending, icon: Clock, bg: 'bg-amber-50 text-[#C88A2E]' },
    { label: t.dashboard.visasIssued, value: issued, icon: FileCheck2, bg: 'bg-emerald-50 text-emerald-600' },
    { label: t.dashboard.notified, value: notified, icon: CheckCircle2, bg: 'bg-rose-50 text-[#B82952]' },
  ];

  const quickPills = [
    { href: '/scan', label: t.nav.scan, icon: ScanLine, iconColor: 'text-[#134486]' },
    { href: '/pilgrims', label: t.nav.pilgrims, icon: Users, iconColor: 'text-[#B82952]' },
    { href: '/packages', label: t.nav.packages, icon: Briefcase, iconColor: 'text-[#C88A2E]' },
    { href: '/logs', label: t.nav.logs, icon: Bell, iconColor: 'text-emerald-600' },
  ];

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <section className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-[#0F2942] tracking-tight">
            {t.dashboard.title}
          </h1>
          <p className="text-xs md:text-sm text-slate-400 mt-0.5">{t.dashboard.subtitle}</p>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/abk-logo.png"
          alt="ABK"
          className="hidden sm:block w-14 h-14 rounded-full object-contain bg-white p-1 border border-slate-100 shadow-xs shrink-0"
        />
      </section>

      {/* Horizontal Quick Pill Chips (Clean Travel-App Style) */}
      <section className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
        {quickPills.map((pill) => {
          const Icon = pill.icon;
          return (
            <Link
              key={pill.href}
              href={pill.href}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white border border-slate-200/70 shadow-[0_2px_8px_rgba(15,41,66,0.03)] hover:border-[#134486]/30 text-xs font-semibold text-[#0F2942] whitespace-nowrap transition shrink-0"
            >
              <Icon className={`w-4 h-4 ${pill.iconColor}`} />
              <span>{pill.label}</span>
            </Link>
          );
        })}
      </section>

      {/* Featured Atmospheric Hero Banner Card (Omra Card Style) */}
      <Link
        href="/scan"
        className="group relative block rounded-[24px] overflow-hidden bg-gradient-to-br from-[#132945] via-[#1C3B63] to-[#233252] text-white p-6 md:p-8 shadow-[0_10px_30px_rgba(15,41,66,0.14)] transition hover:shadow-[0_14px_36px_rgba(15,41,66,0.18)]"
      >
        <div className="pointer-events-none absolute -end-12 -top-12 w-56 h-56 rounded-full bg-[#C88A2E]/15 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 start-1/3 w-64 h-64 rounded-full bg-[#B82952]/15 blur-3xl" />

        <div className="relative z-10 max-w-xl space-y-2.5">
          <div className="text-xl md:text-2xl font-bold tracking-tight">
            {t.dashboard.quickScan}
          </div>
          <p className="text-xs md:text-sm text-slate-200/90 leading-relaxed">
            {t.dashboard.quickScanDesc}
          </p>
          <div className="pt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#E8B25D] group-hover:gap-2.5 transition-all">
            <span>{t.nav.scan}</span>
            <ArrowIcon className="w-4 h-4" />
          </div>
        </div>
      </Link>

      {/* Minimalist KPI Stat Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="abk-card p-4 md:p-5 flex flex-col justify-between gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center ${stat.bg}`}>
                <Icon className="w-5 h-5" strokeWidth={1.9} />
              </div>
              <div>
                <div className="text-2xl font-bold text-[#0F2942] leading-none">
                  {loading ? '—' : stat.value}
                </div>
                <div className="text-xs text-slate-400 font-medium mt-1.5">{stat.label}</div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Minimalist Action Row Card (Advisor / Visa Delivery Style) */}
      <Link
        href="/pilgrims"
        className="abk-card p-4 md:p-5 flex items-center justify-between gap-4 hover:border-slate-300/80 transition"
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[#F1F5F9] text-[#0F2942] flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" strokeWidth={1.8} />
          </div>
          <div className="min-w-0">
            <div className="font-semibold text-sm text-[#0F2942] truncate">
              {t.dashboard.managePilgrims}
            </div>
            <div className="text-xs text-slate-400 truncate mt-0.5">
              {t.dashboard.managePilgrimsDesc}
            </div>
          </div>
        </div>
        <ChevronIcon className="w-5 h-5 text-slate-400 shrink-0" />
      </Link>

      {/* Recent Pilgrims Clean List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="font-bold text-base text-[#0F2942]">{t.dashboard.recentPilgrims}</h2>
          <Link
            href="/pilgrims"
            className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#C88A2E] hover:underline"
          >
            <span>{t.dashboard.viewAll}</span>
            <ChevronIcon className="w-4 h-4" />
          </Link>
        </div>

        <div className="abk-card overflow-hidden">
          {pilgrims.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-400">{t.dashboard.noPilgrims}</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pilgrims.slice(0, 6).map((p) => (
                <Link
                  key={p.id}
                  href="/pilgrims"
                  className="flex items-center justify-between gap-3 px-4 md:px-5 py-3.5 hover:bg-slate-50/70 transition"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-sm text-[#0F2942] truncate">
                      {p.first_name} {p.last_name}
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                      <span className="font-mono">{p.passport_number}</span>
                      {p.umrah_packages?.name && (
                        <>
                          <span>•</span>
                          <span className="truncate">{p.umrah_packages.name}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={p.workflow_status} />
                    <ChevronIcon className="w-4 h-4 text-slate-300" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
