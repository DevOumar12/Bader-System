'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Users,
  FileCheck2,
  Clock,
  ReceiptText,
  Plane,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { demoStore } from '@/lib/demo-store';
import type { Pilgrim, UmrahPackage } from '@/lib/types';

function PassportScannerBadgeIcon() {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-6 h-6 text-[#E6A23C]"
    >
      {/* Top-left corner */}
      <path d="M5 10V7.5A2.5 2.5 0 0 1 7.5 5H10" />
      {/* Top-right corner */}
      <path d="M18 5h2.5A2.5 2.5 0 0 1 23 7.5V10" />
      {/* Bottom-left corner */}
      <path d="M5 18v2.5A2.5 2.5 0 0 0 7.5 23H10" />
      {/* Bottom-right corner */}
      <path d="M18 23h2.5a2.5 2.5 0 0 0 2.5-2.5V18" />
      {/* Center scan line */}
      <line x1="6.5" y1="14" x2="21.5" y2="14" />
    </svg>
  );
}

export default function DashboardPage() {
  const { dir, lang } = useLanguage();
  const [pilgrims, setPilgrims] = useState<Pilgrim[]>([]);
  const [packages, setPackages] = useState<UmrahPackage[]>([]);
  const [logsCount, setLogsCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);

  const ChevronIcon = dir === 'rtl' ? ChevronLeft : ChevronRight;

  useEffect(() => {
    async function load() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setPilgrims(demoStore.getPilgrims());
        setPackages(demoStore.getPackages());
        setLogsCount(demoStore.getLogs().length);
        setLoading(false);
        return;
      }

      const [pilgrimsRes, packagesRes, logsRes] = await Promise.all([
        supabase.from('pilgrims').select('*, umrah_packages(name)').order('created_at', { ascending: false }),
        supabase.from('umrah_packages').select('*'),
        supabase.from('notification_logs').select('id', { count: 'exact', head: true }),
      ]);

      setPilgrims((pilgrimsRes.data as Pilgrim[]) || []);
      setPackages((packagesRes.data as UmrahPackage[]) || []);
      setLogsCount(logsRes.count ?? 0);
      setLoading(false);
    }
    load();
  }, []);

  const totalPilgrims = pilgrims.length;
  const visasIssued = pilgrims.filter(
    (p) => p.visa_status === 'issued' || p.visa_status === 'notified'
  ).length;
  const inProgress = pilgrims.filter((p) => p.visa_status === 'pending').length;
  const invoicesCount = logsCount;
  const ticketsCount = packages.length;
  const debtsCount = pilgrims.filter((p) => p.workflow_status === 'NeedsCorrection').length;

  const kpiCards = [
    {
      href: '/pilgrims',
      value: totalPilgrims,
      label: lang === 'ar' ? 'إجمالي المعتمرين' : 'Total Pèlerins',
      icon: Users,
      iconBg: 'bg-[#EBF3FB] text-[#0B497D] ring-[#0B497D]/10',
      accentBar: 'from-[#0B497D] to-[#1D6EB0]',
    },
    {
      href: '/pilgrims',
      value: visasIssued,
      label: lang === 'ar' ? 'تأشيرات الصادرة' : 'Visas Émis',
      icon: FileCheck2,
      iconBg: 'bg-emerald-50 text-emerald-600 ring-emerald-600/15',
      accentBar: 'from-emerald-500 to-teal-500',
    },
    {
      href: '/pilgrims',
      value: inProgress,
      label: lang === 'ar' ? 'قيد المعالجة' : 'En cours',
      icon: Clock,
      iconBg: 'bg-amber-50 text-[#D98B1F] ring-[#E6A23C]/20',
      accentBar: 'from-[#E6A23C] to-amber-500',
    },
    {
      href: '/logs',
      value: invoicesCount,
      label: lang === 'ar' ? 'الفواتير' : 'Factures',
      icon: ReceiptText,
      iconBg: 'bg-sky-50 text-sky-700 ring-sky-700/15',
      accentBar: 'from-sky-500 to-[#0B497D]',
    },
    {
      href: '/packages',
      value: ticketsCount,
      label: lang === 'ar' ? 'تذاكر السفر' : 'Billets',
      icon: Plane,
      iconBg: 'bg-rose-50 text-[#C82A5B] ring-[#C82A5B]/15',
      accentBar: 'from-[#C82A5B] to-rose-400',
    },
    {
      href: '/pilgrims',
      value: debtsCount,
      label: lang === 'ar' ? 'دفتر الديون' : 'Créances',
      icon: Wallet,
      iconBg: 'bg-orange-50 text-orange-600 ring-orange-600/15',
      accentBar: 'from-orange-500 to-[#E6A23C]',
    },
  ];

  const openMobileMenu = () => {
    window.dispatchEvent(new Event('abk-open-drawer'));
  };

  return (
    <div
      className="min-h-screen w-full bg-white bg-no-repeat bg-top bg-[length:100%_auto]"
      style={{ backgroundImage: "url('/images/makkah-bg.jpg')" }}
    >
      <div className="max-w-lg md:max-w-2xl mx-auto px-5 pt-7 pb-10">
        {/* Top Row: Hamburger Menu (Right in RTL) + "ياعون الله" Calligraphy (Left in RTL) */}
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={openMobileMenu}
            aria-label="Menu"
            className="md:hidden p-1.5 -ms-1.5 rounded-xl text-[#0B497D] hover:bg-white/40 transition"
          >
            <svg
              viewBox="0 0 28 22"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              className="w-7 h-5"
            >
              <line x1="2" y1="3" x2="26" y2="3" />
              <line x1="2" y1="11" x2="26" y2="11" />
              <line x1="2" y1="19" x2="26" y2="19" />
            </svg>
          </button>
          <div className="hidden md:block" />

          <span className="font-ruqaa text-[22px] sm:text-2xl text-[#0B497D] select-none tracking-normal">
            ياعون الله
          </span>
        </div>

        {/* Agency Heading Block */}
        <div className="mt-7 sm:mt-9 text-start">
          <h1 className="text-[34px] sm:text-[42px] font-black text-[#0B497D] leading-[1.15] tracking-tight">
            {lang === 'ar' ? 'وكالة بدر الكبرى' : 'Agence Badr Al Koubra'}
          </h1>
          <p className="text-[20px] sm:text-[24px] font-bold text-[#C82A5B] mt-1 leading-snug">
            {lang === 'ar' ? 'للسفريات والحج والعمرة' : 'Voyages, Hajj & Omra'}
          </p>
        </div>

        {/* Featured Deep-Blue Passport Scan Card with Exact Mauritanian Passport */}
        <Link
          href="/scan"
          className="group relative mt-7 sm:mt-8 block rounded-[18px] bg-gradient-to-l from-[#0B497D] via-[#0C4E85] to-[#0E548E] px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_34px_rgba(11,73,125,0.22)] hover:shadow-[0_18px_40px_rgba(11,73,125,0.28)] transition overflow-hidden"
        >
          <div className="flex items-center justify-between gap-3">
            {/* Start (Right in RTL): Scanner Icon + Title + Golden CTA */}
            <div className="flex-1 min-w-0 flex flex-col items-start text-start z-10">
              <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/10 flex items-center justify-center">
                <PassportScannerBadgeIcon />
              </div>

              <div className="mt-3.5 text-[19px] sm:text-[23px] font-extrabold text-white leading-snug">
                {lang === 'ar' ? 'مسح جواز سفر جديد' : 'Scanner un passeport'}
              </div>

              <div className="mt-1.5 inline-flex items-center gap-1 text-[17px] sm:text-[19px] font-bold text-[#E6A23C] group-hover:gap-2 transition-all">
                <span>{lang === 'ar' ? 'مسح الجواز' : 'Scanner'}</span>
                <ChevronIcon className="w-5 h-5" strokeWidth={2.5} />
              </div>
            </div>

            {/* End (Left in RTL): Exact Mauritanian Passport 3D PNG */}
            <div className="shrink-0 flex items-center justify-center ps-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/mrt-passport.png"
                alt="جواز سفر موريتاني"
                className="h-[126px] sm:h-[154px] w-auto object-contain select-none drop-shadow-[0_12px_16px_rgba(0,0,0,0.45)] group-hover:scale-[1.03] transition-transform duration-300"
              />
            </div>
          </div>
        </Link>

        {/* 2x3 Grid of 6 Crisp KPI Cards with Function-Matched Icons */}
        <section className="mt-7 grid grid-cols-3 gap-3 sm:gap-4">
          {kpiCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.label}
                href={card.href}
                className="group relative overflow-hidden bg-white rounded-[20px] p-3.5 sm:p-4 border border-slate-200/80 shadow-[0_8px_24px_rgba(11,73,125,0.07)] hover:shadow-[0_12px_30px_rgba(11,73,125,0.12)] hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-200 flex flex-col justify-between min-h-[126px] sm:min-h-[142px]"
              >
                {/* Subtle colored top edge highlight */}
                <span
                  className={`pointer-events-none absolute inset-x-4 top-0 h-[3px] rounded-b-full bg-gradient-to-r ${card.accentBar} opacity-75 group-hover:opacity-100 transition-opacity`}
                />

                {/* Distinct Function-Matched Icon Badge */}
                <div className="flex justify-start pt-0.5">
                  <div
                    className={`w-10 h-10 rounded-xl ring-1 ring-inset flex items-center justify-center shadow-2xs transition-transform duration-200 group-hover:scale-105 ${card.iconBg}`}
                  >
                    <Icon className="w-5 h-5" strokeWidth={2.1} />
                  </div>
                </div>

                {/* Crisp Bold Number + Clear Label */}
                <div className="mt-3 text-start">
                  <div className="text-[28px] sm:text-[34px] font-black text-[#0B497D] leading-none tabular-nums tracking-tight">
                    {loading ? '—' : card.value}
                  </div>
                  <div className="mt-2 text-[11.5px] sm:text-[13px] font-bold text-[#334E68] leading-snug truncate">
                    {card.label}
                  </div>
                </div>
              </Link>
            );
          })}
        </section>
      </div>
    </div>
  );
}
