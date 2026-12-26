'use client';

import React from 'react';
import { useLanguage } from './LanguageProvider';
import type { WorkflowStatus } from '@/lib/types';

const STATUS_STYLES: Record<WorkflowStatus, string> = {
  Scanned: 'bg-slate-100 text-slate-600',
  NeedsCorrection: 'bg-amber-50 text-amber-700',
  Verified: 'bg-[#EEF4FB] text-[#134486]',
  SubmittedToNusuk: 'bg-indigo-50 text-indigo-700',
  VisaIssued: 'bg-emerald-50 text-emerald-700',
  Notified: 'bg-rose-50 text-[#B82952]',
};

export function StatusBadge({ status }: { status: WorkflowStatus }) {
  const { t } = useLanguage();
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${STATUS_STYLES[status] || STATUS_STYLES.Scanned}`}
    >
      {t.statuses[status] || status}
    </span>
  );
}
