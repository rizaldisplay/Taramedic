'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { api } from '@/services/api';
import type { PatientListItem } from '@/types/domain/pasien';

/**
 * Pencarian pasien aktif (GET /patients) untuk form administrasi (jadwal, rujukan).
 * Hanya nama & No. RM yang ditampilkan dan disimpan; tidak ada data klinis.
 */

const SEARCH_DEBOUNCE_MS = 350;

export type PasienRingkas = Pick<PatientListItem, 'id' | 'namaLengkap' | 'nomorRM'>;

export default function PatientPicker({
  value,
  invalid,
  onChange,
}: {
  value: PasienRingkas | null;
  invalid: boolean;
  onChange: (p: PasienRingkas | null) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PasienRingkas[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = query.trim();
    if (term.length < 2) return;

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get('/patients', { params: { query: term, limit: 8, status: 'aktif' } });
        if (cancelled) return;
        setResults(
          (res.data?.data ?? []).map((p: PatientListItem) => ({
            id: p.id,
            namaLengkap: p.namaLengkap,
            nomorRM: p.nomorRM,
          })),
        );
        setOpen(true);
      } catch (err) {
        if (!cancelled) {
          setError(
            (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
              'Gagal mencari pasien',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  if (value) {
    return (
      <div className="flex items-center justify-between h-10 px-3 rounded-lg border border-cyan-200 bg-cyan-50/60 dark:bg-cyan-950/40 dark:border-cyan-900">
        <div className="text-xs min-w-0">
          <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">{value.namaLengkap}</span>
          <span className="ml-2 text-slate-500 font-mono">{value.nomorRM}</span>
        </div>
        <button
          type="button"
          aria-label="Ganti pasien"
          onClick={() => {
            onChange(null);
            setQuery('');
            setResults([]);
          }}
          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div ref={boxRef} className="relative">
      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input
        type="search"
        value={query}
        maxLength={100}
        aria-invalid={invalid}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => results.length > 0 && setOpen(true)}
        placeholder="Cari nama, No. RM, atau NIK"
        className={`w-full h-10 pl-9 pr-9 text-xs rounded-lg border bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 outline-none focus:ring-4 ${
          invalid
            ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/10'
            : 'border-slate-200 dark:border-slate-700 focus:border-cyan-500 focus:ring-cyan-500/15'
        }`}
      />
      {loading && <Loader2 className="w-4 h-4 animate-spin text-cyan-600 absolute right-3 top-1/2 -translate-y-1/2" />}
      {open && query.trim().length >= 2 && (
        <ul
          role="listbox"
          className="absolute z-20 mt-1 w-full max-h-64 overflow-auto rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg py-1 text-xs"
        >
          {error ? (
            <li className="px-3 py-2 text-rose-600">{error}</li>
          ) : results.length === 0 ? (
            <li className="px-3 py-2 text-slate-400">{loading ? 'Mencari…' : 'Pasien aktif tidak ditemukan'}</li>
          ) : (
            results.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  onClick={() => {
                    onChange(p);
                    setOpen(false);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-cyan-50 dark:hover:bg-slate-800 flex justify-between gap-2 cursor-pointer"
                >
                  <span className="font-medium text-slate-800 dark:text-slate-100 truncate">{p.namaLengkap}</span>
                  <span className="text-slate-400 font-mono shrink-0">{p.nomorRM}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
      <p className="mt-1 text-[11px] text-slate-400">Hanya nama dan No. RM yang ditampilkan.</p>
    </div>
  );
}

