'use client';

import React from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
} from 'lucide-react';
import type { LabStatusKey } from '@/types/domain/laboratorium';

/** Kelas & komponen kecil yang dipakai bersama tab Master Laboratorium (gaya = mockup). */

export const inputClass =
  'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]';
export const selectClass =
  'w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]';
export const tombolClass =
  'inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer';
export const tombolKecilClass =
  'px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-semibold text-[#0f3d56] cursor-pointer';
export const tombolUtamaClass =
  'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] disabled:opacity-60 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer';
export const theadClass =
  'bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-500';

export type Notice = {
  type: 'success' | 'error' | 'info';
  text: string;
  detail?: string[];
} | null;

export function NoticeBar({
  notice,
  progress,
  onClose,
}: {
  notice: Notice;
  progress?: string | null;
  onClose: () => void;
}) {
  if (!progress && !notice) return null;
  return (
    <div
      role={notice?.type === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2 ${
        progress || notice?.type === 'info'
          ? 'border-sky-200/80 bg-[#f0f8fc] text-[#0f3d56]'
          : notice?.type === 'error'
            ? 'border-rose-200 bg-rose-50 text-rose-700'
            : 'border-emerald-200 bg-emerald-50 text-emerald-700'
      }`}
    >
      {progress ? (
        <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#008ba6]" />
      ) : notice?.type === 'success' ? (
        <CheckCircle2 className="w-4 h-4 shrink-0" />
      ) : (
        <AlertTriangle className="w-4 h-4 shrink-0" />
      )}
      <div className="flex-1 space-y-1">
        <p className="font-semibold">{progress ?? notice?.text}</p>
        {!progress && notice?.detail?.map((d) => <p key={d}>{d}</p>)}
      </div>
      {!progress && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup notifikasi"
          className="w-6 h-6 rounded-md hover:bg-black/5 flex items-center justify-center cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: LabStatusKey }) {
  return status === 'aktif' ? (
    <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/70 text-[11px] font-semibold text-emerald-700">
      Aktif
    </span>
  ) : (
    <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
      Nonaktif
    </span>
  );
}

function halaman(current: number, total: number): Array<number | 'ellipsis'> {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, 4, 'ellipsis', total];
  if (current >= total - 2) return [1, 'ellipsis', total - 3, total - 2, total - 1, total];
  return [1, 'ellipsis', current - 1, current, current + 1, 'ellipsis', total];
}

/** Footer paginasi tabel: "Tampilkan [n Baris]" · "a–b dari n" · [<] 1 2 3 [>] */
export function PaginasiLab({
  id,
  page,
  totalPages,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  id: string;
  page: number;
  totalPages: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
  onPageSize: (n: number) => void;
}) {
  const mulai = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const akhir = Math.min(page * pageSize, total);
  const navClass =
    'w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer';

  return (
    <div className="px-6 py-4 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
      <div className="flex items-center gap-2">
        <label htmlFor={id}>Tampilkan</label>
        <div className="relative">
          <select
            id={id}
            value={pageSize}
            onChange={(e) => onPageSize(Number(e.target.value))}
            className="appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-7 py-1.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
          >
            <option value={10}>10 Baris</option>
            <option value={20}>20 Baris</option>
            <option value={50}>50 Baris</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
      </div>

      <div className="tabular-nums">
        <strong className="font-semibold text-slate-700">
          {mulai}–{akhir}
        </strong>{' '}
        dari <strong className="font-semibold text-slate-700">{total}</strong>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPage(Math.max(1, page - 1))}
          disabled={page <= 1}
          aria-label="Halaman sebelumnya"
          className={navClass}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        {halaman(page, totalPages).map((p, i) =>
          p === 'ellipsis' ? (
            <span key={`e-${i}`} className="w-8 h-8 flex items-center justify-center text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPage(p)}
              className={`w-8 h-8 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                p === page
                  ? 'bg-[#009bb8] border-[#009bb8] text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          onClick={() => onPage(Math.min(totalPages, page + 1))}
          disabled={page >= totalPages}
          aria-label="Halaman berikutnya"
          className={navClass}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

/** Kerangka modal (portal ke body, z-[100]). */
export function ModalLab({
  label,
  judul,
  ikon,
  lebar = 'max-w-lg',
  onClose,
  children,
}: {
  label: string;
  judul: string;
  ikon?: React.ReactNode;
  lebar?: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return createPortal(
    <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div
        className={`w-full ${lebar} max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden`}
      >
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {ikon}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                {label}
              </p>
              <h3 className="text-base font-extrabold text-[#0f3d56]">{judul}</h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-y-auto">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function ErrorField({ pesan }: { pesan?: string }) {
  return pesan ? <p className="mt-1 text-[11px] font-medium text-rose-600">{pesan}</p> : null;
}

export function TombolSimpan({ saving, children }: { saving: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={saving}
      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
    >
      {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
      <span>{children}</span>
    </button>
  );
}
