'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Camera,
  CameraOff,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  KeyRound,
  Link2,
  Loader2,
  MonitorPlay,
  Plus,
  Power,
  QrCode,
  RefreshCw,
  ScanLine,
  Search,
  TicketCheck,
  X,
} from 'lucide-react';
import type { MetaHalaman } from '@/types/domain/farmasi';
import type {
  FormPerangkatPublik,
  JenisPerangkatPublik,
  OpsiPerangkatPublik,
  PerangkatPublik,
  PermintaanPairing,
  RingkasanPerangkatPublik,
  StatusPerangkatPublik,
} from '@/types/domain/perangkatPublik';
import { Notice, type NoticeState } from '@/features/data-master/farmasi/components/Notice';
import { kelasMemuatUlang, useDebouncedValue, useServerList } from '@/features/data-master/farmasi/components/useServerList';
import { ambilKodePairing, URL_PAIRING } from '@/lib/perangkat-publik/perangkatApi';
import {
  cabutPerangkatPublik,
  daftarPerangkatPublik,
  errorField,
  fetchOpsiPerangkatPublik,
  fetchPerangkatPublik,
  hubungkanPerangkatPublik,
  kodeBaruPerangkatPublik,
  periksaPermintaanPairing,
  pesanError,
  ubahPerangkatPublik,
  ubahStatusPerangkatPublik,
} from '../services/perangkatPublikApi';

/* =============================================================================
   Konstanta & format
   ============================================================================= */

const kelasFokus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8]/40';
const kelasInput =
  'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-[13px] text-slate-700 placeholder:text-slate-400 focus:border-[#009bb8] focus:outline-none focus:ring-2 focus:ring-[#009bb8]/15 disabled:bg-slate-50 disabled:text-slate-400';
const kelasTombolSekunder = `inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-[#0f3d56] hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 sm:text-[13px] ${kelasFokus}`;
const kelasTombolUtama =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#009bb8] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#00859e] disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8] focus-visible:ring-offset-1 sm:text-[13px]';

const IKON_JENIS: Record<JenisPerangkatPublik, React.ElementType> = { kiosk: TicketCheck, display: MonitorPlay };

const GAYA_STATUS: Record<StatusPerangkatPublik, { kelas: string; titik: string }> = {
  aktif: { kelas: 'bg-emerald-50 text-emerald-700', titik: 'bg-emerald-500' },
  menunggu: { kelas: 'bg-[#e6f6f9] text-[#00708a]', titik: 'bg-[#009bb8]' },
  nonaktif: { kelas: 'bg-slate-100 text-slate-600', titik: 'bg-slate-400' },
  dicabut: { kelas: 'bg-rose-50 text-rose-700', titik: 'bg-rose-500' },
};

const URUTAN_STATUS: (StatusPerangkatPublik | '')[] = ['', 'aktif', 'menunggu', 'nonaktif', 'dicabut'];
const LABEL_FILTER: Record<StatusPerangkatPublik | '', string> = {
  '': 'Semua',
  aktif: 'Aktif',
  menunggu: 'Menunggu pairing',
  nonaktif: 'Nonaktif',
  dicabut: 'Dicabut',
};

const fmtTanggal = (iso: string | null, jam = true) => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', ...(jam ? { hour: '2-digit', minute: '2-digit' } : {}) });
};

const fmtRelatif = (iso: string | null) => {
  if (!iso) return null;
  const menit = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (menit < 1) return 'baru saja';
  if (menit < 60) return `${menit} menit lalu`;
  const jam = Math.round(menit / 60);
  if (jam < 24) return `${jam} jam lalu`;
  return fmtTanggal(iso);
};

const fmtSisa = (sampai: string | null, sekarang: number) => {
  if (!sampai) return null;
  const s = Math.floor((new Date(sampai).getTime() - sekarang) / 1000);
  if (s <= 0) return 'kedaluwarsa';
  return s >= 3600 ? `${Math.floor(s / 3600)} jam ${Math.floor((s % 3600) / 60)} menit` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Detik berjalan untuk hitung mundur (hanya saat dipakai). */
function useSekarang(aktif: boolean) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    if (!aktif) return;
    const i = setInterval(() => setT(Date.now()), 1000);
    return () => clearInterval(i);
  }, [aktif]);
  return t;
}

/* =============================================================================
   Komponen kecil
   ============================================================================= */

function PilStatus({ d }: { d: Pick<PerangkatPublik, 'status' | 'statusLabel'> }) {
  const g = GAYA_STATUS[d.status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${g.kelas}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${g.titik}`} aria-hidden />
      {d.statusLabel}
    </span>
  );
}

function UbinJenis({ jenis, redup = false }: { jenis: JenisPerangkatPublik; redup?: boolean }) {
  const Ikon = IKON_JENIS[jenis];
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
        redup ? 'border-slate-200 bg-slate-50 text-slate-400' : 'border-[#cdeaf1] bg-[#edf7fc] text-[#0f3d56]'
      }`}
      aria-hidden
    >
      <Ikon className="h-4 w-4" />
    </span>
  );
}

