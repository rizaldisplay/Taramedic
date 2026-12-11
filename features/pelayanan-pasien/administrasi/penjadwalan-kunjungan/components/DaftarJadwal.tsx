'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Calendar,
  Search,
  Clock,
  Stethoscope,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
  XCircle,
  CheckCircle2,
  CloudOff,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import type { JadwalKunjungan, StatusJadwal } from '@/types/domain/jadwalKunjungan';
import { cancelJadwal, fetchJadwalList, setListFilter, setListPage, setListPerPage } from '../slices/appointmentSlice';
import { formatTanggal } from './BuatJadwal';

const SEARCH_DEBOUNCE_MS = 350;

const STATUS_STYLE: Record<StatusJadwal, string> = {
  booked: 'bg-sky-50 text-sky-700 border-sky-200',
  arrived: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  fulfilled: 'bg-slate-100 text-slate-600 border-slate-200',
  cancelled: 'bg-rose-50 text-rose-700 border-rose-200',
  noshow: 'bg-amber-50 text-amber-700 border-amber-200',
};

export const ScheduleListSection = React.forwardRef<HTMLElement, { reloadKey: number; onChanged?: () => void }>(
  function ScheduleListSection({ reloadKey, onChanged }, ref) {
    const dispatch = useAppDispatch();
    const { options, filter, page, perPage, list, meta, listLoading, listError } = useAppSelector((s) => s.appointment);

    const [q, setQ] = useState(filter.q);
    const [cancelTarget, setCancelTarget] = useState<JadwalKunjungan | null>(null);

    // Kata kunci di-debounce sebelum masuk filter
    useEffect(() => {
      if (q === filter.q) return;
      const t = window.setTimeout(() => dispatch(setListFilter({ q })), SEARCH_DEBOUNCE_MS);
      return () => window.clearTimeout(t);
    }, [q, filter.q, dispatch]);

    useEffect(() => {
      dispatch(fetchJadwalList({ filter, page, perPage }));
    }, [dispatch, filter, page, perPage, reloadKey]);

    const first = meta.totalData === 0 ? 0 : (meta.currentPage - 1) * meta.perPage + 1;
    const last = Math.min(meta.currentPage * meta.perPage, meta.totalData);

    return (
      <section
        ref={ref}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4 scroll-mt-6"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-cyan-600" />
              <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">
                Daftar Jadwal Kunjungan · <span className="text-cyan-700">{formatTanggal(filter.tanggal)}</span>
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-1">Reservasi pasien pada tanggal yang dipilih.</p>
          </div>
          <input
            type="date"
            aria-label="Tanggal jadwal"
            value={filter.tanggal}
            onChange={(e) => e.target.value && dispatch(setListFilter({ tanggal: e.target.value }))}
            className="h-9 px-3 text-xs text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"
          />
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Cari jadwal"
              maxLength={100}
              placeholder="Cari pasien, No. RM, atau dokter"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="w-full h-9 pl-9 pr-4 text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
            />
          </div>
          <select
            aria-label="Filter status"
            value={filter.status}
            onChange={(e) => dispatch(setListFilter({ status: e.target.value as '' | StatusJadwal }))}
            className="h-9 px-2.5 text-xs text-slate-600 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer"
          >
            <option value="">Semua status</option>
            {(options?.status ?? []).map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        {listError ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-10 text-sm text-rose-600">
            {listError}
            <button
              type="button"
              onClick={() => dispatch(fetchJadwalList({ filter, page, perPage }))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-200 rounded-lg text-xs font-semibold hover:bg-rose-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Coba lagi
            </button>
          </div>
        ) : list.length === 0 && !listLoading ? (
          <div className="bg-slate-50/70 dark:bg-slate-800/40 border border-dashed border-slate-200 dark:border-slate-700 rounded-xl p-8 text-center">
            <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {filter.q || filter.status ? 'Tidak ada jadwal yang cocok.' : 'Belum ada jadwal kunjungan pada tanggal ini.'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Gunakan form Buat Jadwal Kunjungan di atas.</p>
          </div>
        ) : (
          <div className={`overflow-x-auto border border-slate-100 dark:border-slate-800 rounded-lg ${listLoading ? 'opacity-60' : ''}`}>
            <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 text-[11px] font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200 dark:border-slate-700">
                  <th scope="col" className="py-2.5 px-4">Waktu</th>
                  <th scope="col" className="py-2.5 px-4">Pasien</th>
                  <th scope="col" className="py-2.5 px-4">Poli / Jenis</th>
                  <th scope="col" className="py-2.5 px-4">Dokter</th>
                  <th scope="col" className="py-2.5 px-4">Status</th>
                  <th scope="col" className="py-2.5 px-4">SATUSEHAT</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs text-slate-700 dark:text-slate-200">
                {list.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-medium text-cyan-700 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {a.jamMulai}–{a.jamSelesai}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{a.kode}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800 dark:text-slate-100">{a.pasien.nama}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{a.pasien.nomorRM}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div>{a.poli.nama}</div>
                      <div className="text-[11px] text-slate-400">{a.jenisLabel}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <Stethoscope className="w-3.5 h-3.5 text-slate-400" />
                        {a.dokter.nama}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${STATUS_STYLE[a.status]}`}>
                        {a.statusLabel}
                      </span>
                      {a.nomorKunjungan && <div className="text-[10px] text-slate-400 mt-0.5">{a.nomorKunjungan}</div>}
                      {a.alasanBatal && (
                        <div className="text-[10px] text-slate-400 mt-0.5 max-w-[160px] truncate" title={a.alasanBatal}>
                          {a.alasanBatal}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {a.satuSehat.siap ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 text-[11px]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Data lengkap
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 text-amber-600 text-[11px]"
                          title={a.satuSehat.kendala.join(', ')}
                        >
                          <CloudOff className="w-3.5 h-3.5" /> {a.satuSehat.kendala[0]}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {a.status === 'booked' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(a)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-rose-600 border border-rose-200 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Batalkan
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            {listLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-600" />}
            Menampilkan <strong className="text-slate-700 dark:text-slate-200">{first}–{last}</strong> dari{' '}
            <strong className="text-slate-700 dark:text-slate-200">{meta.totalData}</strong> jadwal
          </div>
          <div className="flex items-center gap-4">
            <select
              aria-label="Baris per halaman"
              value={perPage}
              onChange={(e) => dispatch(setListPerPage(Number(e.target.value)))}
              className="px-2 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded cursor-pointer"
            >
              {[10, 25, 50].map((n) => (
                <option key={n} value={n}>
                  {n} baris
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                disabled={page <= 1 || listLoading}
                onClick={() => dispatch(setListPage(page - 1))}
                className="p-1 border border-slate-200 dark:border-slate-700 rounded disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 font-medium text-slate-700 dark:text-slate-200">
                {meta.currentPage} / {meta.lastPage}
              </span>
              <button
                type="button"
                aria-label="Halaman berikutnya"
                disabled={page >= meta.lastPage || listLoading}
                onClick={() => dispatch(setListPage(page + 1))}
                className="p-1 border border-slate-200 dark:border-slate-700 rounded disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {cancelTarget && (
          <CancelDialog
            jadwal={cancelTarget}
            onClose={() => setCancelTarget(null)}
            onDone={() => {
              setCancelTarget(null);
              onChanged?.();
            }}
          />
        )}
      </section>
    );
  },
);

function CancelDialog({
  jadwal,
  onClose,
  onDone,
}: {
  jadwal: JadwalKunjungan;
  onClose: () => void;
  onDone: () => void;
}) {
  const dispatch = useAppDispatch();
  const [alasan, setAlasan] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const submit = async () => {
    if (alasan.trim().length < 3) {
      setError('Alasan pembatalan minimal 3 karakter.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await dispatch(cancelJadwal({ id: jadwal.id, alasan: alasan.trim() })).unwrap();
      dispatch(showNotification({ title: 'Jadwal Dibatalkan', message: `Jadwal ${jadwal.kode} dibatalkan.`, type: 'success' }));
      onDone();
    } catch (err) {
      setError((err as { message?: string })?.message ?? 'Gagal membatalkan jadwal');
    } finally {
      setBusy(false);
    }
  };

  // Portal: lepas dari stacking context halaman agar menutupi topbar & sidebar.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="batal-jadwal-title"
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-2xl p-6 space-y-4"
      >
        <div>
          <h3 id="batal-jadwal-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Batalkan Jadwal
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            {jadwal.pasien.nama} · {formatTanggal(jadwal.tanggal)} {jadwal.jamMulai} · {jadwal.dokter.nama}
          </p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Alasan pembatalan<span className="text-rose-500 ml-0.5">*</span>
          </span>
          <textarea
            rows={3}
            maxLength={255}
            autoFocus
            value={alasan}
            onChange={(e) => setAlasan(e.target.value)}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-500/15 resize-none"
            placeholder="Contoh: pasien meminta pindah jadwal"
          />
        </label>
        {error && (
          <p role="alert" className="text-xs text-rose-600">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            Kembali
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-60 cursor-pointer"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Batalkan Jadwal
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
