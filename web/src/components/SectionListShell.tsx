'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  Search,
  SlidersHorizontal,
  RefreshCw,
} from 'lucide-react';
import { useLanguage } from './LanguageProvider';

interface SectionListShellProps {
  title: string;
  backHref?: string;
  actionLabel: string;
  actionHref?: string;
  onActionClick?: () => void;
  searchValue: string;
  onSearchChange: (val: string) => void;
  searchPlaceholder: string;
  filterContent?: React.ReactNode;
  onRefresh?: () => void;
  refreshing?: boolean;
  secondaryButton?: React.ReactNode;
  children: React.ReactNode;
}

export function SectionListShell({
  title,
  backHref = '/',
  actionLabel,
  actionHref,
  onActionClick,
  searchValue,
  onSearchChange,
  searchPlaceholder,
  filterContent,
  onRefresh,
  refreshing = false,
  secondaryButton,
  children,
}: SectionListShellProps) {
  const { dir } = useLanguage();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const BackChevron = dir === 'rtl' ? ChevronRight : ChevronLeft;

  const actionButtonClasses =
    'inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#C81650] hover:bg-[#AE1245] active:scale-[0.98] text-white font-bold text-sm shadow-[0_6px_16px_rgba(200,22,80,0.24)] transition shrink-0';

  return (
    <div className="min-h-screen bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-5 pb-10 space-y-4">
        {/* Top Header Row: Back Chevron + Bold Title (Right in RTL) | Crimson + Button (Left in RTL) */}
        <header className="flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 group min-w-0"
          >
            <BackChevron
              className="w-6 h-6 text-black group-hover:text-[#0B497D] transition shrink-0"
              strokeWidth={2.5}
            />
            <h1 className="text-[22px] sm:text-2xl font-black text-black tracking-tight truncate">
              {title}
            </h1>
          </Link>

          {actionHref ? (
            <Link href={actionHref} className={actionButtonClasses}>
              <Plus className="w-4 h-4" strokeWidth={2.8} />
              <span>{actionLabel}</span>
            </Link>
          ) : (
            <button type="button" onClick={onActionClick} className={actionButtonClasses}>
              <Plus className="w-4 h-4" strokeWidth={2.8} />
              <span>{actionLabel}</span>
            </button>
          )}
        </header>

        {/* Search Input + 2 Square Outlined Action Buttons (exact match to mockup) */}
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchValue}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-11 ps-10 pe-3.5 rounded-xl border border-[#B9D2EA] bg-white text-sm text-[#0B497D] placeholder:text-slate-400 focus:outline-none focus:border-[#0B497D] transition"
            />
          </div>

          <button
            type="button"
            onClick={() => setFiltersOpen((prev) => !prev)}
            aria-label="Filter"
            className={`w-11 h-11 rounded-xl border flex items-center justify-center transition shrink-0 ${
              filtersOpen
                ? 'border-[#0B497D] bg-[#EEF5FC] text-[#0B497D]'
                : 'border-[#B9D2EA] bg-white text-[#0B497D] hover:bg-[#F5F9FD]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          {secondaryButton ? (
            secondaryButton
          ) : (
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh"
              className="w-11 h-11 rounded-xl border border-[#B9D2EA] bg-white hover:bg-[#F5F9FD] text-[#0B497D] flex items-center justify-center transition shrink-0"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          )}
        </div>

        {/* Optional Collapsible Filter Row */}
        {filtersOpen && filterContent && (
          <div className="pt-0.5">{filterContent}</div>
        )}

        {/* Floating White Cards List */}
        <div className="space-y-3 pt-1">{children}</div>
      </div>
    </div>
  );
}
