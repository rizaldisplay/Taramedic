import React from 'react';
import { cn } from '@/lib/utils';

export type StatusBadgeValue = 'aktif' | 'nonaktif' | 'diarsipkan';

const STYLE: Record<StatusBadgeValue, { box: string; dot: string; label: string }> = {
  aktif: {
    box: 'bg-emerald-50 border-emerald-200/80 text-emerald-700',
    dot: 'bg-emerald-500',
    label: 'Aktif',
  },
  nonaktif: {
    box: 'bg-slate-100 border-slate-200 text-slate-500',
    dot: 'bg-slate-400',
    label: 'Nonaktif',
  },
  diarsipkan: {
    box: 'bg-white border-dashed border-slate-300 text-slate-400',
    dot: 'bg-slate-300',
    label: 'Diarsipkan',
  },
};

/** Badge status standar Master Data Farmasi. Menerima 'Aktif' maupun 'aktif'. */
export function StatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const key = status.toLowerCase() as StatusBadgeValue;
  const style = STYLE[key] ?? STYLE.nonaktif;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold whitespace-nowrap',
        style.box,
        className,
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full', style.dot)} aria-hidden="true" />
      <span>{STYLE[key] ? style.label : status}</span>
    </span>
  );
}
