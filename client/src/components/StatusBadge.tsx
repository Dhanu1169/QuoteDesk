import React from 'react';
import type { QuoteStatus } from '../types';

const STATUS_STYLES: Record<QuoteStatus, { label: string; classes: string; dot: string }> = {
  DRAFT: {
    label: 'Draft',
    classes: 'bg-slate-100/90 text-slate-700 border-slate-200/90',
    dot: 'bg-slate-400',
  },
  SENT: {
    label: 'Live • Sent',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200/90',
    dot: 'bg-indigo-500',
  },
  REVISION_REQUESTED: {
    label: 'Revision Open',
    classes: 'bg-amber-50 text-amber-800 border-amber-200/90',
    dot: 'bg-amber-500',
  },
  APPROVED: {
    label: 'Signed',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200/90',
    dot: 'bg-emerald-500',
  },
  DECLINED: {
    label: 'Declined',
    classes: 'bg-rose-50 text-rose-700 border-rose-200/90',
    dot: 'bg-rose-500',
  },
};

export const StatusBadge: React.FC<{ status: QuoteStatus }> = ({ status }) => {
  const cfg = STATUS_STYLES[status] || STATUS_STYLES.DRAFT;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight ${cfg.classes}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
};