function Pilihan<T extends string>({
  id,
  label,
  value,
  onChange,
  opsi,
  srOnly = false,
  disabled = false,
  galat,
}: {
  id?: string;
  label: string;
  value: T;
  onChange: (v: T) => void;
  opsi: { value: T; label: string }[];
  srOnly?: boolean;
  disabled?: boolean;
  galat?: string;
}) {
  const autoId = useId();
  const fid = id ?? autoId;
  return (
    <div>
      <label htmlFor={fid} className={srOnly ? 'sr-only' : 'mb-1.5 block text-xs font-semibold text-slate-700'}>
        {label}
      </label>
      <div className="relative">
        <select
          id={fid}
          value={value}
          disabled={disabled}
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

function Isian({
  label,
  value,
  onChange,
  placeholder,
  galat,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  galat?: string;
  autoFocus?: boolean;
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
        maxLength={100}
        autoFocus={autoFocus}
        aria-invalid={Boolean(galat)}
        className={`${kelasInput} ${galat ? 'border-rose-300' : ''}`}
      />
      {galat && <p className="mt-1 text-[11px] text-rose-600">{galat}</p>}
    </div>
  );
}

function TombolSalin({ teks, label = 'Salin' }: { teks: string; label?: string }) {
  const [tersalin, setTersalin] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(teks);
          setTersalin(true);
          setTimeout(() => setTersalin(false), 1800);
        } catch {
          // clipboard diblokir peramban: abaikan
        }
      }}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-1 text-[11px] font-semibold text-[#00859e] hover:bg-[#edf7fc] ${kelasFokus}`}
    >
      {tersalin ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {tersalin ? 'Tersalin' : label}
    </button>
  );
}

/** Bingkai modal/dialog dengan Escape & klik latar untuk menutup. */
function Modal({
  judul,
  ikon,
  deskripsi,
  onTutup,
  lebar = 'max-w-md',
  kunci = false,
  children,
}: {
  judul: string;
  ikon?: React.ReactNode;
  deskripsi?: string;
  onTutup: () => void;
  lebar?: string;
  kunci?: boolean;
  children: React.ReactNode;
}) {
  const idJudul = useId();
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !kunci && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup, kunci]);

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center overflow-y-auto bg-[#0f3d56]/30 p-4 sm:items-center" onMouseDown={() => !kunci && onTutup()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        onMouseDown={(e) => e.stopPropagation()}
        className={`w-full ${lebar} rounded-xl border border-slate-200 bg-white shadow-xl`}
      >
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          {ikon && <span className="mt-0.5 text-[#009bb8]">{ikon}</span>}
          <div className="min-w-0 flex-1">
            <h2 id={idJudul} className="text-[15px] font-bold text-[#0f3d56]">
              {judul}
            </h2>
            {deskripsi && <p className="mt-0.5 text-xs text-slate-500">{deskripsi}</p>}
          </div>
          <button
            type="button"
            onClick={onTutup}
            disabled={kunci}
            aria-label="Tutup"
            className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:opacity-40 ${kelasFokus}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* =============================================================================
   Dialog konfirmasi
   ============================================================================= */

interface Konfirmasi {
  judul: string;
  isi: React.ReactNode;
  label: string;
  bahaya: boolean;
  jalankan: () => Promise<void>;
}

function DialogKonfirmasi({ k, onTutup, onGalat }: { k: Konfirmasi; onTutup: () => void; onGalat: (p: string) => void }) {
  const [proses, setProses] = useState(false);
  const batalRef = useRef<HTMLButtonElement>(null);
  useEffect(() => batalRef.current?.focus(), []);

  return (
    <Modal judul={k.judul} onTutup={onTutup} kunci={proses}>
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
    </Modal>
  );
}

/* =============================================================================
   Modal kode pairing (sekali tampil)
   ============================================================================= */

function ModalKode({ kode, perangkat, onTutup }: { kode: string; perangkat: PerangkatPublik; onTutup: () => void }) {
  const sekarang = useSekarang(true);
  const alamat = typeof window !== 'undefined' ? `${window.location.origin}${URL_PAIRING}` : URL_PAIRING;
  const sisa = fmtSisa(perangkat.kodeBerlakuSampai, sekarang);

  return (
    <Modal judul="Kode pairing siap" ikon={<KeyRound className="h-5 w-5" />} deskripsi={`${perangkat.nama}, ${perangkat.jenisLabel}`} onTutup={onTutup}>
      <div className="space-y-4 px-5 py-5">
        <div className="rounded-xl border border-dashed border-[#009bb8] bg-[#edf7fc] px-4 py-5 text-center">
          <p className="select-all font-mono text-[32px] font-bold leading-none tracking-[0.18em] text-[#0f3d56]">{kode}</p>
          <div className="mt-3 flex items-center justify-center gap-3 text-[11px] text-slate-500">
            <span>Berlaku {sisa === 'kedaluwarsa' ? 'habis' : sisa}</span>
            <TombolSalin teks={kode} label="Salin kode" />
          </div>
        </div>

        <ol className="space-y-2.5 text-xs text-slate-600">
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f3d56] text-[10px] font-bold text-white">1</span>
            <div className="min-w-0">
              Di {perangkat.jenis === 'kiosk' ? 'mesin antrean' : 'layar antrean'}, buka
              <div className="mt-1 flex items-center gap-1 rounded-md bg-slate-50 px-2 py-1">
                <span className="truncate font-mono text-[11px] text-[#0f3d56]">{alamat}</span>
                <TombolSalin teks={alamat} />
              </div>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f3d56] text-[10px] font-bold text-white">2</span>
            Ketik kode di kolom &quot;Punya kode dari admin?&quot;, lalu tekan Hubungkan perangkat.
          </li>
          <li className="flex gap-3">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0f3d56] text-[10px] font-bold text-white">3</span>
            Perangkat membuka halaman {perangkat.jenisLabel.toLowerCase()} untuk unit {perangkat.unitLabel} dengan sendirinya.
          </li>
        </ol>

        <p className="rounded-lg bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800">
          Kode hanya tampil sekali. Bila terlewat, buka Kelola lalu Buat kode baru.
        </p>
      </div>
      <div className="flex justify-end border-t border-slate-100 px-5 py-3.5">
        <button type="button" onClick={onTutup} className={kelasTombolUtama}>
          Selesai
        </button>
      </div>
    </Modal>
  );
}

