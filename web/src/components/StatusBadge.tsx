'use client';

import React from 'react';
import { useLanguage } from './LanguageProvider';
import type { WorkflowStatus } from '@/lib/types';

const STATUS_STYLES: Record<WorkflowStatus, string> = {
  Scanned: 'bg-slate-100 text-slate-700 border-slate-200',
  NeedsCorrection: 'bg-amber-50 text-amber-800 border-amber-300',
  Verified: 'bg-blue-50 text-blue-800 border-blue-200',
  SubmittedToNusuk: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  VisaIssued: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Notified: 'bg-[#0B1F3A] text-[#E5C158] border-[#C9A227]',
};

export function StatusBadge({ status }: { status: WorkflowStatus }) {
  const { t } = useLanguage();
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${STATUS_STYLES[status] || STATUS_STYLES.Scanned}`}
    >
      {t.statuses[status] || status}
    </span>
  );
}
