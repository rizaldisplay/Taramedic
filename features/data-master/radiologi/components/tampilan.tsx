'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, X } from 'lucide-react';

// Kelas-kelas berikut diambil dari desain asli Master Data Radiologi.
export const KARTU = 'bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)]';
export const INPUT = 'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8] disabled:bg-slate-50 disabled:text-slate-400';
export const INPUT_MONO = `${INPUT} font-mono uppercase`;
export const SELECT = 'w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] disabled:bg-slate-50 disabled:text-slate-400';
export const LABEL = 'block font-bold text-slate-700 mb-1';
export const BTN_OUTLINE =
  'inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const BTN_PRIMARY =
  'inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed';
export const BTN_ROW =
  'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
export const BADGE_AKTIF = 'inline-flex items-center px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700';
export const BADGE_NONAKTIF = 'inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-700';

/** Select dengan ikon chevron seperti desain asli. */
export function PilihanKecil({ className = '', children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        {...rest}
        className={`appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer ${className}`}
      >
        {children}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
}

/** Kerangka modal desain asli, dirender ke <body> (z-[100]) agar tidak tertutup topbar. */
export function ModalRadiologi({
  eyebrow,
  title,
  onClose,
  busy = false,
  lebar = 'max-w-md',
  children,
}: {
  eyebrow: string;
  title: string;
  onClose: () => void;
  busy?: boolean;
  lebar?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4 font-sans" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className={`w-full ${lebar} rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[92vh]`}>
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between shrink-0">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">{eyebrow}</p>
            <h3 className="text-base font-extrabold text-[#0f3d56]">{title}</h3>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Tutup" className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer disabled:opacity-50">
            <X className="w-4 h-4" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Footer form modal: Batal + Simpan (desain asli). */
export function AksiForm({ onBatal, busy, labelSimpan }: { onBatal: () => void; busy: boolean; labelSimpan: string }) {
  return (
    <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
      <button type="button" onClick={onBatal} disabled={busy} className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer disabled:opacity-50">
        Batal
      </button>
      <button type="submit" disabled={busy} className="px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-semibold cursor-pointer disabled:opacity-60">
        {busy ? 'Menyimpan...' : labelSimpan}
      </button>
    </div>
  );
}

export function PesanField({ pesan }: { pesan?: string }) {
  return pesan ? <p className="text-[11px] text-rose-600 mt-1">{pesan}</p> : null;
}

export function PesanGagal({ pesan }: { pesan: string | null }) {
  return pesan ? (
    <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
      {pesan}
    </p>
  ) : null;
}

function buildPaginationPages(currentPage: number, totalPages: number): Array<number | 'ellipsis'> {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  if (currentPage <= 2) return [1, 2, 'ellipsis', totalPages];
  if (currentPage >= totalPages - 1) return [1, 'ellipsis', totalPages - 1, totalPages];
  return [1, 'ellipsis', currentPage, 'ellipsis', totalPages];
}

const PAGE_BTN =
  'w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer';

/** Footer paginasi desain asli. */
export function PaginasiRadiologi({
  page,
  lastPage,
  total,
  pageSize,
  satuan,
  onPage,
  onPageSize,
}: {
  page: number;
  lastPage: number;
  total: number;
  pageSize: number;
  satuan: string;
  onPage: (p: number) => void;
  onPageSize: (n: number) => void;
}) {
  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, total);
  return (
    <div className="px-5 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          <strong className="font-semibold text-slate-700">
            {start}–{end}
          </strong>{' '}
          dari <strong className="font-semibold text-slate-700">{total}</strong> {satuan}
        </span>
        <div className="flex items-center gap-2">
          <label htmlFor="per-halaman-radiologi">Per Halaman</label>
          <div className="relative">
            <select
              id="per-halaman-radiologi"
              value={pageSize}
              onChange={(e) => onPageSize(Number(e.target.value))}
              className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
            >
              {[5, 10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button type="button" onClick={() => onPage(1)} disabled={page <= 1} aria-label="Halaman pertama" className={PAGE_BTN}>
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => onPage(Math.max(1, page - 1))} disabled={page <= 1} aria-label="Halaman sebelumnya" className={PAGE_BTN}>
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        {buildPaginationPages(page, lastPage).map((entry, idx) =>
          entry === 'ellipsis' ? (
            <span key={`rad-ellipsis-${idx}`} className="px-1 text-slate-400 select-none">
              ...
            </span>
          ) : (
            <button
              key={entry}
              type="button"
              onClick={() => onPage(entry)}
              aria-current={entry === page ? 'page' : undefined}
              className={`w-8 h-8 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                entry === page ? 'bg-[#e6f6f9] border-[#009bb8] text-[#008ba6]' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {entry}
            </button>
          ),
        )}
        <button type="button" onClick={() => onPage(Math.min(lastPage, page + 1))} disabled={page >= lastPage} aria-label="Halaman berikutnya" className={PAGE_BTN}>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button type="button" onClick={() => onPage(lastPage)} disabled={page >= lastPage} aria-label="Halaman terakhir" className={PAGE_BTN}>
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