/* =============================================================================
   Modal pindai QR perangkat
   ============================================================================= */

type Detektor = { detect: (s: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
type KonstruktorDetektor = new (o: { formats: string[] }) => Detektor;

function ModalPindai({
  perangkat,
  onTutup,
  onTerhubung,
}: {
  perangkat: PerangkatPublik[];
  onTutup: () => void;
  onTerhubung: (pesan: string) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [kamera, setKamera] = useState<'mati' | 'memulai' | 'aktif' | 'tidak_didukung' | 'ditolak'>('mati');
  const [manual, setManual] = useState('');
  const [periksa, setPeriksa] = useState(false);
  const [permintaan, setPermintaan] = useState<PermintaanPairing | null>(null);
  const [target, setTarget] = useState('');
  const [hubung, setHubung] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const pilihan = useMemo(() => perangkat.filter((d) => d.status !== 'dicabut'), [perangkat]);

  const hentikan = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const validasi = useCallback(
    async (teks: string) => {
      const kode = ambilKodePairing(teks);
      if (!kode) {
        setGalat('Kode terdiri dari 8 huruf/angka, contoh ABCD-2345.');
        return;
      }
      setPeriksa(true);
      setGalat(null);
      try {
        const p = await periksaPermintaanPairing(kode);
        setPermintaan(p);
        setManual(kode);
        hentikan();
        setKamera('mati');
      } catch (e) {
        setGalat(pesanError(e, 'Kode tidak bisa diperiksa.'));
      } finally {
        setPeriksa(false);
      }
    },
    [hentikan],
  );

  const mulaiKamera = useCallback(async () => {
    const Ctor = (window as unknown as { BarcodeDetector?: KonstruktorDetektor }).BarcodeDetector;
    if (!Ctor || !navigator.mediaDevices?.getUserMedia) {
      setKamera('tidak_didukung');
      return;
    }
    setKamera('memulai');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setKamera('aktif');
    } catch {
      setKamera('ditolak');
    }
  }, []);

  // Pindai bingkai kamera ~3x per detik sampai menemukan QR pairing.
  useEffect(() => {
    if (kamera !== 'aktif') return;
    const Ctor = (window as unknown as { BarcodeDetector?: KonstruktorDetektor }).BarcodeDetector;
    if (!Ctor) return;
    const detektor = new Ctor({ formats: ['qr_code'] });
    let sibuk = false;
    const t = setInterval(async () => {
      if (sibuk || !videoRef.current || videoRef.current.readyState < 2) return;
      sibuk = true;
      try {
        const hasil = await detektor.detect(videoRef.current);
        const teks = hasil.map((h) => h.rawValue).find((v) => ambilKodePairing(v));
        if (teks) {
          clearInterval(t);
          await validasi(teks);
        }
      } catch {
        // bingkai belum siap
      } finally {
        sibuk = false;
      }
    }, 350);
    return () => clearInterval(t);
  }, [kamera, validasi]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- mulai kamera saat modal dibuka
    void mulaiKamera();
    return hentikan;
  }, [mulaiKamera, hentikan]);

  const tutup = () => {
    hentikan();
    onTutup();
  };

  const hubungkan = async () => {
    if (!permintaan || !target) return;
    setHubung(true);
    setGalat(null);
    try {
      const res = await hubungkanPerangkatPublik(Number(target), permintaan.kode);
      hentikan();
      onTerhubung(res.message);
    } catch (e) {
      setGalat(pesanError(e, 'Gagal menghubungkan perangkat.'));
      setHubung(false);
    }
  };

  const pesanKamera: Record<typeof kamera, string | null> = {
    mati: permintaan ? 'Kode ditemukan. Periksa lalu hubungkan.' : 'Kamera mati.',
    memulai: 'Menyalakan kamera…',
    aktif: null,
    tidak_didukung: 'Peramban ini belum bisa memindai QR. Ketik kode yang tampil di layar perangkat.',
    ditolak: 'Kamera tidak tersedia atau izinnya ditolak. Ketik kode yang tampil di layar perangkat.',
  };
  const opsiTarget = [{ value: '', label: 'Pilih perangkat terdaftar' }, ...pilihan.map((d) => ({ value: String(d.id), label: `${d.nama} (${d.jenisLabel}, ${d.unitLabel})` }))];

  return (
    <Modal
      judul="Pindai QR perangkat"
      ikon={<ScanLine className="h-5 w-5" />}
      deskripsi="Pindai QR di layar perangkat yang menampilkan halaman Pairing perangkat."
      onTutup={tutup}
      lebar="max-w-4xl"
      kunci={hubung}
    >
      <div className="grid gap-5 p-5 md:grid-cols-[1.1fr_1fr]">
        {/* Kamera */}
        <div className="flex flex-col gap-3">
          <div className="relative aspect-[4/3] overflow-hidden rounded-xl bg-[#0f3d56]">
            <video ref={videoRef} muted playsInline className={`h-full w-full object-cover ${kamera === 'aktif' ? '' : 'hidden'}`} />
            {kamera === 'aktif' && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
                <div className="h-1/2 w-1/2 max-w-56 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(15,61,86,0.45)]" />
              </div>
            )}
            {kamera !== 'aktif' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-8 text-center text-white">
                {kamera === 'memulai' ? <Loader2 className="h-8 w-8 animate-spin" /> : permintaan ? <Check className="h-8 w-8 text-emerald-300" /> : <CameraOff className="h-8 w-8 text-white/70" />}
                <p className="max-w-xs text-[13px] leading-relaxed text-white/85">{pesanKamera[kamera]}</p>
              </div>
            )}
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500">{kamera === 'aktif' ? 'Arahkan kamera ke QR sampai terbaca.' : 'Kode bisa juga diketik di kanan.'}</p>
            {kamera !== 'aktif' && kamera !== 'tidak_didukung' && (
              <button
                type="button"
                onClick={() => {
                  setPermintaan(null);
                  void mulaiKamera();
                }}
                className={kelasTombolSekunder}
              >
                <Camera className="h-4 w-4" /> {permintaan ? 'Pindai lagi' : 'Nyalakan kamera'}
              </button>
            )}
          </div>
        </div>

        {/* Kode & perangkat tujuan */}
        <div className="flex flex-col gap-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void validasi(manual);
            }}
            className="rounded-xl border border-slate-200 p-4"
          >
            <label htmlFor="kode-qr" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Kode di layar perangkat
            </label>
            <div className="flex gap-2">
              <input
                id="kode-qr"
                value={manual}
                onChange={(e) => {
                  setManual(e.target.value.toUpperCase());
                  setPermintaan(null);
                  setGalat(null);
                }}
                placeholder="ABCD-2345"
                autoComplete="off"
                spellCheck={false}
                maxLength={12}
                className={`${kelasInput} font-mono text-[15px] font-bold tracking-[0.15em]`}
              />
              <button type="submit" disabled={periksa || !manual.trim()} className={`${kelasTombolSekunder} shrink-0`}>
                {periksa && <Loader2 className="h-4 w-4 animate-spin" />}
                Periksa
              </button>
            </div>
          </form>

          {permintaan ? (
            <div className="rounded-xl border border-[#cdeaf1] bg-[#f5fbfd] p-4">
              <p className="text-xs font-semibold text-[#0f3d56]">Perangkat yang meminta pairing</p>
              <dl className="mt-2 grid grid-cols-[6.5rem_1fr] gap-x-3 gap-y-1.5 text-xs">
                <dt className="text-slate-500">Peramban</dt>
                <dd className="font-medium text-slate-800">{permintaan.perangkat}</dd>
                <dt className="text-slate-500">Alamat IP</dt>
                <dd className="font-mono text-[11px] text-slate-800">{permintaan.ip ?? '—'}</dd>
                <dt className="text-slate-500">Diminta</dt>
                <dd className="text-slate-800">{fmtRelatif(permintaan.dibuat)}</dd>
              </dl>
              <div className="mt-4">
                <Pilihan label="Hubungkan sebagai" value={target} onChange={setTarget} opsi={opsiTarget} />
                {pilihan.length === 0 && <p className="mt-1 text-[11px] text-slate-500">Belum ada perangkat terdaftar. Tambah perangkat dulu.</p>}
                {pilihan.find((d) => String(d.id) === target)?.status === 'aktif' && (
                  <p className="mt-1.5 text-[11px] text-amber-700">Perangkat ini sedang aktif. Perangkat lama akan terputus dan diganti yang baru.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
              Perangkat akan ditampilkan untuk diperiksa lebih dulu. Pairing baru terjadi setelah Anda menekan Hubungkan perangkat.
            </div>
          )}

          {galat && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">
              {galat}
            </p>
          )}

          <div className="mt-auto flex justify-end gap-2">
            <button type="button" onClick={tutup} disabled={hubung} className={kelasTombolSekunder}>
              Batal
            </button>
            <button type="button" onClick={hubungkan} disabled={!permintaan || !target || hubung} className={kelasTombolUtama}>
              {hubung ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
              Hubungkan perangkat
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

/* =============================================================================
   Panel kelola perangkat
   ============================================================================= */

function PanelKelola({
  d,
  opsi,
  onTutup,
  onTersimpan,
  minta,
  onKode,
}: {
  d: PerangkatPublik;
  opsi: OpsiPerangkatPublik;
  onTutup: () => void;
  onTersimpan: (d: PerangkatPublik, pesan: string) => void;
  minta: (k: Konfirmasi) => void;
  onKode: (kode: string, d: PerangkatPublik) => void;
}) {
  const idJudul = useId();
  const [form, setForm] = useState<FormPerangkatPublik>({ nama: d.nama, jenis: d.jenis, unit: d.unit });
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [simpan, setSimpan] = useState(false);
  const berubah = form.nama.trim() !== d.nama || form.jenis !== d.jenis || form.unit !== d.unit;
  const dicabut = d.status === 'dicabut';
  const sekarang = useSekarang(d.status === 'menunggu');

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup]);

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.nama.trim().length < 3) {
      setGalat({ nama: 'Nama perangkat minimal 3 karakter.' });
      return;
    }
    setSimpan(true);
    setGalat({});
    try {
      const res = await ubahPerangkatPublik(d.id, { ...form, nama: form.nama.trim() });
      onTersimpan(res.data, res.message);
    } catch (err) {
      const f = errorField(err);
      if (Object.keys(f).length) setGalat(f);
      else setGalat({ umum: pesanError(err, 'Gagal menyimpan.') });
    } finally {
      setSimpan(false);
    }
  };

  const pairUlang = () =>
    minta({
      judul: d.status === 'menunggu' ? 'Buat kode baru?' : 'Pair ulang perangkat ini?',
      bahaya: false,
      label: d.status === 'menunggu' ? 'Buat kode baru' : 'Pair ulang',
      isi:
        d.status === 'menunggu' ? (
          <p>Kode lama tidak berlaku lagi. Kode baru tampil sekali.</p>
        ) : (
          <p>
            <strong className="font-semibold text-slate-800">{d.nama}</strong> langsung terputus dan menunggu kode baru. Pakai ini saat mengganti
            perangkat keras atau browser perangkat dibersihkan.
          </p>
        ),
      jalankan: async () => {
        const res = await kodeBaruPerangkatPublik(d.id);
        onKode(res.kode, res.data);
      },
    });

  const ubahAktif = (aktif: boolean) =>
    minta({
      judul: aktif ? 'Aktifkan kembali perangkat ini?' : 'Nonaktifkan perangkat ini?',
      bahaya: !aktif,
      label: aktif ? 'Aktifkan' : 'Nonaktifkan',
      isi: aktif ? (
        <p>{d.nama} bisa memakai antrean lagi tanpa pairing ulang.</p>
      ) : (
        <p>
          <strong className="font-semibold text-slate-800">{d.nama}</strong> berhenti dikenali sampai diaktifkan kembali. Pairing tetap tersimpan, jadi
          tidak perlu kode baru.
        </p>
      ),
      jalankan: async () => {
        const res = await ubahStatusPerangkatPublik(d.id, aktif);
        onTersimpan(res.data, res.message);
      },
    });

  const cabut = () =>
    minta({
      judul: 'Cabut akses perangkat ini?',
      bahaya: true,
      label: 'Cabut akses',
      isi: (
        <>
          <p>
            <strong className="font-semibold text-slate-800">{d.nama}</strong> terputus permanen. Pencabutan tidak bisa dibatalkan.
          </p>
          <p className="text-slate-500">Untuk memakai perangkat ini lagi, daftarkan sebagai perangkat baru. Bila hanya sementara, pilih Nonaktifkan.</p>
        </>
      ),
      jalankan: async () => {
        const res = await cabutPerangkatPublik(d.id);
        onTersimpan(res.data, res.message);
      },
    });

  const terakhir = fmtRelatif(d.terakhirAktifAt);
  const baris: [string, React.ReactNode][] = [
    [
      'ID perangkat',
      <span key="id" className="flex items-center gap-1">
        <span className="truncate font-mono text-[11px]">{d.uuid}</span>
        <TombolSalin teks={d.uuid} />
      </span>,
    ],
    ['Terhubung sejak', fmtTanggal(d.terhubungAt)],
    ['Terakhir aktif', terakhir ? `${terakhir}${d.daring ? ', daring' : ''}` : 'Belum pernah'],
    ['Peramban perangkat', d.klien ?? '—'],
    ['Alamat IP terakhir', <span key="ip" className="font-mono text-[11px]">{d.ipTerakhir ?? '—'}</span>],
    ['Didaftarkan', `${fmtTanggal(d.dibuat)}${d.dibuatOleh ? ` oleh ${d.dibuatOleh}` : ''}`],
    ...(d.dicabutAt ? ([['Dicabut', fmtTanggal(d.dicabutAt)]] as [string, React.ReactNode][]) : []),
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
          <UbinJenis jenis={d.jenis} redup={dicabut} />
          <div className="min-w-0 flex-1">
            <h2 id={idJudul} className="truncate text-[15px] font-bold text-[#0f3d56]">
              {d.nama}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <PilStatus d={d} />
              {d.status === 'menunggu' && d.kodeBerlakuSampai && <span>Kode berlaku {fmtSisa(d.kodeBerlakuSampai, sekarang)}</span>}
              {d.status === 'menunggu' && !d.kodeBerlakuSampai && <span>Kode kedaluwarsa</span>}
            </div>
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 ${kelasFokus}`}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <dl className="divide-y divide-slate-100 px-5 text-xs">
            {baris.map(([k, v]) => (
              <div key={k} className="grid grid-cols-[8.5rem_1fr] gap-3 py-2.5">
                <dt className="text-slate-500">{k}</dt>
                <dd className="min-w-0 break-words font-medium text-slate-800">{v}</dd>
              </div>
            ))}
          </dl>

          {!dicabut && (
            <form onSubmit={kirim} className="mx-5 my-4 space-y-3 rounded-xl border border-slate-200 p-4" noValidate>
              <p className="text-xs font-bold text-[#0f3d56]">Identitas perangkat</p>
              <Isian label="Nama perangkat" value={form.nama} onChange={(v) => setForm({ ...form, nama: v })} galat={galat.nama} />
              <div className="grid grid-cols-2 gap-3">
                <Pilihan
                  label="Jenis"
                  value={form.jenis}
                  onChange={(v) => setForm({ ...form, jenis: v })}
                  opsi={opsi.jenis}
                  disabled={d.status !== 'menunggu'}
                  galat={galat.jenis}
                />
                <Pilihan label="Unit layanan" value={form.unit} onChange={(v) => setForm({ ...form, unit: v })} opsi={opsi.unit} galat={galat.unit} />
              </div>
              {d.status !== 'menunggu' && <p className="text-[11px] text-slate-400">Jenis terkunci setelah perangkat terhubung.</p>}
              {galat.umum && <p className="text-[11px] text-rose-600">{galat.umum}</p>}
              <div className="flex justify-end">
                <button type="submit" disabled={!berubah || simpan} className={kelasTombolUtama}>
                  {simpan && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan perubahan
                </button>
              </div>
            </form>
          )}
        </div>

        <div className="space-y-2 border-t border-slate-100 px-5 py-4">
          {dicabut ? (
            <p className="text-[11px] leading-relaxed text-slate-500">Akses perangkat ini sudah dicabut. Daftarkan sebagai perangkat baru bila ingin memakainya lagi.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={pairUlang} className={kelasTombolSekunder}>
                  <QrCode className="h-4 w-4" /> {d.status === 'menunggu' ? 'Buat kode baru' : 'Pair ulang'}
                </button>
                {d.status === 'aktif' && (
                  <button type="button" onClick={() => ubahAktif(false)} className={kelasTombolSekunder}>
                    <Power className="h-4 w-4" /> Nonaktifkan
                  </button>
                )}
                {d.status === 'nonaktif' && (
                  <button type="button" onClick={() => ubahAktif(true)} className={kelasTombolSekunder}>
                    <Power className="h-4 w-4" /> Aktifkan kembali
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={cabut}
                className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 sm:text-[13px]"
              >
                <Ban className="h-4 w-4" /> Cabut akses
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}

/* =============================================================================
   Form tambah perangkat (panel di atas daftar)
   ============================================================================= */

function FormTambah({ opsi, onBatal, onTerdaftar }: { opsi: OpsiPerangkatPublik; onBatal: () => void; onTerdaftar: (kode: string, d: PerangkatPublik) => void }) {
  const [form, setForm] = useState<FormPerangkatPublik>({ nama: '', jenis: opsi.jenis[0]?.value ?? 'kiosk', unit: opsi.unit[0]?.value ?? 'all' });
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [kirim, setKirim] = useState(false);

  const daftar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.nama.trim().length < 3) {
      setGalat({ nama: 'Nama perangkat minimal 3 karakter, contoh: Kiosk Pendaftaran 1.' });
      return;
    }
    setKirim(true);
    setGalat({});
    try {
      const res = await daftarPerangkatPublik({ ...form, nama: form.nama.trim() });
      onTerdaftar(res.kode, res.data);
    } catch (err) {
      const f = errorField(err);
      setGalat(Object.keys(f).length ? f : { umum: pesanError(err, 'Gagal mendaftarkan perangkat.') });
    } finally {
      setKirim(false);
    }
  };

  return (
    <form onSubmit={daftar} className="rounded-xl border border-[#cdeaf1] bg-white p-4 md:p-5" noValidate>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold text-[#0f3d56]">Perangkat baru</h2>
          <p className="mt-0.5 text-xs text-slate-500">Setelah didaftarkan, kode pairing tampil sekali untuk diketik di perangkat.</p>
        </div>
        <button type="button" onClick={onBatal} aria-label="Tutup form" className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 ${kelasFokus}`}>
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-3">
        <Isian label="Nama perangkat" value={form.nama} onChange={(v) => setForm({ ...form, nama: v })} placeholder="Contoh: Kiosk Pendaftaran 1" galat={galat.nama} autoFocus />
        <Pilihan label="Jenis perangkat" value={form.jenis} onChange={(v) => setForm({ ...form, jenis: v })} opsi={opsi.jenis} galat={galat.jenis} />
        <Pilihan label="Unit layanan" value={form.unit} onChange={(v) => setForm({ ...form, unit: v })} opsi={opsi.unit} galat={galat.unit} />
      </div>
      {galat.umum && <p className="mt-2 text-[11px] text-rose-600">{galat.umum}</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onBatal} className={kelasTombolSekunder}>
          Batal
        </button>
        <button type="submit" disabled={kirim} className={kelasTombolUtama}>
          {kirim ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          Daftarkan &amp; buat kode
        </button>
      </div>
    </form>
  );
}

