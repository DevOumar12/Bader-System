'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  ChevronLeft,
  ReceiptText,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { useLanguage } from '@/components/LanguageProvider';
import { agencyRecords } from '@/lib/agency-records';

export default function ReportsPage() {
  const { lang, dir } = useLanguage();
  const [counts, setCounts] = useState({ factures: 0, statements: 0, devis: 0 });

  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;
  const GoChevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  useEffect(() => {
    setCounts({
      factures: agencyRecords.getInvoices().length,
      statements: agencyRecords.getStatements().length,
      devis: agencyRecords.getDevis().length,
    });
  }, []);

  const reportCards = [
    {
      href: '/invoices',
      title: 'Factures',
      subtitle: lang === 'ar' ? 'إدارة الفواتير والمدفوعات' : 'Gestion des factures et paiements',
      count: counts.factures,
      icon: ReceiptText,
      iconBg: 'bg-[#EBF3FB] text-[#0B497D] ring-[#0B497D]/15',
      accentBar: 'from-[#0B497D] to-[#1D6EB0]',
    },
    {
      href: '/reports/statement',
      title: 'Relevé de compte',
      subtitle: lang === 'ar' ? 'كشف حساب العملاء والعمليات' : 'Suivi des relevés et soldes clients',
      count: counts.statements,
      icon: FileSpreadsheet,
      iconBg: 'bg-emerald-50 text-emerald-600 ring-emerald-600/15',
      accentBar: 'from-emerald-500 to-teal-500',
    },
    {
      href: '/reports/devis',
      title: 'Devis',
      subtitle: lang === 'ar' ? 'عروض الأسعار وتقديرات الرحلات' : 'Création et suivi des devis voyages',
      count: counts.devis,
      icon: FileText,
      iconBg: 'bg-rose-50 text-[#C81650] ring-[#C81650]/15',
      accentBar: 'from-[#C81650] to-rose-400',
    },
  ];

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-12 space-y-6">
        {/* Clean Minimalist Header */}
        <header className="flex items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-1.5 group">
            <BackChevron
              className="w-6 h-6 text-black group-hover:text-[#0B497D] transition"
              strokeWidth={2.5}
            />
            <h1 className="text-[22px] sm:text-2xl font-black text-black tracking-tight">
              {lang === 'ar' ? 'التقارير' : 'Rapports'}
            </h1>
          </Link>
        </header>

        {/* 3 Report Cards: Factures, Relevé de compte, Devis */}
        <div className="grid gap-4 sm:grid-cols-3">
          {reportCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link
                key={card.href}
                href={card.href}
                className="group relative overflow-hidden rounded-[22px] bg-white p-5 border border-slate-200/80 shadow-[0_8px_26px_rgba(11,73,125,0.08)] hover:shadow-[0_14px_34px_rgba(11,73,125,0.13)] hover:-translate-y-0.5 active:scale-[0.98] transition-all flex sm:flex-col items-center sm:items-stretch justify-between gap-4"
              >
                {/* Top Color Accent */}
                <span
                  className={`pointer-events-none absolute inset-x-5 top-0 h-[3.5px] rounded-b-full bg-gradient-to-r ${card.accentBar}`}
                />

                <div className="flex sm:flex-col items-center sm:items-start gap-4 sm:gap-3 min-w-0 flex-1">
                  <div
                    className={`w-12 h-12 rounded-2xl ring-1 ring-inset flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${card.iconBg}`}
                  >
                    <Icon className="w-6 h-6" strokeWidth={2.1} />
                  </div>

                  <div className="min-w-0 text-start">
                    <div className="text-lg font-black text-[#0B497D] leading-snug">
                      {card.title}
                    </div>
                    <div className="text-xs font-semibold text-slate-500 mt-0.5">
                      {card.subtitle}
                    </div>
                  </div>
                </div>

                <div className="flex items-center sm:justify-between gap-2 sm:pt-3 sm:border-t sm:border-slate-100 shrink-0">
                  <span className="inline-flex items-center justify-center min-w-8 h-8 px-2.5 rounded-xl bg-[#F3F7FB] text-sm font-black text-[#0B497D] tabular-nums">
                    {card.count}
                  </span>
                  <GoChevron className="w-5 h-5 text-slate-400 group-hover:text-[#0B497D] transition" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
