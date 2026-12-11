import type { StatusPengajuan, StatusTahap } from '@/types/domain/persetujuan';

/** Warna badge status (label diambil dari backend). */
export const STATUS_PENGAJUAN_CLASS: Record<StatusPengajuan, string> = {
  menunggu: 'bg-amber-50 border border-amber-200/80 text-amber-700 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-300',
  dikembalikan: 'bg-[#f0f9fb] border border-cyan-200/80 text-[#008ba6] dark:bg-cyan-950/40 dark:border-cyan-800 dark:text-cyan-300',
  disetujui: 'bg-emerald-50 border border-emerald-200/80 text-emerald-700 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-300',
  ditolak: 'bg-rose-50 border border-rose-200/80 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300',
  dibatalkan: 'bg-slate-100 border border-slate-200 text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400',
};

export const STATUS_TAHAP_CLASS: Record<StatusTahap, string> = {
  menunggu: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
  aktif: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
  disetujui: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300',
  dikembalikan: 'bg-cyan-50 text-[#008ba6] dark:bg-cyan-950/40 dark:text-cyan-300',
  ditolak: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
};