/* =============================================================================
   Paginasi
   ============================================================================= */

function Paginasi({ meta, onPage, onLimit }: { meta: MetaHalaman; onPage: (p: number) => void; onLimit: (n: number) => void }) {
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
          dari <strong className="font-semibold text-slate-700">{meta.totalData}</strong> perangkat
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

/* =============================================================================
   Halaman
   ============================================================================= */

export default function ManajemenPerangkatPublik() {
  const [opsi, setOpsi] = useState<OpsiPerangkatPublik | null>(null);
  const [terlarang, setTerlarang] = useState(false);
  const [ringkasan, setRingkasan] = useState<RingkasanPerangkatPublik | null>(null);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState<StatusPerangkatPublik | ''>('');
  const [jenis, setJenis] = useState<JenisPerangkatPublik | ''>('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const cari = useDebouncedValue(q.trim());

  const [tambah, setTambah] = useState(false);
  const [pindai, setPindai] = useState(false);
  const [kelola, setKelola] = useState<PerangkatPublik | null>(null);
  const [kodeBaru, setKodeBaru] = useState<{ kode: string; d: PerangkatPublik } | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [semua, setSemua] = useState<PerangkatPublik[]>([]);

  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const tampilkanError = useCallback((text: string) => setNotice({ type: 'error', text }), []);
  const sukses = useCallback((text: string) => setNotice({ type: 'success', text }), []);
  const tutupKelola = useCallback(() => setKelola(null), []);
  const tutupKonfirmasi = useCallback(() => setKonfirmasi(null), []);
  const tutupPindai = useCallback(() => setPindai(false), []);

  useEffect(() => {
    fetchOpsiPerangkatPublik()
      .then(setOpsi)
      .catch((e: unknown) => {
        if ((e as { response?: { status?: number } })?.response?.status === 403) setTerlarang(true);
        else tampilkanError(pesanError(e, 'Gagal memuat pilihan.'));
      });
  }, [tampilkanError]);

  const list = useServerList(
    async () => {
      const r = await fetchPerangkatPublik({ q: cari, status, jenis, page, limit });
      setRingkasan(r.ringkasan);
      return r;
    },
    JSON.stringify([cari, status, jenis, page, limit]),
    tampilkanError,
  );

  // Daftar tujuan "Hubungkan sebagai" di modal pindai: semua perangkat yang belum dicabut.
  const bukaPindai = async () => {
    setPindai(true);
    try {
      const r = await fetchPerangkatPublik({ page: 1, limit: 100 });
      setSemua(r.data);
    } catch (e) {
      tampilkanError(pesanError(e, 'Gagal memuat daftar perangkat.'));
    }
  };

  const setelahUbah = (d: PerangkatPublik, pesan: string) => {
    sukses(pesan);
    setKelola((k) => (k && k.id === d.id ? d : k));
    list.reload();
  };

  const tampilkanKode = (kode: string, d: PerangkatPublik) => {
    setKelola(null);
    setTambah(false);
    setKodeBaru({ kode, d });
    list.reload();
  };

  if (terlarang) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
        <p className="text-[13px] font-semibold text-slate-700">Halaman ini khusus Superadmin dan Admin Sistem</p>
        <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">Hubungi administrator untuk mendaftarkan atau memasangkan mesin antrean dan layar antrean.</p>
      </div>
    );
  }

  const adaFilter = Boolean(cari || status || jenis);

  return (
    <div className="flex flex-col gap-4">
      {opsi && !opsi.wajib && (
        <p className="rounded-xl border border-[#cdeaf1] bg-[#f5fbfd] px-4 py-3 text-xs leading-relaxed text-[#0f3d56]">
          <strong className="font-semibold">Mode transisi.</strong> Mesin antrean dan layar yang belum terhubung masih bisa dipakai. Setelah semua perangkat
          terhubung, minta tim IT mengaktifkan kewajiban pairing di server agar perangkat asing tertolak.
        </p>
      )}

      {tambah && opsi && <FormTambah opsi={opsi} onBatal={() => setTambah(false)} onTerdaftar={tampilkanKode} />}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Baris atas: filter status (sekaligus ringkasan) + aksi utama */}
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 md:px-5 lg:flex-row lg:items-center lg:justify-between">
          <div role="tablist" aria-label="Filter status perangkat" className="-mx-1 flex gap-1 overflow-x-auto px-1">
            {URUTAN_STATUS.map((s) => {
              const aktif = status === s;
              const jumlah = ringkasan ? ringkasan[s === '' ? 'total' : s] : null;
              return (
                <button
                  key={s || 'semua'}
                  type="button"
                  role="tab"
                  aria-selected={aktif}
                  onClick={() => {
                    setStatus(s);
                    setPage(1);
                  }}
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${kelasFokus} ${
                    aktif ? 'bg-[#0f3d56] text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {LABEL_FILTER[s]}
                  {jumlah !== null && (
                    <span
                      className={`min-w-5 rounded-md px-1.5 py-0.5 text-center text-[11px] tabular-nums ${
                        aktif ? 'bg-white/15 text-white' : s === 'menunggu' && jumlah > 0 ? 'bg-[#e6f6f9] text-[#00708a]' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {jumlah}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="flex shrink-0 gap-2">
            <button type="button" onClick={bukaPindai} className={kelasTombolSekunder}>
              <ScanLine className="h-4 w-4" /> Scan QR perangkat
            </button>
            <button type="button" onClick={() => setTambah(true)} disabled={!opsi || tambah} className={kelasTombolUtama}>
              <Plus className="h-4 w-4" /> Tambah perangkat
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center md:px-5">
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Cari nama atau ID perangkat</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau ID perangkat"
              maxLength={100}
              className={`${kelasInput} h-9 pl-8 text-xs`}
            />
          </label>
          <div className="sm:w-48">
            <Pilihan
              srOnly
              label="Jenis perangkat"
              value={jenis}
              onChange={(v) => {
                setJenis(v);
                setPage(1);
              }}
              opsi={[{ value: '' as const, label: 'Semua jenis' }, ...(opsi?.jenis ?? [])]}
            />
          </div>
          <button
            type="button"
            onClick={list.reload}
            aria-label="Muat ulang"
            title="Muat ulang"
            className={`ml-auto hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 sm:flex ${kelasFokus}`}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${list.refreshing ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {list.loading ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-xs text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" /> Memuat perangkat…
          </div>
        ) : list.items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            {adaFilter ? (
              <>
                <p className="text-[13px] font-semibold text-slate-700">Tidak ada perangkat yang cocok</p>
                <p className="mt-1 text-xs text-slate-500">Ubah kata kunci atau pilih status lain.</p>
              </>
            ) : (
              <>
                <p className="text-[13px] font-semibold text-slate-700">Belum ada perangkat publik</p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
                  Daftarkan mesin antrean atau layar antrean, lalu pasangkan dengan kode atau QR yang tampil di perangkat.
                </p>
                <button type="button" onClick={() => setTambah(true)} disabled={!opsi} className={`${kelasTombolUtama} mt-4`}>
                  <Plus className="h-4 w-4" /> Tambah perangkat
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70">
                  <tr className="text-[11px] font-semibold text-slate-500">
                    <th scope="col" className="py-3 pl-4 pr-3 md:pl-5">Perangkat</th>
                    <th scope="col" className="px-3 py-3">Unit layanan</th>
                    <th scope="col" className="px-3 py-3">Status</th>
                    <th scope="col" className="px-3 py-3">Didaftarkan</th>
                    <th scope="col" className="py-3 pl-3 pr-4 text-right md:pr-5">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100${kelasMemuatUlang(list.refreshing)}`}>
                  {list.items.map((d) => {
                    const terakhir = fmtRelatif(d.terakhirAktifAt);
                    return (
                      <tr key={d.id} className={`hover:bg-slate-50/60 ${d.status === 'dicabut' ? 'text-slate-400' : ''}`}>
                        <td className="py-3 pl-4 pr-3 md:pl-5">
                          <div className="flex items-center gap-3">
                            <UbinJenis jenis={d.jenis} redup={d.status === 'dicabut'} />
                            <div className="min-w-0">
                              <p className={`truncate font-semibold ${d.status === 'dicabut' ? 'text-slate-500' : 'text-slate-800'}`}>{d.nama}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {d.jenisLabel}
                                <span className="ml-1.5 font-mono text-slate-400" title={d.uuid}>
                                  {d.uuid.slice(0, 8)}
                                </span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{d.unitLabel}</td>
                        <td className="px-3 py-3">
                          <PilStatus d={d} />
                          <p className="mt-1 text-[11px] text-slate-400">
                            {d.status === 'aktif' && (d.daring ? <span className="text-emerald-600">Daring</span> : terakhir ? `Terakhir aktif ${terakhir}` : 'Belum ada aktivitas')}
                            {d.status === 'menunggu' && (d.kodeBerlakuSampai ? 'Kode sudah dibuat' : 'Kode kedaluwarsa, buat kode baru')}
                            {d.status === 'nonaktif' && (terakhir ? `Terakhir aktif ${terakhir}` : null)}
                            {d.status === 'dicabut' && `Sejak ${fmtTanggal(d.dicabutAt, false)}`}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                          {fmtTanggal(d.dibuat, false)}
                          {d.dibuatOleh && <p className="text-[11px] text-slate-400">{d.dibuatOleh}</p>}
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right md:pr-5">
                          <button
                            type="button"
                            onClick={() => setKelola(d)}
                            className={`cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0f3d56] hover:border-[#009bb8] hover:text-[#00859e] ${kelasFokus}`}
                          >
                            {d.status === 'dicabut' ? 'Detail' : 'Kelola'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginasi
              meta={list.meta}
              onPage={setPage}
              onLimit={(n) => {
                setLimit(n);
                setPage(1);
              }}
            />
          </>
        )}
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-slate-400">
        Perangkat publik tidak memakai akun staf. Setelah pairing, perangkat dikenali lewat token khusus perangkat yang bisa dicabut kapan saja dari halaman ini.
      </p>

      {kelola && opsi && (
        <PanelKelola d={kelola} opsi={opsi} onTutup={tutupKelola} onTersimpan={setelahUbah} minta={setKonfirmasi} onKode={tampilkanKode} />
      )}
      {pindai && (
        <ModalPindai
          perangkat={semua}
          onTutup={tutupPindai}
          onTerhubung={(pesan) => {
            setPindai(false);
            sukses(pesan);
            list.reload();
          }}
        />
      )}
      {kodeBaru && <ModalKode kode={kodeBaru.kode} perangkat={kodeBaru.d} onTutup={() => setKodeBaru(null)} />}
      {konfirmasi && <DialogKonfirmasi k={konfirmasi} onTutup={tutupKonfirmasi} onGalat={tampilkanError} />}
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
