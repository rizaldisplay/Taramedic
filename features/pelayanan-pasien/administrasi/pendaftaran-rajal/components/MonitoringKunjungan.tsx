'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  FileText,
  Clock,
  CheckCircle2,
  Search,
  Calendar,
  CalendarClock,
  ChevronDown,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Eye,
  Users,
  Loader2,
  RefreshCw,
  UserCheck,
} from 'lucide-react';
import { api } from '@/services/api';
import { useAppDispatch } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import type { MonitoringResponse, MonitoringRow, StatusMonitoring } from '@/types/domain/monitoring';
import { fetchPatientSummary, togglePatientPanel } from '../slices/patientSlice';
import { setVisitField } from '../slices/visitSlice';
import DetailPasienModal from './DetailPasienModal';

const SEARCH_DEBOUNCE_MS = 350;
const AUTO_REFRESH_MS = 30_000;
const todayIso = () => new Date().toLocaleDateString('en-CA');

const STATUS_STYLE: Record<StatusMonitoring, { badge: string; dot: string }> = {
  Terjadwal: { badge: 'bg-violet-50 text-violet-700', dot: 'bg-violet-500' },
  'Belum Dibuat Kunjungan': { badge: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' },
  Menunggu: { badge: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  'Sedang Dilayani': { badge: 'bg-cyan-50 text-cyan-700', dot: 'bg-cyan-500' },
  Selesai: { badge: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  'Tidak Hadir': { badge: 'bg-orange-50 text-orange-700', dot: 'bg-orange-500' },
  Dibatalkan: { badge: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500' },
};

const SEMUA_STATUS = Object.keys(STATUS_STYLE) as StatusMonitoring[];

const CARDS: { status: '' | StatusMonitoring; label: string; icon: React.ElementType; tone: string }[] = [
  { status: '', label: 'Semua Rekam', icon: FileText, tone: 'bg-indigo-50 text-indigo-600' },
  { status: 'Terjadwal', label: 'Terjadwal', icon: CalendarClock, tone: 'bg-violet-50 text-violet-600' },
  { status: 'Belum Dibuat Kunjungan', label: 'Belum Dibuat Kunjungan', icon: CreditCard, tone: 'bg-slate-100 text-slate-500' },
  { status: 'Menunggu', label: 'Menunggu', icon: Clock, tone: 'bg-amber-50 text-amber-600' },
  { status: 'Sedang Dilayani', label: 'Sedang Dilayani', icon: Activity, tone: 'bg-cyan-50 text-cyan-600' },
  { status: 'Selesai', label: 'Selesai', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
];

interface MonitoringProps {
  activeTab: 'data' | 'monitoring';
  onTabChange: (tab: 'data' | 'monitoring') => void;
}

/**
 * Monitoring perjalanan pasien: tiket antrean pendaftaran -> kunjungan, plus jadwal dari
 * Penjadwalan Kunjungan. Data dari GET /registration/monitoring (tanpa NIK / No. HP).
 */
export default function MonitoringKunjungan({ activeTab, onTabChange }: MonitoringProps) {
  const dispatch = useAppDispatch();

  const [dari, setDari] = useState(todayIso);
  const [sampai, setSampai] = useState(todayIso);
  const [status, setStatus] = useState<'' | StatusMonitoring>('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  const [result, setResult] = useState<MonitoringResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);
  const requestRef = useRef(0);

  // Kata kunci di-debounce
  useEffect(() => {
    const t = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [q]);

  const load = useCallback(async () => {
    const id = ++requestRef.current;
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<MonitoringResponse>('/registration/monitoring', {
        params: { dari, sampai, status: status || undefined, q: query || undefined, page, perPage },
      });
      if (id === requestRef.current) setResult(res.data);
    } catch (err) {
      if (id === requestRef.current) {
        setError(
          (err as { response?: { data?: { message?: string } } })?.response?.data?.message ??
            'Gagal memuat data monitoring',
        );
      }
    } finally {
      if (id === requestRef.current) setLoading(false);
    }
  }, [dari, sampai, status, query, page, perPage]);

  // Dijadwalkan (bukan dipanggil langsung) agar setState tidak berjalan sinkron di effect.
  useEffect(() => {
    const t = window.setTimeout(load, 0);
    return () => window.clearTimeout(t);
  }, [load]);

  // Perbarui otomatis bila periode mencakup hari ini
  const includesToday = dari <= todayIso() && todayIso() <= sampai;
  useEffect(() => {
    if (!includesToday) return;
    const t = window.setInterval(load, AUTO_REFRESH_MS);
    return () => window.clearInterval(t);
  }, [includesToday, load]);

  const pilihStatus = (s: '' | StatusMonitoring) => {
    setStatus(s);
    setPage(1);
  };

  // Jadwal hari ini -> buka panel pendaftaran dengan pasien & poli/dokter dari jadwal.
  const daftarkanDariJadwal = async (row: MonitoringRow) => {
    if (!row.pasien) return;
    try {
      await dispatch(fetchPatientSummary({ id: row.pasien.id, select: true })).unwrap();
      dispatch(togglePatientPanel(true));
      if (row.poliId) dispatch(setVisitField({ field: 'poliId', value: String(row.poliId) }));
      if (row.dokterId) dispatch(setVisitField({ field: 'dokterId', value: String(row.dokterId) }));
      dispatch(
        showNotification({
          title: 'Pasien Dipilih',
          message: `${row.pasien.nama} siap didaftarkan. Poli & dokter diisi dari jadwal ${row.jadwal?.kode ?? ''}.`,
          type: 'success',
        }),
      );
    } catch (err) {
      dispatch(
        showNotification({
          title: 'Gagal Memilih Pasien',
          message: typeof err === 'string' ? err : 'Data pasien tidak dapat dimuat.',
          type: 'error',
        }),
      );
    }
  };

  const meta = result?.meta;
  const rows = result?.data ?? [];
  const first = !meta || meta.totalData === 0 ? 0 : (meta.currentPage - 1) * meta.perPage + 1;
  const last = meta ? Math.min(meta.currentPage * meta.perPage, meta.totalData) : 0;

  return (
    <div className="w-full h-full p-6 font-sans text-slate-700 flex flex-col bg-white">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <Activity className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Monitoring Pendaftaran & Kunjungan</h1>
            <p className="text-xs text-slate-500">Antrean, kunjungan, dan jadwal pasien dalam satu tampilan.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Muat ulang
        </button>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 mb-6 flex gap-6">
        <TabButton active={activeTab === 'data'} onClick={() => onTabChange('data')} icon={<Users className="w-4 h-4" />}>
          Data Pasien
        </TabButton>
        <TabButton
          active={activeTab === 'monitoring'}
          onClick={() => onTabChange('monitoring')}
          icon={<Activity className="w-4 h-4" />}
        >
          Monitoring Pendaftaran & Kunjungan
        </TabButton>
      </div>

      {/* Kartu ringkasan (klik = filter) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 mb-6">
        {CARDS.map(({ status: s, label, icon: Icon, tone }) => {
          const value = s === '' ? result?.ringkasan.total : result?.ringkasan[s];
          const active = status === s;
          return (
            <button
              key={label}
              type="button"
              aria-pressed={active}
              onClick={() => pilihStatus(s)}
              className={`text-left bg-white p-3.5 rounded-xl border flex items-center gap-3 shadow-xs transition-colors cursor-pointer ${
                active ? 'border-indigo-400 ring-2 ring-indigo-500/15' : 'border-slate-200 hover:border-slate-300'
              }`}
            >
              <div className={`p-2.5 rounded-lg shrink-0 ${tone}`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 truncate">{label}</p>
                <p className="text-xl font-bold text-slate-800">{value ?? '–'}</p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Filter */}
      <div className="flex flex-col lg:flex-row gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            aria-label="Cari rekam"
            maxLength={100}
            placeholder="Cari pasien, No. RM, nomor antrean, kunjungan, atau kode jadwal"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 placeholder:text-slate-400"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <DateInput
            label="Dari"
            value={dari}
            onChange={(v) => {
              setDari(v);
              if (v > sampai) setSampai(v);
              setPage(1);
            }}
          />
          <DateInput
            label="Sampai"
            value={sampai}
            min={dari}
            onChange={(v) => {
              setSampai(v);
              setPage(1);
            }}
          />
          <div className="relative">
            <select
              aria-label="Filter status"
              value={status}
              onChange={(e) => pilihStatus(e.target.value as '' | StatusMonitoring)}
              className="appearance-none bg-white border border-slate-200 rounded-xl px-3 py-2 pr-8 text-xs text-slate-600 outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 cursor-pointer font-medium"
            >
              <option value="">Semua status</option>
              {SEMUA_STATUS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Isi */}
      {error ? (
        <div role="alert" className="flex-1 min-h-[240px] flex flex-col items-center justify-center gap-3 text-sm text-rose-600">
          {error}
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-200 rounded-lg text-xs font-semibold hover:bg-rose-50 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Coba lagi
          </button>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex-1 min-h-[320px] flex flex-col items-center justify-center p-8 border border-slate-100 rounded-2xl bg-white text-center">
          {loading ? (
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
          ) : (
            <>
              <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mb-3">
                <Activity className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-800 mb-1">Tidak ada rekam pada filter ini</h3>
              <p className="text-xs text-slate-400 max-w-sm leading-relaxed">
                Ubah rentang tanggal, status, atau kata kunci untuk melihat data.
              </p>
            </>
          )}
        </div>
      ) : (
        <div
          className={`bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto flex-1 flex flex-col justify-between ${loading ? 'opacity-70' : ''}`}
        >
          <table className="w-full text-left text-xs text-slate-600 border-collapse min-w-[900px]">
            <thead className="bg-slate-50/50 uppercase text-[11px] font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th scope="col" className="px-4 py-3.5">Antrean / Jadwal</th>
                <th scope="col" className="px-4 py-3.5">Identitas Pasien</th>
                <th scope="col" className="px-4 py-3.5">Waktu</th>
                <th scope="col" className="px-4 py-3.5">Tujuan & Dokter</th>
                <th scope="col" className="px-4 py-3.5">Status</th>
                <th scope="col" className="px-4 py-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <MonitoringTableRow
                  key={r.id}
                  row={r}
                  showDate={dari !== sampai}
                  onDetail={(id) => setDetailId(id)}
                  onDaftarkan={daftarkanDariJadwal}
                />
              ))}
            </tbody>
          </table>

          <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-slate-200 gap-3 text-xs text-slate-500">
            <div>
              Menampilkan <strong className="text-slate-700">{first}–{last}</strong> dari{' '}
              <strong className="text-slate-700">{meta?.totalData ?? 0}</strong> rekam
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2">
                <span>Baris</span>
                <select
                  value={perPage}
                  onChange={(e) => {
                    setPerPage(Number(e.target.value));
                    setPage(1);
                  }}
                  className="px-2 py-1 bg-white border border-slate-200 rounded text-slate-700 cursor-pointer"
                >
                  {[10, 25, 50].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Halaman sebelumnya"
                  disabled={!meta || meta.currentPage <= 1 || loading}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1 border border-slate-200 rounded text-slate-600 disabled:text-slate-300 disabled:bg-slate-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="px-2 font-medium text-slate-700">
                  {meta?.currentPage ?? 1} / {meta?.lastPage ?? 1}
                </span>
                <button
                  type="button"
                  aria-label="Halaman berikutnya"
                  disabled={!meta || meta.currentPage >= meta.lastPage || loading}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1 border border-slate-200 rounded text-slate-600 disabled:text-slate-300 disabled:bg-slate-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <DetailPasienModal isOpen={detailId !== null} onClose={() => setDetailId(null)} patientId={detailId} />
    </div>
  );
}

function MonitoringTableRow({
  row: r,
  showDate,
  onDetail,
  onDaftarkan,
}: {
  row: MonitoringRow;
  showDate: boolean;
  onDetail: (patientId: number) => void;
  onDaftarkan: (row: MonitoringRow) => void;
}) {
  const style = STATUS_STYLE[r.status];
  const bisaDidaftarkan = r.sumber === 'jadwal' && r.status === 'Terjadwal' && r.tanggal === todayIso();

  return (
    <tr className="hover:bg-slate-50/80 transition-colors">
      <td className="px-4 py-4">
        {r.nomorAntrean ? (
          <p className="font-bold text-slate-800">{r.nomorAntrean}</p>
        ) : (
          <p className="font-semibold text-violet-700">Jadwal {r.jadwal?.jam}</p>
        )}
        {r.jadwal && <p className="text-[10px] text-slate-400 font-mono">{r.jadwal.kode}</p>}
        {showDate && <p className="text-[10px] text-slate-400">{formatTanggal(r.tanggal)}</p>}
      </td>
      <td className="px-4 py-4">
        {r.pasien ? (
          <>
            <p className="font-bold text-slate-800">{r.pasien.nama}</p>
            <p className="text-slate-400 text-[11px] font-mono">{r.pasien.nomorRM}</p>
          </>
        ) : (
          <p className="text-slate-400 italic">Pasien belum diidentifikasi</p>
        )}
      </td>
      <td className="px-4 py-4 text-slate-600 space-y-0.5">
        {r.waktuAmbil && <p>Ambil antrean {r.waktuAmbil}</p>}
        {r.waktuPanggil && <p className="text-[10px] text-slate-400">Dipanggil {r.waktuPanggil}</p>}
        {r.waktuDaftar && <p className="text-[10px] text-slate-400">Kunjungan dibuat {r.waktuDaftar}</p>}
        {!r.waktuAmbil && !r.waktuDaftar && r.jadwal && <p>Jadwal {r.jadwal.jam}</p>}
      </td>
      <td className="px-4 py-4">
        <p className="font-semibold text-slate-700">{r.poli ?? '-'}</p>
        <p className="text-[10px] text-slate-400">{r.dokter ?? '-'}</p>
        {r.nomorKunjungan && <p className="text-[10px] text-slate-400 font-mono">{r.nomorKunjungan}</p>}
      </td>
      <td className="px-4 py-4">
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold text-[11px] ${style.badge}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
          {r.status}
        </span>
        {r.keterangan && (
          <p className="text-[10px] text-slate-400 mt-1 max-w-[180px] truncate" title={r.keterangan}>
            {r.keterangan}
          </p>
        )}
      </td>
      <td className="px-4 py-4">
        <div className="flex items-center justify-center gap-1.5">
          {bisaDidaftarkan && (
            <button
              type="button"
              onClick={() => onDaftarkan(r)}
              title="Pilih pasien & isi poli/dokter dari jadwal"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-cyan-600 text-white rounded-lg text-[11px] font-semibold hover:bg-cyan-700 cursor-pointer"
            >
              <UserCheck className="w-3.5 h-3.5" /> Daftarkan
            </button>
          )}
          {r.pasien && (
            <button
              type="button"
              onClick={() => onDetail(r.pasien!.id)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-400" /> Detail
            </button>
          )}
          {r.sumber === 'jadwal' && (
            <Link
              href="/penjadwalan-kunjungan"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-white border border-slate-200 rounded-lg text-[11px] font-semibold text-violet-700 hover:bg-violet-50"
            >
              <Calendar className="w-3.5 h-3.5" /> Jadwal
            </Link>
          )}
        </div>
      </td>
    </tr>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
        active ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'
      }`}
    >
      {icon}
      {children}
    </button>
  );
}

function DateInput({
  label,
  value,
  min,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="relative flex items-center bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-xs text-slate-600">
      <Calendar className="w-3.5 h-3.5 text-slate-400 mr-2 shrink-0" />
      <span className="text-slate-400 mr-2">{label}</span>
      <input
        type="date"
        value={value}
        min={min}
        onChange={(e) => e.target.value && onChange(e.target.value)}
        className="outline-none bg-transparent text-slate-700 cursor-pointer font-medium"
      />
    </label>
  );
}

function formatTanggal(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}
