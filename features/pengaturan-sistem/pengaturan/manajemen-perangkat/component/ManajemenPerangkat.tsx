'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  Ban,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LockOpen,
  LogOut,
  Monitor,
  RefreshCw,
  Search,
  ShieldAlert,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import type { MetaHalaman } from '@/types/domain/farmasi';
import type {
  AuditPerangkat,
  HasilLogin,
  JenisPerangkat,
  PenggunaRingkas,
  PerangkatPegawai,
  RingkasanPerangkat,
  RiwayatLogin,
  SesiAktif,
  StatusPerangkat,
} from '@/types/domain/perangkatPegawai';
import { Notice, type NoticeState } from '@/features/data-master/farmasi/components/Notice';
import { kelasMemuatUlang, useDebouncedValue, useServerList } from '@/features/data-master/farmasi/components/useServerList';
import {
  akhiriSesi,
  fetchAuditPerangkat,
  fetchPerangkat,
  fetchRingkasanPerangkat,
  fetchRiwayatLogin,
  fetchSesi,
  pesanError,
  ubahStatusPerangkat,
} from '../services/perangkatPegawaiApi';

/* =============================================================================
   Format & penanda kecil
   ============================================================================= */

type TabKey = 'perangkat' | 'sesi' | 'riwayat' | 'audit';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'perangkat', label: 'Perangkat' },
  { key: 'sesi', label: 'Sesi aktif' },
  { key: 'riwayat', label: 'Riwayat login' },
  { key: 'audit', label: 'Jejak tindakan' },
];

const pad = (n: number) => String(n).padStart(2, '0');
const hariIni = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const fmtWaktu = (iso: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

/** "5 menit lalu"; di atas 6 hari jatuh ke tanggal lengkap. */
const fmtRelatif = (iso: string | null) => {
  if (!iso) return '—';
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '—';
  const menit = Math.round((Date.now() - t) / 60000);
  if (menit < 1) return 'Baru saja';
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.round(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  const hari = Math.round(jam / 24);
  if (hari === 1) return 'Kemarin';
  if (hari < 7) return `${hari} hari lalu`;
  return fmtWaktu(iso);
};

const IKON_JENIS: Record<JenisPerangkat, React.ElementType> = { desktop: Monitor, ponsel: Smartphone, tablet: Tablet };
const LABEL_JENIS: Record<JenisPerangkat, string> = { desktop: 'Komputer', ponsel: 'Ponsel', tablet: 'Tablet' };

function UbinPerangkat({ jenis, diblokir = false }: { jenis: JenisPerangkat; diblokir?: boolean }) {
  const Ikon = IKON_JENIS[jenis] ?? Monitor;
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
        diblokir ? 'border-rose-200 bg-rose-50 text-rose-600' : 'border-[#cdeaf1] bg-[#edf7fc] text-[#0f3d56]'
      }`}
      title={LABEL_JENIS[jenis]}
    >
      <Ikon className="h-4 w-4" aria-hidden />
      <span className="sr-only">{LABEL_JENIS[jenis]}</span>
    </span>
  );
}

type GayaPil = { label: string; kelas: string; titik: string };

const GAYA_STATUS: Record<StatusPerangkat, GayaPil> = {
  aktif: { label: 'Sedang login', kelas: 'bg-[#e6f6f9] text-[#00708a]', titik: 'bg-[#009bb8]' },
  tidak_aktif: { label: 'Tidak ada sesi', kelas: 'bg-slate-100 text-slate-600', titik: 'bg-slate-400' },
  diblokir: { label: 'Diblokir', kelas: 'bg-rose-50 text-rose-700', titik: 'bg-rose-500' },
};

const GAYA_HASIL: Record<HasilLogin, GayaPil> = {
  berhasil: { label: 'Berhasil', kelas: 'bg-emerald-50 text-emerald-700', titik: 'bg-emerald-500' },
  gagal: { label: 'Gagal', kelas: 'bg-amber-50 text-amber-700', titik: 'bg-amber-500' },
  diblokir: { label: 'Ditolak', kelas: 'bg-rose-50 text-rose-700', titik: 'bg-rose-500' },
};

function Pil({ gaya }: { gaya: GayaPil }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${gaya.kelas}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${gaya.titik}`} aria-hidden />
      {gaya.label}
    </span>
  );
}

function SelPengguna({ p }: { p: PenggunaRingkas | null }) {
  if (!p) return <span className="text-slate-400">Akun dihapus</span>;
  return (
    <div className="min-w-0">
      <p className="truncate font-semibold text-slate-800">{p.nama}</p>
      <p className="truncate text-[11px] text-slate-500">
        {p.username}
        {p.roleLabel ? `, ${p.roleLabel}` : ''}
      </p>
    </div>
  );
}

