'use client';

import React from 'react';
import { Monitor, RefreshCw } from 'lucide-react';

interface HeaderProps {
  title?: string;
  description?: string;
  /** Buka layar TV antrean unit poli terpilih di tab baru. */
  onOpenDisplay?: () => void;
  onRefresh?: () => void;
  refreshing?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  title = 'Poli Rawat Jalan',
  description = 'Pilih poli untuk mulai melayani',
  onOpenDisplay,
  onRefresh,
  refreshing = false,
}) => (
  <header className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
    <div>
      <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-none">{title}</h1>
      <p className="text-xs md:text-sm text-slate-500 mt-1">{description}</p>
    </div>

    <div className="flex items-center gap-3 shrink-0 self-start sm:self-end">
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs md:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl hover:bg-slate-100/80 disabled:opacity-60 shadow-2xs cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 text-slate-500 ${refreshing ? 'animate-spin' : ''}`} />
          Muat Ulang
        </button>
      )}
      {onOpenDisplay && (
        <button
          type="button"
          onClick={onOpenDisplay}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs md:text-sm font-semibold text-white bg-cyan-600 rounded-xl hover:bg-cyan-700 shadow-xs cursor-pointer"
        >
          <Monitor className="w-4 h-4" />
          Buka Layar Antrean
        </button>
      )}
    </div>
  </header>
);
