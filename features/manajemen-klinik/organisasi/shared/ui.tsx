'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import type { MetaHalaman } from '@/types/domain/farmasi';
import { pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

/* Bagian UI bersama tab Unit & poli, Pengaturan unit, dan Master penjamin (pola Manajemen Perangkat). */

export const kelasFokus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8]/40';
export const kelasInput =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 placeholder:text-slate-400 focus:border-[#009bb8] focus:outline-none focus:ring-2 focus:ring-[#009bb8]/15 disabled:bg-slate-50 disabled:text-slate-400';
export const kelasTombolSekunder = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-[#0f3d56] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-[13px] ${kelasFokus}`;
export const kelasTombolUtama =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#009bb8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00859e] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8] focus-visible:ring-offset-1 sm:text-[13px]';

export function Pilihan<T extends string>({
  label,
  value,
  onChange,
  opsi,
  srOnly = false,
  galat,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  opsi: { value: T; label: string }[];
  srOnly?: boolean;
  galat?: string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={srOnly ? 'sr-only' : 'mb-1.5 block text-xs font-semibold text-slate-700'}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value as T)}
          aria-invalid={Boolean(galat)}
          className={`${kelasInput} cursor-pointer appearance-none pr-9 font-medium ${galat ? 'border-rose-300' : ''}`}
        >
          {opsi.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
      </div>
      {galat && <p className="mt-1 text-[11px] text-rose-600">{galat}</p>}
    </div>
  );
}

export function Isian({
  label,
  value,
  onChange,
  placeholder,
  galat,
  bantuan,
  autoFocus,
  maxLength = 100,
  mono = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  galat?: string;
  bantuan?: string;
  autoFocus?: boolean;
  maxLength?: number;
  mono?: boolean;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-slate-700">
        {label}
      </label>
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        autoFocus={autoFocus}
        aria-invalid={Boolean(galat)}
        className={`${kelasInput} ${mono ? 'font-mono uppercase tracking-wide' : ''} ${galat ? 'border-rose-300' : ''}`}
      />
      {galat ? <p className="mt-1 text-[11px] text-rose-600">{galat}</p> : bantuan && <p className="mt-1 text-[11px] text-slate-400">{bantuan}</p>}
    </div>
  );
}

export interface Konfirmasi {
  judul: string;
  isi: React.ReactNode;
  label: string;
  bahaya: boolean;
  jalankan: () => Promise<void>;
}

export function DialogKonfirmasi({ k, onTutup, onGalat }: { k: Konfirmasi; onTutup: () => void; onGalat: (p: string) => void }) {
  const [proses, setProses] = useState(false);
  const batalRef = useRef<HTMLButtonElement>(null);
  const idJudul = useId();
  useEffect(() => batalRef.current?.focus(), []);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !proses && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup, proses]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0f3d56]/30 p-4 sm:items-center" onMouseDown={() => !proses && onTutup()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby={idJudul} onMouseDown={(e) => e.stopPropagation()} className="w-full max-w-md rounded-xl border border-slate-200 bg-white shadow-xl">
        <h2 id={idJudul} className="border-b border-slate-100 px-5 py-4 text-[15px] font-bold text-[#0f3d56]">
          {k.judul}
        </h2>
        <div className="space-y-2 px-5 py-4 text-xs leading-relaxed text-slate-600">{k.isi}</div>
        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
          <button ref={batalRef} type="button" onClick={onTutup} disabled={proses} className={kelasTombolSekunder}>
            Batal
          </button>
          <button
            type="button"
            disabled={proses}
            onClick={async () => {
              setProses(true);
              try {
                await k.jalankan();
                onTutup();
              } catch (e) {
                setProses(false);
                onGalat(pesanError(e, 'Tindakan gagal. Coba lagi.'));
              }
            }}
            className={
              k.bahaya
                ? 'inline-flex cursor-pointer items-center gap-2 rounded-lg bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-1 sm:text-[13px]'
                : kelasTombolUtama
            }
          >
            {proses && <Loader2 className="h-4 w-4 animate-spin" />}
            {k.label}
          </button>
        </div>
      </div>
    </div>
  );
}

export function Paginasi({ meta, onPage, onLimit, satuan = 'data' }: { meta: MetaHalaman; onPage: (p: number) => void; onLimit: (n: number) => void; satuan?: string }) {
  const awal = meta.totalData === 0 ? 0 : (meta.currentPage - 1) * meta.perPage + 1;
  const akhir = Math.min(meta.currentPage * meta.perPage, meta.totalData);
  const halaman = Array.from({ length: meta.lastPage }, (_, i) => i + 1).filter((p) => p === 1 || p === meta.lastPage || Math.abs(p - meta.currentPage) <= 1);
  const kelas = `flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg border px-2 text-xs font-semibold tabular-nums disabled:pointer-events-none disabled:opacity-40 ${kelasFokus}`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 md:px-5">
      <div className="flex items-center gap-3">
        <span className="tabular-nums">
          <strong className="font-semibold text-slate-700">
            {awal}–{akhir}
          </strong>{' '}
          dari <strong className="font-semibold text-slate-700">{meta.totalData}</strong> {satuan}
        </span>
        <div className="w-36">
          <Pilihan srOnly label="Baris per halaman" value={String(meta.perPage)} onChange={(v) => onLimit(Number(v))} opsi={['10', '20', '50'].map((v) => ({ value: v, label: `${v} per halaman` }))} />
        </div>
      </div>
      <nav className="flex items-center gap-1" aria-label="Paginasi">
        <button type="button" onClick={() => onPage(meta.currentPage - 1)} disabled={meta.currentPage <= 1} aria-label="Halaman sebelumnya" className={`${kelas} border-slate-200 bg-white text-slate-500 hover:bg-slate-50`}>
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {halaman.map((p, i) => (
          <React.Fragment key={p}>
            {i > 0 && p - halaman[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
            <button
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === meta.currentPage ? 'page' : undefined}
              className={`${kelas} ${p === meta.currentPage ? 'border-[#009bb8] bg-[#009bb8] text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'}`}
            >
              {p}
            </button>
          </React.Fragment>
        ))}
        <button type="button" onClick={() => onPage(meta.currentPage + 1)} disabled={meta.currentPage >= meta.lastPage} aria-label="Halaman berikutnya" className={`${kelas} border-slate-200 bg-white text-slate-500 hover:bg-slate-50`}>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </nav>
    </div>
  );
}

/** Pil status aktif/nonaktif (titik + label). */
export function PilAktif({ aktif, label }: { aktif: boolean; label?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${
        aktif ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${aktif ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden />
      {label ?? (aktif ? 'Aktif' : 'Nonaktif')}
    </span>
  );
}
