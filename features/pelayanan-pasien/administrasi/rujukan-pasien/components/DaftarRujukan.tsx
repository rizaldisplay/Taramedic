'use client';

import React, { useEffect, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, Loader2, RefreshCw, FileInput, FileOutput, History, Plus, CornerUpLeft } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { Rujukan, StatusRujukan } from '@/types/domain/rujukan';
import { fetchRujukanList, setRujukanFilter, setRujukanPage, setRujukanPerPage } from '../slices/referralSlice';

const SEARCH_DEBOUNCE_MS = 350;

export const STATUS_STYLE: Record<StatusRujukan, string> = {
  menunggu: 'bg-amber-50 text-amber-700 border-amber-200',
  diterima: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  selesai: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  ditolak: 'bg-rose-50 text-rose-700 border-rose-200',
  dibatalkan: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function formatTanggal(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

const JUDUL = {
  masuk: { label: 'Rujukan Masuk', icon: FileInput, tombol: 'Catat Rujukan Masuk', faskes: 'Faskes Pengirim' },
  keluar: { label: 'Rujukan Keluar', icon: FileOutput, tombol: 'Buat Rujukan Keluar', faskes: 'Faskes Tujuan' },
  riwayat: { label: 'Riwayat Rujukan', icon: History, tombol: null, faskes: 'Faskes' },
} as const;

export default function DaftarRujukan({
  reloadKey,
  onCreate,
  onSelect,
}: {
  reloadKey: number;
  onCreate: (arah: 'masuk' | 'keluar') => void;
  onSelect: (r: Rujukan) => void;
}) {
  const dispatch = useAppDispatch();
  const { tab, filter, page, perPage, list, meta, loading, error, options } = useAppSelector((s) => s.referral);
  const [q, setQ] = useState(filter.q);
  const judul = JUDUL[tab];
  const Icon = judul.icon;

  useEffect(() => {
    if (q === filter.q) return;
    const t = window.setTimeout(() => dispatch(setRujukanFilter({ q })), SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [q, filter.q, dispatch]);

  useEffect(() => {
    dispatch(fetchRujukanList({ tab, filter, page, perPage }));
  }, [dispatch, tab, filter, page, perPage, reloadKey]);

  const statusPilihan = (options?.status ?? []).filter((s) =>
    tab === 'riwayat' ? ['selesai', 'ditolak', 'dibatalkan'].includes(s.value) : ['menunggu', 'diterima'].includes(s.value),
  );
  const first = meta.totalData === 0 ? 0 : (meta.currentPage - 1) * meta.perPage + 1;
  const last = Math.min(meta.currentPage * meta.perPage, meta.totalData);

  return (
    <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Icon className="w-4 h-4 text-[#008ba6]" />
          <h2 className="text-sm font-bold text-[#0f3d56] dark:text-slate-100">{judul.label}</h2>
          <span className="text-xs text-slate-500">· {meta.totalData} data</span>
        </div>
        {judul.tombol && (
          <button
            type="button"
            onClick={() => onCreate(tab as 'masuk' | 'keluar')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#009bb8] hover:bg-[#00859e] text-white text-xs font-semibold rounded-lg shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {judul.tombol}
          </button>
        )}
      </div>

      <div className="flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Cari rujukan"
            maxLength={100}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nomor rujukan, pasien, No. RM, faskes, atau diagnosis"
            className="w-full h-9 pl-9 pr-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input type="date" aria-label="Dari tanggal" value={filter.dari} onChange={(e) => dispatch(setRujukanFilter({ dari: e.target.value }))} className="h-9 px-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900" />
          <span className="text-slate-400">s.d.</span>
          <input type="date" aria-label="Sampai tanggal" value={filter.sampai} min={filter.dari || undefined} onChange={(e) => dispatch(setRujukanFilter({ sampai: e.target.value }))} className="h-9 px-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900" />
          <select
            aria-label="Filter status"
            value={filter.status}
            onChange={(e) => dispatch(setRujukanFilter({ status: e.target.value as '' | StatusRujukan }))}
            className="h-9 px-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900 cursor-pointer"
          >
            <option value="">Semua status</option>
            {statusPilihan.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error ? (
        <div role="alert" className="flex flex-col items-center gap-3 py-10 text-sm text-rose-600">
          {error}
          <button type="button" onClick={() => dispatch(fetchRujukanList({ tab, filter, page, perPage }))} className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-200 rounded-lg text-xs font-semibold hover:bg-rose-50 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Coba lagi
          </button>
        </div>
      ) : list.length === 0 ? (
        <div className="border border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-10 text-center text-xs text-slate-500">
          {loading ? <Loader2 className="w-5 h-5 animate-spin text-cyan-600 mx-auto" /> : 'Belum ada rujukan pada filter ini.'}
        </div>
      ) : (
        <div className={`overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-lg ${loading ? 'opacity-60' : ''}`}>
          <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300 min-w-[880px]">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[11px] font-semibold uppercase text-slate-500 border-b border-slate-200 dark:border-slate-700">
              <tr>
                <th scope="col" className="px-4 py-3">No. Rujukan</th>
                <th scope="col" className="px-4 py-3">Pasien</th>
                <th scope="col" className="px-4 py-3">{judul.faskes}</th>
                <th scope="col" className="px-4 py-3">Diagnosis</th>
                <th scope="col" className="px-4 py-3">Tanggal</th>
                <th scope="col" className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {list.map((r) => (
                <tr key={r.id} onClick={() => onSelect(r)} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 cursor-pointer">
                  <td className="px-4 py-3">
                    <p className="font-mono font-semibold text-slate-800 dark:text-slate-100">{r.nomor}</p>
                    <p className="text-[10px] text-slate-400">
                      {tab === 'riwayat' ? (r.arah === 'masuk' ? 'Masuk' : 'Keluar') : r.prioritasLabel}
                      {r.isRujukanBalik && (
                        <span className="ml-1 inline-flex items-center gap-0.5 text-teal-600">
                          <CornerUpLeft className="w-3 h-3" /> balik
                        </span>
                      )}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800 dark:text-slate-100">{r.pasien.nama}</p>
                    <p className="text-[11px] text-slate-400 font-mono">{r.pasien.nomorRM}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p>{r.faskes.nama}</p>
                    <p className="text-[10px] text-slate-400">{r.arah === 'keluar' ? r.layananTujuan : r.poli?.nama}</p>
                  </td>
                  <td className="px-4 py-3">{r.diagnosis ? <span><span className="font-mono">{r.diagnosis.kode}</span> · {r.diagnosis.nama}</span> : '-'}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatTanggal(r.tanggalRujukan)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLE[r.status]}`}>{r.statusLabel}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
        <div>
          Menampilkan <strong className="text-slate-700 dark:text-slate-200">{first}–{last}</strong> dari <strong className="text-slate-700 dark:text-slate-200">{meta.totalData}</strong>
        </div>
        <div className="flex items-center gap-3">
          <select aria-label="Baris per halaman" value={perPage} onChange={(e) => dispatch(setRujukanPerPage(Number(e.target.value)))} className="px-2 py-1 border border-slate-200 dark:border-slate-700 rounded bg-white dark:bg-slate-900 cursor-pointer">
            {[10, 25, 50].map((n) => (
              <option key={n} value={n}>
                {n} baris
              </option>
            ))}
          </select>
          <button type="button" aria-label="Halaman sebelumnya" disabled={page <= 1 || loading} onClick={() => dispatch(setRujukanPage(page - 1))} className="p-1 border border-slate-200 dark:border-slate-700 rounded disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-medium text-slate-700 dark:text-slate-200">
            {meta.currentPage} / {meta.lastPage}
          </span>
          <button type="button" aria-label="Halaman berikutnya" disabled={page >= meta.lastPage || loading} onClick={() => dispatch(setRujukanPage(page + 1))} className="p-1 border border-slate-200 dark:border-slate-700 rounded disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </section>
  );
}
