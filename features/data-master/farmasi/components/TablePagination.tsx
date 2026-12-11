'use client';

import React from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';

export const PAGE_SIZE_OPTIONS = [10, 25, 50] as const;
export const DEFAULT_PAGE_SIZE = 10;

/** Nomor halaman yang ditampilkan, dengan '…' bila halaman banyak. */
function getPageItems(current: number, total: number): (number | 'gap')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = new Set([1, total, current - 1, current, current + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);
  const result: (number | 'gap')[] = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) result.push('gap');
    result.push(p);
  });
  return result;
}

const fmt = (n: number) => n.toLocaleString('id-ID');

const navButtonClass =
  'w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer';

interface TablePaginationProps {
  /** Dipakai untuk id elemen & aria-label agar unik per tabel. */
  id: string;
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  /** Satuan yang dihitung, mis. "produk", "tarif". */
  itemLabel?: string;
}

/** Footer tabel standar: rentang data, jumlah per halaman, dan navigasi halaman. */
export function TablePagination({
  id,
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  itemLabel = 'data',
}: TablePaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = totalItems === 0 ? 0 : (current - 1) * pageSize + 1;
  const end = Math.min(current * pageSize, totalItems);

  return (
    <nav
      aria-label={`Navigasi halaman ${itemLabel}`}
      className="px-5 py-3.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500"
    >
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums" aria-live="polite">
          <strong className="font-semibold text-slate-700">
            {fmt(start)}&ndash;{fmt(end)}
          </strong>{' '}
          dari <strong className="font-semibold text-slate-700">{fmt(totalItems)}</strong>{' '}
          {itemLabel}
        </span>

        <div className="flex items-center gap-2">
          <label htmlFor={`${id}-page-size`}>Per halaman</label>
          <div className="relative">
            <select
              id={`${id}-page-size`}
              value={pageSize}
              onChange={(e) => onPageSizeChange(Number(e.target.value))}
              className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(1)}
          disabled={current <= 1}
          aria-label="Halaman pertama"
          className={navButtonClass}
        >
          <ChevronsLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(current - 1)}
          disabled={current <= 1}
          aria-label="Halaman sebelumnya"
          className={navButtonClass}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        {getPageItems(current, totalPages).map((item, idx) =>
          item === 'gap' ? (
            <span key={`gap-${idx}`} className="w-6 text-center text-slate-400" aria-hidden="true">
              &hellip;
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              aria-label={`Halaman ${item}`}
              aria-current={item === current ? 'page' : undefined}
              className={`min-w-8 h-8 px-2 rounded-lg border text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                item === current
                  ? 'bg-[#e6f6f9] border-[#009bb8] text-[#008ba6]'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {fmt(item)}
            </button>
          ),
        )}

        <button
          type="button"
          onClick={() => onPageChange(current + 1)}
          disabled={current >= totalPages}
          aria-label="Halaman berikutnya"
          className={navButtonClass}
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onPageChange(totalPages)}
          disabled={current >= totalPages}
          aria-label="Halaman terakhir"
          className={navButtonClass}
        >
          <ChevronsRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </nav>
  );
}