function SelPerangkat({ nama, jenis, peramban, os, diblokir }: { nama: string; jenis: JenisPerangkat; peramban: string; os: string; diblokir?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <UbinPerangkat jenis={jenis} diblokir={diblokir} />
      <div className="min-w-0">
        <p className="truncate font-semibold text-slate-800">{nama}</p>
        <p className="truncate text-[11px] text-slate-500">
          {peramban}, {os}
        </p>
      </div>
    </div>
  );
}

/* =============================================================================
   Kontrol bersama: pencarian, pilihan, paginasi, keadaan kosong
   ============================================================================= */

const kelasInput =
  'h-9 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 placeholder:text-slate-400 focus:border-[#009bb8] focus:outline-none focus:ring-2 focus:ring-[#009bb8]/15';
const kelasFokus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8]/40';

function KotakCari({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block w-full sm:w-72">
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={100}
        className={`${kelasInput} w-full pl-8 pr-3`}
      />
    </label>
  );
}

function Pilihan<T extends string>({
  label,
  value,
  onChange,
  opsi,
}: {
  label: string;
  value: T;
  onChange: (v: T) => void;
  opsi: { value: T; label: string }[];
}) {
  const id = useId();
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className={`${kelasInput} w-full cursor-pointer appearance-none pl-3 pr-8 font-semibold`}
      >
        {opsi.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" aria-hidden />
    </div>
  );
}

