'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Check,
  Clock,
  Hourglass,
  Search,
  ChevronDown,
  ClipboardList,
  User,
  Megaphone,
  X,
  Volume2,
  CheckCircle2,
  SkipForward,
  Stethoscope,
  Loader2,
  RefreshCw,
  Ban,
  CalendarClock,
} from 'lucide-react';
import { useAppDispatch } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import type { KunjunganPoli, OpsiPoli, StatusPoli, WorklistPoli } from '@/types/domain/poliRawatJalan';
import { Header } from './Header';
import {
  fetchOpsiPoli,
  fetchWorklist,
  panggilBerikutnya,
  panggilPasien,
  pesanError,
  ubahStatus,
} from '../services/poliApi';

type Tab = 'antre' | 'Dilayani' | 'Selesai' | 'Batal' | 'semua';

const TABS: { key: Tab; label: string }[] = [
  { key: 'antre', label: 'Antre' },
  { key: 'Dilayani', label: 'Dilayani' },
  { key: 'Selesai', label: 'Selesai' },
  { key: 'Batal', label: 'Batal' },
  { key: 'semua', label: 'Semua' },
];

const ANTRE: StatusPoli[] = ['Terdaftar', 'Dipanggil', 'Dilewati'];
const REFRESH_MS = 15_000;
const STORAGE_KEY = 'poliRawatJalan:poliId';

const STATUS_STYLE: Record<StatusPoli, string> = {
  Terdaftar: 'bg-amber-50 text-amber-700 border-amber-200',
  Dipanggil: 'bg-cyan-50 text-[#008ba6] border-cyan-200',
  Dilewati: 'bg-slate-100 text-slate-600 border-slate-200',
  Dilayani: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Selesai: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Batal: 'bg-rose-50 text-rose-700 border-rose-200',
};

const PRIORITAS_STYLE: Record<string, string> = {
  Darurat: 'bg-rose-600 text-white',
  Prioritas: 'bg-amber-500 text-white',
};

function todayJakarta(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
}

function formatMenit(menit: number | null): string {
  if (menit === null) return '-';
  if (menit < 60) return `${menit} mnt`;
  return `${Math.floor(menit / 60)} j ${menit % 60} mnt`;
}

/**
 * Worklist Poli Rawat Jalan: antrean kunjungan per poli hari ini, panggil
 * pasien ke ruang (diumumkan di layar TV unit poli), dan alur pelayanan
 * Menunggu → Dipanggil → Dilayani → Selesai (FHIR Encounter).
 */
