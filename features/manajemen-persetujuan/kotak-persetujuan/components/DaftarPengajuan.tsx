'use client';

import React from 'react';
import type { Pengajuan } from '@/types/domain/persetujuan';
import { formatWaktu } from '../../services/persetujuanApi';
import { STATUS_PENGAJUAN_CLASS } from './statusMeta';

/** Kartu-kartu pengajuan pada panel kiri. */
export default function DaftarPengajuan({
  items,
  selectedId,
  onSelect,
}: {
  items: Pengajuan[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  return (
    <div className="space-y-2.5 pt-1">
      {items.map((doc) => {
        const isSelected = selectedId === doc.id;
        return (
          <button
            key={doc.id}
            type="button"
            onClick={() => onSelect(doc.id)}
            aria-pressed={isSelected}
            className={`w-full text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
              isSelected
                ? 'bg-[#f0f9fb]/70 border-[#009bb8] shadow-2xs dark:bg-cyan-950/30'
                : 'bg-white border-slate-200/90 hover:border-[#009bb8]/40 hover:bg-slate-50/70 dark:bg-slate-900 dark:border-slate-700 dark:hover:bg-slate-800'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold text-[#008ba6] truncate">{doc.nomorDokumen}</span>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap ${STATUS_PENGAJUAN_CLASS[doc.status]}`}>
                {doc.statusLabel}
              </span>
            </div>
            <p className="text-xs font-bold text-[#0f3d56] dark:text-slate-100 mt-1.5 line-clamp-2 leading-snug">{doc.judul}</p>
            {doc.namaTahapAktif && (
              <p className="text-[11px] text-amber-700 dark:text-amber-300 mt-1">
                Tahap {doc.tahapAktif}/{doc.jumlahTahap}: {doc.namaTahapAktif}
              </p>
            )}
            <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="truncate">{doc.pengaju?.nama ?? '-'} · {doc.jenisDokumen.label}</span>
              <span className="shrink-0">{formatWaktu(doc.diajukanPada)}</span>
            </div>
          </button>
        );
      })}
    </div>
  );
}