function TombolMuatUlang({ onClick, berputar }: { onClick: () => void; berputar: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Muat ulang"
      title="Muat ulang"
      className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-[#0f3d56] ${kelasFokus}`}
    >
      <RefreshCw className={`h-3.5 w-3.5 ${berputar ? 'animate-spin' : ''}`} />
    </button>
  );
}

function Toolbar({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center md:px-5">{children}</div>;
}

function Paginasi({
  meta,
  satuan,
  onPage,
  onLimit,
}: {
  meta: MetaHalaman;
  satuan: string;
  onPage: (p: number) => void;
  onLimit: (n: number) => void;
}) {
  const awal = meta.totalData === 0 ? 0 : (meta.currentPage - 1) * meta.perPage + 1;
  const akhir = Math.min(meta.currentPage * meta.perPage, meta.totalData);
  const halaman = Array.from({ length: meta.lastPage }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === meta.lastPage || Math.abs(p - meta.currentPage) <= 1,
  );
  const kelasTombol = `flex h-8 min-w-8 cursor-pointer items-center justify-center rounded-lg border px-2 text-xs font-semibold tabular-nums disabled:pointer-events-none disabled:opacity-40 ${kelasFokus}`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500 md:px-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="tabular-nums">
          <strong className="font-semibold text-slate-700">
            {awal}–{akhir}
          </strong>{' '}
          dari <strong className="font-semibold text-slate-700">{meta.totalData}</strong> {satuan}
        </span>
        <Pilihan
          label="Baris per halaman"
          value={String(meta.perPage)}
          onChange={(v) => onLimit(Number(v))}
          opsi={['10', '20', '50'].map((v) => ({ value: v, label: `${v} per halaman` }))}
        />
      </div>
      <nav className="flex items-center gap-1" aria-label="Paginasi">
        <button
          type="button"
          onClick={() => onPage(meta.currentPage - 1)}
          disabled={meta.currentPage <= 1}
          aria-label="Halaman sebelumnya"
          className={`${kelasTombol} border-slate-200 bg-white text-slate-500 hover:bg-slate-50`}
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        {halaman.map((p, i) => (
          <React.Fragment key={p}>
            {i > 0 && p - halaman[i - 1] > 1 && <span className="px-1 text-slate-400">…</span>}
            <button
              type="button"
              onClick={() => onPage(p)}
              aria-current={p === meta.currentPage ? 'page' : undefined}
              className={`${kelasTombol} ${
                p === meta.currentPage ? 'border-[#009bb8] bg-[#009bb8] text-white' : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {p}
            </button>
          </React.Fragment>
        ))}
        <button
          type="button"
          onClick={() => onPage(meta.currentPage + 1)}
          disabled={meta.currentPage >= meta.lastPage}
          aria-label="Halaman berikutnya"
          className={`${kelasTombol} border-slate-200 bg-white text-slate-500 hover:bg-slate-50`}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </nav>
    </div>
  );
}

function Kosong({ judul, isi }: { judul: string; isi: string }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="text-[13px] font-semibold text-slate-700">{judul}</p>
      <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-slate-500">{isi}</p>
    </div>
  );
}

function Memuat() {
  return (
    <div className="flex items-center justify-center gap-2 px-6 py-14 text-xs text-slate-500" role="status">
      <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" /> Memuat data…
    </div>
  );
}

const kelasTh = 'px-3 py-3 text-[11px] font-semibold text-slate-500 first:pl-4 last:pr-4 md:first:pl-5 md:last:pr-5';
const kelasTd = 'px-3 py-3 align-middle first:pl-4 last:pr-4 md:first:pl-5 md:last:pr-5';
const kelasIp = `${kelasTd} font-mono text-[11px] tabular-nums text-slate-600`;

function Tabel({ kolom, minW, children, redup }: { kolom: string[]; minW: string; children: React.ReactNode; redup: boolean }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full border-collapse text-left text-xs ${minW}`}>
        <thead className="border-b border-slate-100 bg-slate-50/70">
          <tr>
            {kolom.map((k, i) => (
              <th key={k || `aksi-${i}`} scope="col" className={`${kelasTh} ${k === '' ? 'text-right' : ''}`}>
                {k || <span className="sr-only">Aksi</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={`divide-y divide-slate-100${kelasMemuatUlang(redup)}`}>{children}</tbody>
      </table>
    </div>
  );
}

/** Daftar berhalaman + kosong/memuat: dipakai keempat tab. */
function IsiDaftar<T>({
  list,
  kosong,
  satuan,
  onPage,
  onLimit,
  children,
}: {
  list: { items: T[]; meta: MetaHalaman; loading: boolean };
  kosong: { judul: string; isi: string };
  satuan: string;
  onPage: (p: number) => void;
  onLimit: (n: number) => void;
  children: React.ReactNode;
}) {
  if (list.loading) return <Memuat />;
  if (list.items.length === 0) return <Kosong {...kosong} />;
  return (
    <>
      {children}
      <Paginasi meta={list.meta} satuan={satuan} onPage={onPage} onLimit={onLimit} />
    </>
  );
}

/** State pencarian + halaman yang sama di setiap tab. */
function useDaftar() {
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const cari = useDebouncedValue(q.trim());
  return {
    q,
    cari,
    page,
    limit,
    setPage,
    ubahQ: (v: string) => {
      setQ(v);
      setPage(1);
    },
    ubahLimit: (n: number) => {
      setLimit(n);
      setPage(1);
    },
    reset: () => {
      setQ('');
      setPage(1);
    },
  };
}

/* =============================================================================
   Dialog konfirmasi & panel detail
   ============================================================================= */

interface Konfirmasi {
  judul: string;
  isi: React.ReactNode;
  label: string;
  bahaya: boolean;
  jalankan: () => Promise<string>;
}

function DialogKonfirmasi({ k, onTutup, onSelesai }: { k: Konfirmasi; onTutup: () => void; onSelesai: (pesan: string | null, error?: string) => void }) {
  const [proses, setProses] = useState(false);
  const batalRef = useRef<HTMLButtonElement>(null);
  const idJudul = useId();

  useEffect(() => {
    batalRef.current?.focus();
  }, []);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !proses && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup, proses]);

  const jalankan = async () => {
    setProses(true);
    try {
      onSelesai(await k.jalankan());
    } catch (e) {
      setProses(false);
      onSelesai(null, pesanError(e, 'Tindakan gagal. Coba lagi.'));
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#0f3d56]/30 p-4 sm:items-center" onMouseDown={() => !proses && onTutup()}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 id={idJudul} className="text-[15px] font-bold text-[#0f3d56]">
          {k.judul}
        </h2>
        <div className="mt-2 space-y-2 text-xs leading-relaxed text-slate-600">{k.isi}</div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            ref={batalRef}
            type="button"
            onClick={onTutup}
            disabled={proses}
            className={`cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 ${kelasFokus}`}
          >
            Batal
          </button>
          <button
            type="button"
            onClick={jalankan}
            disabled={proses}
            className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold text-white disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
              k.bahaya ? 'bg-rose-600 hover:bg-rose-700 focus-visible:ring-rose-400' : 'bg-[#009bb8] hover:bg-[#00859e] focus-visible:ring-[#009bb8]'
            }`}
          >
            {proses && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {k.label}
          </button>
        </div>
      </div>
    </div>
  );
}

function PanelDetail({
  d,
  onTutup,
  onBlokir,
}: {
  d: PerangkatPegawai;
  onTutup: () => void;
  onBlokir: (d: PerangkatPegawai, blokir: boolean) => void;
}) {
  const idJudul = useId();
  const tutupRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    tutupRef.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup]);

  const baris: [string, React.ReactNode][] = [
    ['Pemilik', d.pengguna ? `${d.pengguna.nama} (${d.pengguna.username})` : 'Akun dihapus'],
    ['Peran', d.pengguna?.roleLabel ?? '—'],
    ['Jenis', LABEL_JENIS[d.jenis]],
    ['Sistem operasi', d.os],
    ['Peramban', d.peramban],
    ['Alamat IP terakhir', <span key="ip" className="font-mono tabular-nums">{d.ip ?? '—'}</span>],
    ['Terakhir aktif', fmtWaktu(d.terakhirAktif)],
    ['Pertama tercatat', fmtWaktu(d.terdaftar)],
    ['Sesi login aktif', d.jumlahSesi > 0 ? `${d.jumlahSesi} sesi` : 'Tidak ada'],
    ['Sidik perangkat', <span key="sidik" className="font-mono tracking-wide">{d.sidik}</span>],
  ];

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-[#0f3d56]/25" onMouseDown={onTutup}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <UbinPerangkat jenis={d.jenis} diblokir={d.status === 'diblokir'} />
          <div className="min-w-0 flex-1">
            <h2 id={idJudul} className="truncate text-[15px] font-bold text-[#0f3d56]">
              {d.nama}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Pil gaya={GAYA_STATUS[d.status]} />
              {d.perangkatSaya && <span className="text-[11px] font-semibold text-[#00708a]">Perangkat yang Anda pakai</span>}
            </div>
          </div>
          <button
            ref={tutupRef}
            type="button"
            onClick={onTutup}
            aria-label="Tutup detail"
            className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 ${kelasFokus}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="flex-1 divide-y divide-slate-100 overflow-y-auto px-5 text-xs">
          {baris.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[9.5rem_1fr] gap-3 py-2.5">
              <dt className="text-slate-500">{k}</dt>
              <dd className="min-w-0 break-words font-medium text-slate-800">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="border-t border-slate-100 px-5 py-4">
          {d.status === 'diblokir' ? (
            <button
              type="button"
              onClick={() => onBlokir(d, false)}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#009bb8] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#00859e] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8] focus-visible:ring-offset-1 sm:text-[13px]"
            >
              <LockOpen className="h-4 w-4" /> Buka blokir
            </button>
          ) : d.perangkatSaya ? (
            <p className="text-[11px] leading-relaxed text-slate-500">Perangkat yang sedang Anda pakai tidak bisa diblokir dari sini.</p>
          ) : (
            <button
              type="button"
              onClick={() => onBlokir(d, true)}
              className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-5 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 sm:text-[13px]"
            >
              <Ban className="h-4 w-4" /> Blokir perangkat
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

/* =============================================================================
   Tab: Perangkat
   ============================================================================= */

interface TabProps {
  onError: (pesan: string) => void;
  versi: number;
}

function TabPerangkat({ awalStatus, onError, minta, versi }: TabProps & { awalStatus: StatusPerangkat | ''; minta: (k: Konfirmasi) => void }) {
  const d = useDaftar();
  const [status, setStatus] = useState<StatusPerangkat | ''>(awalStatus);
  const [detail, setDetail] = useState<PerangkatPegawai | null>(null);
  const tutupDetail = useCallback(() => setDetail(null), []);

  const list = useServerList(
    () => fetchPerangkat({ q: d.cari, status, page: d.page, limit: d.limit }),
    JSON.stringify([d.cari, status, d.page, d.limit, versi]),
    onError,
  );

  const blokir = (p: PerangkatPegawai, jadiBlokir: boolean) => {
    const pemilik = p.pengguna?.nama ?? 'Pegawai';
    setDetail(null);
    minta(
      jadiBlokir
        ? {
            judul: 'Blokir perangkat ini?',
            bahaya: true,
            label: 'Blokir perangkat',
            isi: (
              <>
                <p>
                  <strong className="font-semibold text-slate-800">{pemilik}</strong> langsung keluar dari {p.nama} dan tidak bisa login ke akunnya dari
                  perangkat ini sampai blokir dibuka.
                </p>
                <p className="text-slate-500">
                  Blokir mengikat perangkat, bukan orang. Untuk menghentikan akses pegawai sepenuhnya, nonaktifkan akunnya di Pengguna &amp; Hak Akses.
                </p>
              </>
            ),
            jalankan: () => ubahStatusPerangkat(p.id, true),
          }
        : {
            judul: 'Buka blokir perangkat ini?',
            bahaya: false,
            label: 'Buka blokir',
            isi: (
              <p>
                <strong className="font-semibold text-slate-800">{pemilik}</strong> bisa login lagi dari {p.nama}.
              </p>
            ),
            jalankan: () => ubahStatusPerangkat(p.id, false),
          },
    );
  };

  const adaFilter = Boolean(d.cari || status);

  return (
    <>
      <Toolbar>
        <KotakCari value={d.q} onChange={d.ubahQ} placeholder="Cari pegawai, perangkat, atau IP" />
        <Pilihan
          label="Status perangkat"
          value={status}
          onChange={(v) => {
            setStatus(v);
            d.setPage(1);
          }}
          opsi={[
            { value: '', label: 'Semua status' },
            { value: 'aktif', label: 'Sedang login' },
            { value: 'tidak_aktif', label: 'Tidak ada sesi' },
            { value: 'diblokir', label: 'Diblokir' },
          ]}
        />
        <div className="sm:ml-auto">
          <TombolMuatUlang onClick={list.reload} berputar={list.refreshing} />
        </div>
      </Toolbar>

      <IsiDaftar
        list={list}
        satuan="perangkat"
        onPage={d.setPage}
        onLimit={d.ubahLimit}
        kosong={
          adaFilter
            ? { judul: 'Tidak ada perangkat yang cocok', isi: 'Ubah kata kunci atau pilih status lain.' }
            : { judul: 'Belum ada perangkat tercatat', isi: 'Perangkat muncul di sini otomatis setelah pegawai login ke Taramedic.' }
        }
      >
        <Tabel kolom={['Perangkat', 'Pemilik', 'Alamat IP', 'Terakhir aktif', 'Status', '']} minW="min-w-[860px]" redup={list.refreshing}>
          {list.items.map((p) => (
            <tr key={p.id} className="hover:bg-slate-50/60">
              <td className={kelasTd}>
                <div className="flex items-center gap-2">
                  <SelPerangkat nama={p.nama} jenis={p.jenis} peramban={p.peramban} os={p.os} diblokir={p.status === 'diblokir'} />
                  {p.perangkatSaya && (
                    <span className="shrink-0 rounded-md bg-[#edf7fc] px-1.5 py-0.5 text-[10px] font-semibold text-[#00708a]">Anda</span>
                  )}
                </div>
              </td>
              <td className={kelasTd}>
                <SelPengguna p={p.pengguna} />
              </td>
              <td className={kelasIp}>{p.ip ?? '—'}</td>
              <td className={`${kelasTd} whitespace-nowrap text-slate-600`} title={fmtWaktu(p.terakhirAktif)}>
                {fmtRelatif(p.terakhirAktif)}
              </td>
              <td className={kelasTd}>
                <Pil gaya={GAYA_STATUS[p.status]} />
              </td>
              <td className={`${kelasTd} text-right`}>
                <button
                  type="button"
                  onClick={() => setDetail(p)}
                  className={`cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0f3d56] hover:border-[#009bb8] hover:text-[#00859e] ${kelasFokus}`}
                >
                  Detail
                </button>
              </td>
            </tr>
          ))}
        </Tabel>
      </IsiDaftar>

      {detail && <PanelDetail d={detail} onTutup={tutupDetail} onBlokir={blokir} />}
    </>
  );
}

/* =============================================================================
   Tab: Sesi aktif
   ============================================================================= */

function TabSesi({ onError, minta, versi }: TabProps & { minta: (k: Konfirmasi) => void }) {
  const d = useDaftar();
  const list = useServerList(
    () => fetchSesi({ q: d.cari, page: d.page, limit: d.limit }),
    JSON.stringify([d.cari, d.page, d.limit, versi]),
    onError,
  );

  const akhiri = (s: SesiAktif) =>
    minta({
      judul: 'Akhiri sesi ini?',
      bahaya: true,
      label: 'Akhiri sesi',
      isi: (
        <p>
          <strong className="font-semibold text-slate-800">{s.pengguna?.nama ?? 'Pegawai'}</strong> keluar dari {s.perangkat.nama} dan harus login ulang.
          Perangkatnya tidak diblokir.
        </p>
      ),
      jalankan: () => akhiriSesi(s.id),
    });

  return (
    <>
      <Toolbar>
        <KotakCari value={d.q} onChange={d.ubahQ} placeholder="Cari nama atau username pegawai" />
        <div className="sm:ml-auto">
          <TombolMuatUlang onClick={list.reload} berputar={list.refreshing} />
        </div>
      </Toolbar>

      <IsiDaftar
        list={list}
        satuan="sesi"
        onPage={d.setPage}
        onLimit={d.ubahLimit}
        kosong={
          d.cari
            ? { judul: 'Tidak ada sesi yang cocok', isi: 'Coba nama atau username lain.' }
            : { judul: 'Tidak ada sesi aktif', isi: 'Belum ada pegawai yang sedang login saat ini.' }
        }
      >
        <Tabel kolom={['Pegawai', 'Perangkat', 'Alamat IP', 'Login terakhir', 'Berlaku sampai', '']} minW="min-w-[880px]" redup={list.refreshing}>
          {list.items.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50/60">
              <td className={kelasTd}>
                <SelPengguna p={s.pengguna} />
              </td>
              <td className={kelasTd}>
                <SelPerangkat {...s.perangkat} />
              </td>
              <td className={kelasIp}>{s.ip ?? '—'}</td>
              <td className={`${kelasTd} whitespace-nowrap text-slate-600`} title={fmtWaktu(s.diperbarui)}>
                {fmtRelatif(s.diperbarui)}
                {s.jumlahLogin > 1 && <span className="block text-[11px] text-slate-400">{s.jumlahLogin} login di perangkat ini</span>}
              </td>
              <td className={`${kelasTd} whitespace-nowrap text-slate-600`}>{fmtWaktu(s.kedaluwarsa)}</td>
              <td className={`${kelasTd} text-right`}>
                {s.sesiSaya ? (
                  <span className="text-[11px] font-semibold text-[#00708a]">Sesi Anda</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => akhiri(s)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-rose-700 hover:border-rose-200 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
                  >
                    <LogOut className="h-3.5 w-3.5" /> Akhiri sesi
                  </button>
                )}
              </td>
            </tr>
          ))}
        </Tabel>
      </IsiDaftar>
    </>
  );
}

/* =============================================================================
   Tab: Riwayat login
   ============================================================================= */

function TabRiwayat({ awal, onError, versi }: TabProps & { awal: { hasil: HasilLogin | ''; dari: string } }) {
  const d = useDaftar();
  const [hasil, setHasil] = useState<HasilLogin | ''>(awal.hasil);
  const [dari, setDari] = useState(awal.dari);
  const [sampai, setSampai] = useState('');
  const rentangSalah = Boolean(dari && sampai && sampai < dari);
  const sampaiDikirim = rentangSalah ? '' : sampai;

  const list = useServerList(
    () => fetchRiwayatLogin({ q: d.cari, hasil, dari, sampai: sampaiDikirim, page: d.page, limit: d.limit }),
    JSON.stringify([d.cari, hasil, dari, sampaiDikirim, d.page, d.limit, versi]),
    onError,
  );

  const adaFilter = Boolean(d.cari || hasil || dari || sampai);

  return (
    <>
      <Toolbar>
        <KotakCari value={d.q} onChange={d.ubahQ} placeholder="Cari pegawai atau IP" />
        <Pilihan
          label="Hasil login"
          value={hasil}
          onChange={(v) => {
            setHasil(v);
            d.setPage(1);
          }}
          opsi={[
            { value: '', label: 'Semua hasil' },
            { value: 'berhasil', label: 'Berhasil' },
            { value: 'gagal', label: 'Gagal' },
            { value: 'diblokir', label: 'Ditolak, perangkat diblokir' },
          ]}
        />
        <div className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor="riwayat-dari">
            Dari tanggal
          </label>
          <input
            id="riwayat-dari"
            type="date"
            value={dari}
            max={hariIni()}
            onChange={(e) => {
              setDari(e.target.value);
              d.setPage(1);
            }}
            className={`${kelasInput} min-w-0 flex-1 px-2.5 sm:flex-none`}
          />
          <span className="text-xs text-slate-400">s.d.</span>
          <label className="sr-only" htmlFor="riwayat-sampai">
            Sampai tanggal
          </label>
          <input
            id="riwayat-sampai"
            type="date"
            value={sampai}
            min={dari || undefined}
            max={hariIni()}
            onChange={(e) => {
              setSampai(e.target.value);
              d.setPage(1);
            }}
            aria-invalid={rentangSalah}
            className={`${kelasInput} min-w-0 flex-1 px-2.5 sm:flex-none ${rentangSalah ? 'border-rose-300' : ''}`}
          />
        </div>
        {adaFilter && (
          <button
            type="button"
            onClick={() => {
              d.reset();
              setHasil('');
              setDari('');
              setSampai('');
            }}
            className={`cursor-pointer self-start rounded text-[11px] font-semibold text-[#00859e] hover:underline sm:self-auto ${kelasFokus}`}
          >
            Hapus filter
          </button>
        )}
        <div className="sm:ml-auto">
          <TombolMuatUlang onClick={list.reload} berputar={list.refreshing} />
        </div>
        {rentangSalah && <p className="w-full text-[11px] text-rose-600">Tanggal akhir harus sama dengan atau setelah tanggal awal.</p>}
      </Toolbar>

      <IsiDaftar
        list={list}
        satuan="catatan"
        onPage={d.setPage}
        onLimit={d.ubahLimit}
        kosong={
          adaFilter
            ? { judul: 'Tidak ada catatan login yang cocok', isi: 'Perlebar rentang tanggal atau hapus filter.' }
            : { judul: 'Belum ada catatan login', isi: 'Setiap login yang berhasil, gagal, atau ditolak akan tercatat di sini.' }
        }
      >
        <Tabel kolom={['Waktu', 'Pegawai', 'Hasil', 'Perangkat', 'Alamat IP', 'Keterangan']} minW="min-w-[940px]" redup={list.refreshing}>
          {list.items.map((r: RiwayatLogin) => (
            <tr key={r.id} className="hover:bg-slate-50/60">
              <td className={`${kelasTd} whitespace-nowrap text-slate-600`}>{fmtWaktu(r.waktu)}</td>
              <td className={kelasTd}>
                <SelPengguna p={r.pengguna} />
              </td>
              <td className={kelasTd}>
                <Pil gaya={GAYA_HASIL[r.hasil]} />
              </td>
              <td className={kelasTd}>
                <p className="font-medium text-slate-700">{r.perangkat.nama}</p>
                {r.perangkat.sidik && <p className="font-mono text-[10px] tracking-wide text-slate-400">{r.perangkat.sidik}</p>}
              </td>
              <td className={kelasIp}>{r.ip ?? '—'}</td>
              <td className={`${kelasTd} text-slate-600`}>{r.keterangan}</td>
            </tr>
          ))}
        </Tabel>
      </IsiDaftar>

      <p className="border-t border-slate-100 px-4 py-2.5 text-[11px] text-slate-400 md:px-5">
        Percobaan login dengan username yang tidak terdaftar tidak dicatat.
      </p>
    </>
  );
}

/* =============================================================================
   Tab: Jejak tindakan (audit)
   ============================================================================= */

function TabAudit({ onError, versi }: TabProps) {
  const d = useDaftar();
  const list = useServerList(
    () => fetchAuditPerangkat({ q: d.cari, page: d.page, limit: d.limit }),
    JSON.stringify([d.cari, d.page, d.limit, versi]),
    onError,
  );

  return (
    <>
      <Toolbar>
        <KotakCari value={d.q} onChange={d.ubahQ} placeholder="Cari admin atau keterangan" />
        <div className="sm:ml-auto">
          <TombolMuatUlang onClick={list.reload} berputar={list.refreshing} />
        </div>
      </Toolbar>

      <IsiDaftar
        list={list}
        satuan="tindakan"
        onPage={d.setPage}
        onLimit={d.ubahLimit}
        kosong={
          d.cari
            ? { judul: 'Tidak ada tindakan yang cocok', isi: 'Coba kata kunci lain.' }
            : { judul: 'Belum ada tindakan', isi: 'Sesi yang diakhiri serta perangkat yang diblokir atau dibuka blokirnya tercatat di sini.' }
        }
      >
        <Tabel kolom={['Waktu', 'Tindakan', 'Oleh', 'Pegawai terkait', 'Perangkat']} minW="min-w-[820px]" redup={list.refreshing}>
          {list.items.map((a: AuditPerangkat) => (
            <tr key={a.id} className="hover:bg-slate-50/60">
              <td className={`${kelasTd} whitespace-nowrap text-slate-600`}>{fmtWaktu(a.waktu)}</td>
              <td className={kelasTd}>
                <p className="font-semibold text-slate-800">{a.aksiLabel}</p>
                {a.ip && <p className="font-mono text-[10px] text-slate-400">dari {a.ip}</p>}
              </td>
              <td className={kelasTd}>
                <SelPengguna p={a.pelaku} />
              </td>
              <td className={kelasTd}>{a.target ? <SelPengguna p={a.target} /> : <span className="text-slate-400">—</span>}</td>
              <td className={`${kelasTd} text-slate-600`}>{a.perangkat ?? '—'}</td>
            </tr>
          ))}
        </Tabel>
      </IsiDaftar>
    </>
  );
}

/* =============================================================================
   Ringkasan: angka yang sekaligus jadi pintasan ke tab + filter
   ============================================================================= */

type Pintasan = { tab: TabKey; status?: StatusPerangkat | ''; hasil?: HasilLogin | ''; dari?: string };
type Nada = 'biasa' | 'bahaya' | 'waspada';

const WARNA_NILAI: Record<Nada, string> = { biasa: 'text-[#0f3d56]', bahaya: 'text-rose-600', waspada: 'text-amber-600' };

function Ringkasan({ r, onBuka }: { r: RingkasanPerangkat | null; onBuka: (p: Pintasan) => void }) {
  const item: { label: string; nilai: number | undefined; catatan: string; nada: Nada; buka: Pintasan }[] = [
    {
      label: 'Sesi aktif',
      nilai: r?.sesiAktif,
      catatan: r ? `${r.pegawaiDaring} pegawai sedang login` : 'Memuat…',
      nada: 'biasa',
      buka: { tab: 'sesi' },
    },
    {
      label: 'Perangkat tercatat',
      nilai: r?.perangkatTerdaftar,
      catatan: 'Semua perangkat yang pernah login',
      nada: 'biasa',
      buka: { tab: 'perangkat' },
    },
    {
      label: 'Perangkat diblokir',
      nilai: r?.perangkatDiblokir,
      catatan: r && r.perangkatDiblokir > 0 ? 'Tidak bisa dipakai login' : 'Tidak ada yang diblokir',
      nada: r && r.perangkatDiblokir > 0 ? 'bahaya' : 'biasa',
      buka: { tab: 'perangkat', status: 'diblokir' },
    },
    {
      label: 'Login gagal hari ini',
      nilai: r?.loginGagalHariIni,
      catatan: r ? `${r.loginBerhasilHariIni} login berhasil hari ini` : 'Memuat…',
      nada: r && r.loginGagalHariIni > 0 ? 'waspada' : 'biasa',
      buka: { tab: 'riwayat', hasil: 'gagal', dari: hariIni() },
    },
  ];

  return (
    <section aria-label="Ringkasan perangkat dan login" className="grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-4">
      {item.map((it, i) => (
        <button
          key={it.label}
          type="button"
          onClick={() => onBuka(it.buka)}
          className={`group cursor-pointer px-4 py-4 text-left transition-colors hover:bg-[#f5fbfd] focus-visible:relative focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#009bb8]/50 md:px-5 ${
            i % 2 === 1 ? 'border-l border-slate-100' : ''
          } ${i >= 2 ? 'border-t border-slate-100 lg:border-t-0' : ''} ${i === 2 ? 'lg:border-l' : ''}`}
        >
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            {it.nada !== 'biasa' && <ShieldAlert className={`h-3.5 w-3.5 ${it.nada === 'bahaya' ? 'text-rose-500' : 'text-amber-500'}`} aria-hidden />}
            {it.label}
          </span>
          <span className={`mt-1 block text-[28px] font-bold leading-none tabular-nums ${WARNA_NILAI[it.nada]}`}>{it.nilai ?? '–'}</span>
          <span className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="truncate">{it.catatan}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-colors group-hover:text-[#009bb8]" aria-hidden />
          </span>
        </button>
      ))}
    </section>
  );
}

/* =============================================================================
   Halaman
   ============================================================================= */

type Preset = { n: number; status: StatusPerangkat | ''; hasil: HasilLogin | ''; dari: string };

export default function ManajemenPerangkat() {
  const [tab, setTab] = useState<TabKey>('perangkat');
  // `n` naik setiap pindah tab / klik ringkasan: tab dipasang ulang dengan filter awal yang baru.
  const [preset, setPreset] = useState<Preset>({ n: 0, status: '', hasil: '', dari: '' });
  const [ringkasan, setRingkasan] = useState<RingkasanPerangkat | null>(null);
  const [terlarang, setTerlarang] = useState(false);
  const [versi, setVersi] = useState(0);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const tampilkanError = useCallback((text: string) => setNotice({ type: 'error', text }), []);
  const tutupKonfirmasi = useCallback(() => setKonfirmasi(null), []);

  useEffect(() => {
    let batal = false;
    fetchRingkasanPerangkat()
      .then((r) => {
        if (!batal) setRingkasan(r);
      })
      .catch((e: unknown) => {
        if (batal) return;
        const status = (e as { response?: { status?: number } })?.response?.status;
        if (status === 403) setTerlarang(true);
        else tampilkanError(pesanError(e, 'Gagal memuat ringkasan.'));
      });
    return () => {
      batal = true;
    };
  }, [versi, tampilkanError]);

  const buka = (p: Pintasan) => {
    setPreset((s) => ({ n: s.n + 1, status: p.status ?? '', hasil: p.hasil ?? '', dari: p.dari ?? '' }));
    setTab(p.tab);
  };

  const selesai = (pesan: string | null, error?: string) => {
    setKonfirmasi(null);
    if (error) {
      tampilkanError(error);
      return;
    }
    setNotice({ type: 'success', text: pesan ?? 'Tersimpan.' });
    setVersi((v) => v + 1);
  };

  if (terlarang) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
        <p className="text-[13px] font-semibold text-slate-700">Halaman ini khusus Superadmin dan Admin Sistem</p>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">Hubungi administrator bila Anda perlu memeriksa perangkat atau sesi login pegawai.</p>
      </div>
    );
  }

  const props = { onError: tampilkanError, versi };

  return (
    <div className="flex flex-col gap-4">
      <Ringkasan r={ringkasan} onBuka={buka} />

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div role="tablist" aria-label="Manajemen perangkat" className="flex gap-1 overflow-x-auto border-b border-slate-200 px-2 md:px-3">
          {TABS.map((t) => {
            const aktif = tab === t.key;
            return (
              <button
                key={t.key}
                id={`tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={aktif}
                aria-controls="panel-perangkat"
                onClick={() => !aktif && buka({ tab: t.key })}
                className={`relative cursor-pointer whitespace-nowrap px-3 py-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#009bb8]/40 sm:text-[13px] ${
                  aktif ? 'text-[#0f3d56]' : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {t.label}
                <span className={`absolute inset-x-2 -bottom-px h-0.5 rounded-full ${aktif ? 'bg-[#009bb8]' : 'bg-transparent'}`} aria-hidden />
              </button>
            );
          })}
        </div>

        <div role="tabpanel" id="panel-perangkat" aria-labelledby={`tab-${tab}`}>
          {tab === 'perangkat' && <TabPerangkat key={`p${preset.n}`} awalStatus={preset.status} minta={setKonfirmasi} {...props} />}
          {tab === 'sesi' && <TabSesi key={`s${preset.n}`} minta={setKonfirmasi} {...props} />}
          {tab === 'riwayat' && <TabRiwayat key={`r${preset.n}`} awal={{ hasil: preset.hasil, dari: preset.dari }} {...props} />}
          {tab === 'audit' && <TabAudit key={`a${preset.n}`} {...props} />}
        </div>
      </section>

      {konfirmasi && <DialogKonfirmasi k={konfirmasi} onTutup={tutupKonfirmasi} onSelesai={selesai} />}
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