export default function RawatJalan() {
  const dispatch = useAppDispatch();
  const [opsi, setOpsi] = useState<OpsiPoli[] | null>(null);
  const [opsiError, setOpsiError] = useState<string | null>(null);
  const [poliId, setPoliId] = useState<number | null>(null);
  const [dokterId, setDokterId] = useState<number | null>(null);
  const [lokasiId, setLokasiId] = useState<number | null>(null);
  const [tanggal, setTanggal] = useState<string>(todayJakarta);
  const [cari, setCari] = useState('');
  const [cariAktif, setCariAktif] = useState('');
  const [tab, setTab] = useState<Tab>('antre');
  const [worklist, setWorklist] = useState<WorklistPoli | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | 'next' | null>(null);
  const [batalTarget, setBatalTarget] = useState<KunjunganPoli | null>(null);
  const requestSeq = useRef(0);

  const poli = useMemo(() => opsi?.find((p) => p.id === poliId) ?? null, [opsi, poliId]);
  const isToday = tanggal === todayJakarta();

  // Opsi poli; pilihan poli terakhir diingat di perangkat ini.
  useEffect(() => {
    let cancelled = false;
    fetchOpsiPoli()
      .then((data) => {
        if (cancelled) return;
        setOpsi(data);
        const saved = Number(window.localStorage.getItem(STORAGE_KEY));
        const awal = data.find((p) => p.id === saved) ?? data[0];
        if (awal) {
          setPoliId(awal.id);
          setLokasiId(awal.ruang[0]?.id ?? null);
        }
      })
      .catch((e) => !cancelled && setOpsiError(pesanError(e, 'Gagal memuat daftar poli.')));
    return () => {
      cancelled = true;
    };
  }, []);

  // Pencarian ditunda sedikit agar tidak memanggil server tiap ketikan.
  useEffect(() => {
    const t = setTimeout(() => setCariAktif(cari), 350);
    return () => clearTimeout(t);
  }, [cari]);

  const load = useCallback(() => {
    if (!poliId) return;
    const seq = ++requestSeq.current;
    setLoading(true);
    fetchWorklist({ poliId, tanggal, dokterId, q: cariAktif })
      .then((data) => {
        if (seq !== requestSeq.current) return;
        setWorklist(data);
        setLoadError(null);
      })
      .catch((e) => seq === requestSeq.current && setLoadError(pesanError(e, 'Gagal memuat antrean poli.')))
      .finally(() => seq === requestSeq.current && setLoading(false));
  }, [poliId, tanggal, dokterId, cariAktif]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    // Muat ulang berkala hanya untuk hari ini (antrean berubah dari loket/ruang lain).
    const timer = isToday ? setInterval(() => document.visibilityState === 'visible' && load(), REFRESH_MS) : null;
    return () => {
      clearTimeout(first);
      if (timer) clearInterval(timer);
    };
  }, [load, isToday]);

  const pilihPoli = (id: number) => {
    setPoliId(id);
    setDokterId(null);
    setLokasiId(opsi?.find((p) => p.id === id)?.ruang[0]?.id ?? null);
    setWorklist(null);
    window.localStorage.setItem(STORAGE_KEY, String(id));
  };

  const notify = (type: 'success' | 'error', title: string, message: string) =>
    dispatch(showNotification({ title, message, type }));

  const jalankan = async (key: number | 'next', aksi: () => Promise<{ message: string }>, judul: string) => {
    setBusyId(key);
    try {
      const res = await aksi();
      notify('success', judul, res.message);
      load();
      return true;
    } catch (e) {
      notify('error', 'Gagal', pesanError(e));
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const rows = useMemo(() => worklist?.data ?? [], [worklist]);
  const r = worklist?.ringkasan;

  const tabCounts: Record<Tab, number> = {
    antre: r ? r.menunggu + r.dipanggil + r.dilewati : 0,
    Dilayani: r?.dilayani ?? 0,
    Selesai: r?.selesai ?? 0,
    Batal: r?.batal ?? 0,
    semua: r?.total ?? 0,
  };

  const tampil = useMemo(
    () =>
      rows.filter((row) =>
        tab === 'semua' ? true : tab === 'antre' ? ANTRE.includes(row.status) : row.status === tab,
      ),
    [rows, tab],
  );

  const dipanggil = rows.filter((row) => row.status === 'Dipanggil');
  const dilayani = rows.filter((row) => row.status === 'Dilayani');
  const antreBerikutnya = rows.filter(
    (row) => row.status === 'Terdaftar' && (!dokterId || row.dokter?.id === dokterId),
  ).length;

  const bukaLayar = () => {
    if (!poli) return;
    window.open(`/kiosq-antrian?unit=${encodeURIComponent(poli.unitLayar)}`, '_blank', 'noopener,noreferrer');
  };

  const dokterLabel = dokterId ? poli?.dokter.find((d) => d.id === dokterId)?.nama : 'Semua dokter';

  return (
    <>
      <Header
        description={poli ? `${poli.nama} · ${dokterLabel ?? 'Semua dokter'}` : 'Pilih poli untuk mulai melayani'}
        onOpenDisplay={poli ? bukaLayar : undefined}
        onRefresh={poliId ? load : undefined}
        refreshing={loading}
      />

      <div className="w-full h-full font-sans text-slate-700 dark:text-slate-200">
        {opsiError && (
          <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            {opsiError}
          </div>
        )}

        {/* FILTER: POLI, DOKTER, TANGGAL */}
        <div className="mb-4 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_180px] gap-3">
          <SelectField
            id="poli"
            label="Poli"
            value={poliId ?? ''}
            disabled={!opsi}
            onChange={(v) => pilihPoli(Number(v))}
            options={(opsi ?? []).map((p) => ({ value: p.id, label: p.nama }))}
            placeholder={opsi ? 'Pilih poli' : 'Memuat…'}
          />
          <SelectField
            id="dokter"
            label="Dokter"
            value={dokterId ?? ''}
            disabled={!poli}
            onChange={(v) => setDokterId(v ? Number(v) : null)}
            options={(poli?.dokter ?? []).map((d) => ({ value: d.id, label: d.nama }))}
            placeholder="Semua dokter"
            allowEmpty
          />
          <div>
            <label htmlFor="tanggal-poli" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Tanggal
            </label>
            <input
              id="tanggal-poli"
              type="date"
              value={tanggal}
              max={todayJakarta()}
              onChange={(e) => e.target.value && setTanggal(e.target.value)}
              className="w-full h-10 px-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-[13px] focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
          </div>
        </div>

        {!isToday && (
          <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            Menampilkan riwayat {tanggal}. Panggilan dan perubahan status hanya untuk kunjungan hari ini.
          </p>
        )}

        {/* KARTU RINGKASAN */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <MetricCard icon={Users} tone="cyan" label="Total Kunjungan" value={r?.total} sub={isToday ? 'Hari ini' : tanggal} />
          <MetricCard icon={Hourglass} tone="amber" label="Menunggu" value={tabCounts.antre} sub={`${r?.dilewati ?? 0} dilewati`} />
          <MetricCard icon={Stethoscope} tone="indigo" label="Sedang Dilayani" value={r?.dilayani} sub={`${r?.dipanggil ?? 0} dipanggil`} />
          <MetricCard
            icon={Check}
            tone="emerald"
            label="Selesai"
            value={r?.selesai}
            sub={r?.rataTunggu != null ? `Rata-rata tunggu ${formatMenit(r.rataTunggu)}` : 'Rata-rata tunggu -'}
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-4 items-start">
          {/* DAFTAR ANTREAN POLI */}
          <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
            <div className="px-5 pt-5 pb-4 flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-[17px] font-bold text-[#0f3d56] dark:text-slate-100">Daftar Antrean Poli</h2>
                <p className="text-xs text-slate-400 mt-0.5">Urut prioritas (Darurat, Prioritas, Normal), lalu waktu daftar</p>
              </div>
              <span className="text-xs font-medium text-slate-500 inline-flex items-center gap-1.5">
                {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {tampil.length} pasien ditampilkan
              </span>
            </div>

            <div className="px-5 pb-4">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={cari}
                  maxLength={50}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari nama pasien, No. RM, nomor antrean…"
                  aria-label="Cari pasien"
                  className="w-full pl-10 pr-8 py-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs sm:text-[13px] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
                {cari && (
                  <button type="button" onClick={() => setCari('')} aria-label="Hapus pencarian" className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div role="tablist" aria-label="Filter status" className="px-5 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-6 overflow-x-auto">
              {TABS.map((t) => {
                const active = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(t.key)}
                    className={`relative pb-3 pt-1 inline-flex items-center gap-2 text-xs sm:text-[13px] whitespace-nowrap cursor-pointer ${
                      active ? 'text-[#008ba6] font-bold' : 'text-slate-500 font-semibold hover:text-slate-700'
                    }`}
                  >
                    {t.label}
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${active ? 'bg-cyan-100/80 text-[#007b94]' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'}`}>
                      {tabCounts[t.key]}
                    </span>
                    {active && <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#009bb8]" />}
                  </button>
                );
              })}
            </div>

            {loadError && (
              <div role="alert" className="mx-5 mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 flex items-center justify-between gap-3">
                <span>{loadError}</span>
                <button type="button" onClick={load} className="inline-flex items-center gap-1 font-semibold underline cursor-pointer">
                  <RefreshCw className="w-3.5 h-3.5" /> Coba lagi
                </button>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[860px]">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3">No. Antrean</th>
                    <th className="px-4 py-3">Pasien</th>
                    <th className="px-4 py-3">Penjamin</th>
                    <th className="px-4 py-3">Dokter</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3">Tunggu</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                  {tampil.map((row) => (
                    <tr key={row.id} className={`hover:bg-slate-50/90 dark:hover:bg-slate-800/40 ${row.status === 'Dipanggil' ? 'bg-cyan-50/40 dark:bg-cyan-950/20' : ''}`}>
                      <td className="px-5 py-3.5">
                        <span className="font-extrabold text-[#0f3d56] dark:text-slate-100 tabular-nums">{row.nomorAntrean ?? '-'}</span>
                        {row.prioritas && PRIORITAS_STYLE[row.prioritas] && (
                          <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold ${PRIORITAS_STYLE[row.prioritas]}`}>{row.prioritas}</span>
                        )}
                        <p className="text-[11px] text-slate-400 font-mono mt-0.5">{row.nomorKunjungan}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-bold text-slate-800 dark:text-slate-100">{row.pasien?.nama ?? '-'}</p>
                        <p className="text-[11px] text-slate-400">
                          RM {row.pasien?.nomorRM ?? '-'} · {row.pasien?.jenisKelamin ?? '-'} · {row.pasien?.usia ?? '-'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {row.penjamin ?? '-'}
                        </span>
                        {row.jadwal && (
                          <p className="mt-1 text-[11px] text-teal-700 inline-flex items-center gap-1">
                            <CalendarClock className="w-3 h-3" /> Jadwal {row.jadwal.jam}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                        <p>{row.dokter?.nama ?? '-'}</p>
                        <p className="text-[11px] text-slate-400">{row.ruang?.nama ?? ''}</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${STATUS_STYLE[row.status]}`}>
                          {row.statusLabel}
                        </span>
                        {row.jumlahPanggil > 1 && <p className="text-[10px] text-slate-400 mt-1">Dipanggil {row.jumlahPanggil}×</p>}
                        {row.alasanBatal && <p className="text-[10px] text-rose-500 mt-1 max-w-[160px] truncate" title={row.alasanBatal}>{row.alasanBatal}</p>}
                      </td>
                      <td className="px-4 py-3.5 text-slate-500 tabular-nums whitespace-nowrap">
                        <p>Daftar {row.waktuDaftar ?? '-'}</p>
                        {row.waktuPanggil && <p className="text-[11px] text-slate-400">Panggil {row.waktuPanggil}</p>}
                        {row.waktuSelesai && <p className="text-[11px] text-slate-400">Selesai {row.waktuSelesai}</p>}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-slate-600 dark:text-slate-300 tabular-nums">{formatMenit(row.menitTunggu)}</td>
                      <td className="px-5 py-3.5">
                        <RowActions
                          row={row}
                          busy={busyId === row.id}
                          disabled={busyId !== null}
                          onCall={() => jalankan(row.id, () => panggilPasien(row.id, lokasiId), 'Pasien Dipanggil')}
                          onStatus={(s) => jalankan(row.id, () => ubahStatus(row.id, s), 'Status Diperbarui')}
                          onCancel={() => setBatalTarget(row)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {tampil.length === 0 && (
              <div className="min-h-[300px] flex flex-col items-center justify-center px-4 py-12 text-center">
                <div className="w-14 h-14 rounded-full bg-[#f0f9fb] border border-cyan-100 text-[#008ba6] flex items-center justify-center mb-3.5">
                  {worklist === null && poliId ? <Loader2 className="w-6 h-6 animate-spin" /> : <ClipboardList className="w-6 h-6 stroke-[1.75]" />}
                </div>
                <p className="text-sm font-bold text-[#0f3d56] dark:text-slate-100">
                  {worklist === null && poliId ? 'Memuat antrean…' : cariAktif ? 'Pasien tidak ditemukan.' : 'Belum ada pasien di tab ini.'}
                </p>
                <p className="text-xs text-slate-400 mt-1">Pasien yang didaftarkan kunjungan ke poli ini akan tampil di sini.</p>
              </div>
            )}
          </section>

          {/* PANEL PANGGILAN */}
          <aside className="space-y-4 lg:sticky lg:top-4">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 border-t-[3px] border-t-[#009bb8] p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
              {dipanggil.length === 0 ? (
                <div className="flex flex-col items-center justify-center text-center pt-2 pb-5 border-b border-slate-100 dark:border-slate-800">
                  <div className="w-12 h-12 rounded-full bg-[#f0f9fb] border border-cyan-100 flex items-center justify-center text-[#008ba6] mb-2.5">
                    <User className="w-6 h-6 stroke-[1.75]" />
                  </div>
                  <h3 className="text-sm font-bold text-[#0f3d56] dark:text-slate-100">Belum Ada Pasien Dipanggil</h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">Panggil antrean berikutnya untuk memulai layanan.</p>
                </div>
              ) : (
                <div className="space-y-4 pb-5 border-b border-slate-100 dark:border-slate-800">
                  {dipanggil.map((row) => (
                    <div key={row.id} className="text-center">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#f0f9fb] border border-cyan-200/70 text-[#008ba6] text-[10px] font-bold uppercase tracking-wider">
                        Sedang Dipanggil{row.jumlahPanggil > 1 ? ` · ${row.jumlahPanggil}×` : ''}
                      </span>
                      <div className="text-4xl font-black text-[#008ba6] tracking-tight my-2 tabular-nums">{row.nomorAntrean}</div>
                      <p className="text-sm font-bold text-[#0f3d56] dark:text-slate-100">{row.pasien?.nama}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        RM {row.pasien?.nomorRM} · {row.ruang?.nama ?? row.poli?.nama}
                      </p>
                      <div className="grid grid-cols-3 gap-1.5 mt-4">
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => jalankan(row.id, () => panggilPasien(row.id, lokasiId), 'Panggil Ulang')}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-[#f0f9fb] text-[11px] font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-60 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5 text-[#008ba6]" /> Ulang
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => jalankan(row.id, () => ubahStatus(row.id, 'Dilewati'), 'Pasien Dilewati')}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-amber-50 text-[11px] font-semibold text-amber-700 disabled:opacity-60 cursor-pointer"
                        >
                          <SkipForward className="w-3.5 h-3.5" /> Lewati
                        </button>
                        <button
                          type="button"
                          disabled={busyId !== null}
                          onClick={() => jalankan(row.id, () => ubahStatus(row.id, 'Dilayani'), 'Mulai Dilayani')}
                          className="inline-flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-[11px] font-semibold text-white disabled:opacity-60 cursor-pointer"
                        >
                          {busyId === row.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Stethoscope className="w-3.5 h-3.5" />} Layani
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-4 space-y-3">
                <SelectField
                  id="ruang-poli"
                  label="Ruang Pemanggilan"
                  value={lokasiId ?? ''}
                  disabled={!poli || poli.ruang.length === 0}
                  onChange={(v) => setLokasiId(v ? Number(v) : null)}
                  options={(poli?.ruang ?? []).map((l) => ({ value: l.id, label: l.nama }))}
                  placeholder={poli && poli.ruang.length === 0 ? 'Ruang kunjungan pasien' : 'Pilih ruang'}
                  allowEmpty={!!poli && poli.ruang.length === 0}
                />
                <button
                  type="button"
                  disabled={!poliId || !isToday || busyId !== null || antreBerikutnya === 0}
                  onClick={() =>
                    poliId && jalankan('next', () => panggilBerikutnya({ poliId, dokterId, lokasiId }), 'Pasien Dipanggil')
                  }
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs sm:text-[13px] font-semibold text-white bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] disabled:bg-[#86cbd8] disabled:cursor-not-allowed cursor-pointer"
                >
                  {busyId === 'next' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Megaphone className="w-4 h-4 shrink-0" />}
                  {!isToday ? 'Hanya untuk hari ini' : antreBerikutnya === 0 ? 'Tidak ada pasien menunggu' : `Panggil Berikutnya (${antreBerikutnya})`}
                </button>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Nomor diumumkan di layar TV {poli ? poli.nama : 'poli'}. Satu dokter hanya bisa memanggil satu pasien sampai pasien itu dilayani atau dilewati.
                </p>
              </div>
            </div>

            {dilayani.length > 0 && (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">Sedang Dilayani</h3>
                <ul className="space-y-2.5">
                  {dilayani.map((row) => (
                    <li key={row.id} className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          <span className="text-indigo-700 tabular-nums mr-1.5">{row.nomorAntrean}</span>
                          {row.pasien?.nama}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Mulai {row.waktuMulai} · {row.dokter?.nama}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyId !== null}
                        onClick={() => jalankan(row.id, () => ubahStatus(row.id, 'Selesai'), 'Pelayanan Selesai')}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white disabled:opacity-60 cursor-pointer"
                      >
                        {busyId === row.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />} Selesai
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="rounded-xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-[11px] text-slate-500 leading-relaxed flex gap-2">
              <Clock className="w-4 h-4 shrink-0 text-[#008ba6]" />
              <span>
                Status mengikuti SATUSEHAT Encounter: Menunggu/Dipanggil = <i>arrived</i>, Dilayani = <i>in-progress</i>, Selesai = <i>finished</i>, Batal = <i>cancelled</i>.
              </span>
            </div>
          </aside>
        </div>
      </div>

      {batalTarget && (
        <BatalDialog
          row={batalTarget}
          onClose={() => setBatalTarget(null)}
          onConfirm={async (alasan) => {
            const ok = await jalankan(batalTarget.id, () => ubahStatus(batalTarget.id, 'Batal', alasan), 'Kunjungan Dibatalkan');
            if (ok) setBatalTarget(null);
          }}
          busy={busyId === batalTarget.id}
        />
      )}
    </>
  );
}

function RowActions({
  row,
  busy,
  disabled,
  onCall,
  onStatus,
  onCancel,
}: {
  row: KunjunganPoli;
  busy: boolean;
  disabled: boolean;
  onCall: () => void;
  onStatus: (s: StatusPoli) => void;
  onCancel: () => void;
}) {
  const bisaBatal = row.statusBerikutnya.some((s) => s.value === 'Batal');
  const bisaSelesai = row.statusBerikutnya.some((s) => s.value === 'Selesai');

  return (
    <div className="flex items-center justify-end gap-1.5">
      {busy && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#008ba6]" />}
      {row.bisaDipanggil && (
        <button
          type="button"
          disabled={disabled}
          onClick={onCall}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-200 text-[11px] font-semibold text-[#008ba6] hover:bg-[#f0f9fb] disabled:opacity-60 cursor-pointer whitespace-nowrap"
        >
          <Volume2 className="w-3.5 h-3.5" /> {row.status === 'Terdaftar' ? 'Panggil' : 'Panggil Ulang'}
        </button>
      )}
      {bisaSelesai && (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onStatus('Selesai')}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-[11px] font-semibold text-white disabled:opacity-60 cursor-pointer"
        >
          <CheckCircle2 className="w-3.5 h-3.5" /> Selesai
        </button>
      )}
      {bisaBatal && (
        <button
          type="button"
          disabled={disabled}
          onClick={onCancel}
          aria-label={`Batalkan kunjungan ${row.nomorAntrean ?? ''}`}
          title="Batalkan kunjungan"
          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-60 cursor-pointer"
        >
          <Ban className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

function BatalDialog({
  row,
  busy,
  onClose,
  onConfirm,
}: {
  row: KunjunganPoli;
  busy: boolean;
  onClose: () => void;
  onConfirm: (alasan: string) => void;
}) {
  const [alasan, setAlasan] = useState('');
  const valid = alasan.trim().length >= 3;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="batal-title"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onConfirm(alasan.trim());
        }}
        className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 p-6 shadow-2xl"
      >
        <h2 id="batal-title" className="text-base font-bold text-slate-900 dark:text-slate-100">
          Batalkan kunjungan {row.nomorAntrean}?
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {row.pasien?.nama} · RM {row.pasien?.nomorRM}. Pasien tidak dapat didaftarkan ulang ke poli ini hari ini.
        </p>
        <label htmlFor="alasan-batal" className="mt-4 block text-xs font-bold text-slate-600 dark:text-slate-300">
          Alasan pembatalan
        </label>
        <textarea
          id="alasan-batal"
          rows={3}
          maxLength={255}
          autoFocus
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
          placeholder="Mis. pasien pulang sebelum dilayani"
          className="mt-1.5 w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:border-rose-400 focus:ring-4 focus:ring-rose-500/15"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 cursor-pointer">
            Kembali
          </button>
          <button
            type="submit"
            disabled={!valid || busy}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-60 cursor-pointer"
          >
            {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />} Batalkan Kunjungan
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
}

function SelectField({
  id,
  label,
  value,
  options,
  onChange,
  placeholder,
  disabled,
  allowEmpty,
}: {
  id: string;
  label: string;
  value: number | string;
  options: { value: number; label: string }[];
  onChange: (value: string) => void;
  placeholder: string;
  disabled?: boolean;
  allowEmpty?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          className="w-full h-10 appearance-none bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg pl-3.5 pr-9 text-xs sm:text-[13px] font-semibold text-slate-700 dark:text-slate-200 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15 disabled:opacity-60 cursor-pointer"
        >
          <option value="" disabled={!allowEmpty}>
            {placeholder}
          </option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
    </div>
  );
}

const TONES = {
  cyan: 'bg-[#e6f6fa] border-cyan-100 text-[#008ba6]',
  amber: 'bg-amber-50 border-amber-100 text-amber-600',
  indigo: 'bg-indigo-50 border-indigo-100 text-indigo-600',
  emerald: 'bg-emerald-50 border-emerald-100 text-emerald-600',
} as const;

function MetricCard({
  icon: Icon,
  tone,
  label,
  value,
  sub,
}: {
  icon: React.ElementType;
  tone: keyof typeof TONES;
  label: string;
  value: number | undefined;
  sub: string;
}) {
  return (
    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] flex items-center gap-4">
      <div className={`w-11 h-11 rounded-full border flex items-center justify-center shrink-0 ${TONES[tone]}`}>
        <Icon className="w-5 h-5 stroke-[1.9]" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-500">{label}</p>
        <div className="flex items-baseline gap-1.5 mt-0.5">
          <span className="text-2xl font-extrabold text-[#0f3d56] dark:text-slate-100 tabular-nums leading-none">{value ?? '–'}</span>
          <span className="text-xs font-medium text-slate-500">Pasien</span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1 truncate">{sub}</p>
      </div>
    </div>
  );
}
