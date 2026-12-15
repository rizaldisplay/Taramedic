'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ImagePlus,
  Info,
  Landmark,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import type { MetodePembayaranApi } from '@/types/domain/metodePembayaran';
import {
  errorPerField,
  fetchMetodePembayaran,
  pesanError,
  simpanMetodePembayaran,
} from '../services/metodePembayaranApi';

/* =============================================================================
   Model form (nama field = kontrak API, supaya error 422 langsung cocok per field)
   ============================================================================= */

type Form = {
  transferBank: MetodePembayaranApi['transferBank'];
  debitEdc: MetodePembayaranApi['debitEdc'];
  qris: Omit<MetodePembayaranApi['qris'], 'gambarUrl' | 'namaFile'>;
};
type Bagian = keyof Form;
type Galat = Record<string, string>;

const MAKS_GAMBAR = 5 * 1024 * 1024; // 5 MiB, sama dengan backend
const MAKS_PETUNJUK = 500;
const TIPE_GAMBAR = ['image/png', 'image/jpeg', 'image/webp'];

const dariApi = (d: MetodePembayaranApi): Form => ({
  transferBank: { ...d.transferBank },
  debitEdc: { ...d.debitEdc },
  qris: {
    aktif: d.qris.aktif,
    namaMetode: d.qris.namaMetode,
    namaMerchant: d.qris.namaMerchant,
    idMerchant: d.qris.idMerchant,
    petunjuk: d.qris.petunjuk,
  },
});

/** Aturan yang sama dengan SimpanMetodePembayaranRequest (backend tetap penentu akhir). */
function validasi(f: Form, adaGambarQris: boolean): Galat {
  const g: Galat = {};
  const wajib = (bagian: Bagian, kolom: string, nilai: string, label: string) => {
    if (!nilai.trim()) g[`${bagian}.${kolom}`] = `${label} wajib diisi.`;
  };

  for (const b of ['transferBank', 'debitEdc', 'qris'] as const) {
    wajib(b, 'namaMetode', f[b].namaMetode, 'Nama metode');
    if (f[b].petunjuk.length > MAKS_PETUNJUK) g[`${b}.petunjuk`] = `Petunjuk maksimal ${MAKS_PETUNJUK} karakter.`;
  }

  if (f.transferBank.aktif) {
    wajib('transferBank', 'namaBank', f.transferBank.namaBank, 'Nama bank');
    wajib('transferBank', 'namaPemilikRekening', f.transferBank.namaPemilikRekening, 'Nama pemilik rekening');
    const norek = f.transferBank.nomorRekening.replace(/[\s.-]/g, '');
    if (!norek) g['transferBank.nomorRekening'] = 'Nomor rekening wajib diisi.';
    else if (!/^[0-9]{5,30}$/.test(norek)) g['transferBank.nomorRekening'] = 'Nomor rekening hanya angka, 5–30 digit.';
  }

  if (f.debitEdc.aktif) {
    wajib('debitEdc', 'namaMerchant', f.debitEdc.namaMerchant, 'Nama merchant');
    const id = f.debitEdc.idTerminal.trim();
    if (!id) g['debitEdc.idTerminal'] = 'ID terminal EDC wajib diisi.';
    else if (!/^[A-Za-z0-9-]{1,30}$/.test(id)) g['debitEdc.idTerminal'] = 'Hanya huruf, angka, atau tanda hubung (maks. 30).';
  }

  if (f.qris.aktif) {
    wajib('qris', 'namaMerchant', f.qris.namaMerchant, 'Nama merchant');
    if (!adaGambarQris) g.qrisGambar = 'Unggah gambar QRIS resmi sebelum mengaktifkan QRIS.';
  }
  const nmid = f.qris.idMerchant.trim();
  if (nmid && !/^[A-Za-z0-9-]{1,50}$/.test(nmid)) g['qris.idMerchant'] = 'Hanya huruf, angka, atau tanda hubung (maks. 50).';

  return g;
}

const formatWaktu = (iso: string | null) =>
  iso
    ? new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso))
    : null;

const formatUkuran = (b: number) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);

/* =============================================================================
   Elemen kecil
   ============================================================================= */

const kelasInput = (salah: boolean) =>
  `w-full rounded-lg border bg-white px-3.5 py-2.5 text-xs font-medium text-[#0f3d56] placeholder:text-slate-400 transition-colors focus:outline-none focus-visible:ring-2 disabled:bg-slate-50 disabled:text-slate-500 ${
    salah
      ? 'border-rose-300 focus:border-rose-400 focus-visible:ring-rose-200'
      : 'border-slate-200 focus:border-[#009bb8] focus-visible:ring-[#009bb8]/15'
  }`;

function Field({
  label,
  wajib,
  galat,
  bantuan,
  children,
  htmlFor,
}: {
  label: string;
  wajib?: boolean;
  galat?: string;
  bantuan?: React.ReactNode;
  children: React.ReactNode;
  htmlFor: string;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
        {label}
        {wajib && (
          <span className="text-rose-500" aria-hidden>
            *
          </span>
        )}
      </label>
      {children}
      {galat ? (
        <p id={`${htmlFor}-galat`} className="mt-1.5 flex items-start gap-1 text-[11px] font-medium text-rose-600">
          <AlertCircle className="mt-px h-3 w-3 shrink-0" />
          {galat}
        </p>
      ) : bantuan ? (
        <p className="mt-1.5 text-[11px] text-slate-500">{bantuan}</p>
      ) : null}
    </div>
  );
}

/**
 * Saklar tampil/sembunyi di Kasir. Ukuran & warna sama dengan switch aplikasi lain
 * (Informasi Klinik: h-6 w-11, teal #009bb8); teks di sampingnya menyebut dampaknya.
 */
function Saklar({
  aktif,
  onChange,
  label,
  disabled,
}: {
  aktif: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex shrink-0 items-center gap-2.5">
      <label
        htmlFor={id}
        className={`text-right text-[11px] font-semibold leading-tight select-none ${
          disabled ? 'cursor-not-allowed' : 'cursor-pointer'
        } ${aktif ? 'text-[#0f3d56]' : 'text-slate-400'}`}
      >
        {aktif ? 'Tampil di Kasir' : 'Disembunyikan'}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={aktif}
        aria-label={`Tampilkan ${label} di Kasir`}
        disabled={disabled}
        onClick={() => onChange(!aktif)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer ${
          aktif ? 'bg-[#009bb8]' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform motion-reduce:transition-none ${
            aktif ? 'translate-x-6' : 'translate-x-1'
          }`}
        />
      </button>
    </div>
  );
}

function KartuMetode({
  ikon: Ikon,
  judul,
  keterangan,
  aktif,
  onAktif,
  terkunci,
  adaGalat = false,
  children,
  className = '',
}: {
  ikon: React.ComponentType<{ className?: string }>;
  judul: string;
  keterangan: string;
  aktif: boolean;
  onAktif: (v: boolean) => void;
  terkunci: boolean;
  /** Isian bermasalah tetap ditampilkan walau metode nonaktif, agar galatnya terlihat. */
  adaGalat?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const idJudul = useId();
  return (
    <section
      aria-labelledby={idJudul}
      className={`rounded-xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors ${
        aktif ? 'border-slate-200/90' : 'border-dashed border-slate-300 bg-slate-50/40'
      } ${className}`}
    >
      <header className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
              aktif ? 'border-[#b8e6ef] bg-[#e6f6f9] text-[#008ba6]' : 'border-slate-200 bg-white text-slate-400'
            }`}
          >
            <Ikon className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h2 id={idJudul} className="text-sm font-extrabold text-[#0f3d56]">
              {judul}
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">{keterangan}</p>
          </div>
        </div>
        <Saklar aktif={aktif} onChange={onAktif} label={judul} disabled={terkunci} />
      </header>

      {aktif || adaGalat ? (
        <div className="px-5 pb-5 pt-4 sm:px-6 sm:pb-6">{children}</div>
      ) : (
        <div className="mx-5 mb-5 mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white px-3.5 py-3 text-xs text-slate-500 ring-1 ring-slate-200/80 sm:mx-6">
          <span>Disembunyikan dari pilihan pembayaran di Kasir. Isian sebelumnya tetap tersimpan.</span>
          {!terkunci && (
            <button
              type="button"
              onClick={() => onAktif(true)}
              className="font-semibold text-[#0077b6] hover:underline focus:outline-none focus-visible:underline cursor-pointer"
            >
              Tampilkan di Kasir
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function Kerangka() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Memuat metode pembayaran">
      <div className="h-14 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-72 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />
        <div className="h-72 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />
      </div>
      <div className="h-96 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />
    </div>
  );
}

/* =============================================================================
   Halaman
   ============================================================================= */

/**
 * Pengaturan > Metode Pembayaran: pilihan pembayaran non-tunai yang tampil di Kasir.
 * Data berlaku untuk seluruh klinik (/api/pengaturan/metode-pembayaran). Gambar QRIS dipilih
 * lokal (pratinjau) dan baru diunggah saat disimpan, bersama isian lain dalam satu permintaan.
 */
export default function PengaturanMetodePembayaran() {
  const [muat, setMuat] = useState<'memuat' | 'siap' | 'gagal'>('memuat');
  const [galatMuat, setGalatMuat] = useState('');
  const [server, setServer] = useState<MetodePembayaranApi | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [galat, setGalat] = useState<Galat>({});
  const [sudahKirim, setSudahKirim] = useState(false);

  // Gambar QRIS: file baru (pratinjau lokal) atau permintaan hapus; belum dikirim sampai disimpan.
  const [fileQris, setFileQris] = useState<File | null>(null);
  const [pratinjau, setPratinjau] = useState<string | null>(null);
  const [hapusQris, setHapusQris] = useState(false);
  const [gambarRusak, setGambarRusak] = useState(false);
  const [seret, setSeret] = useState(false);

  const [menyimpan, setMenyimpan] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const inputFileRef = useRef<HTMLInputElement | null>(null);
  const formRef = useRef<HTMLFormElement | null>(null);

  const muatData = useCallback(async () => {
    setMuat('memuat');
    try {
      const d = await fetchMetodePembayaran();
      setServer(d);
      setForm(dariApi(d));
      setGambarRusak(false);
      setMuat('siap');
    } catch (e) {
      setGalatMuat(pesanError(e, 'Pengaturan metode pembayaran tidak dapat dimuat.'));
      setMuat('gagal');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data awal halaman
    void muatData();
  }, [muatData]);

  // Object URL pratinjau dilepas saat diganti/halaman ditutup.
  useEffect(() => () => {
    if (pratinjau) URL.revokeObjectURL(pratinjau);
  }, [pratinjau]);

  useEffect(() => {
    if (notice?.type !== 'success') return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const terkunci = !server?.bisaKelola || menyimpan;
  const gambarTampil = pratinjau ?? (hapusQris ? null : server?.qris.gambarUrl ?? null);
  const namaFileTampil = fileQris?.name ?? (hapusQris ? null : server?.qris.namaFile ?? null);

  const berubah = useMemo(() => {
    if (!server || !form) return false;
    return fileQris !== null || hapusQris || JSON.stringify(form) !== JSON.stringify(dariApi(server));
  }, [server, form, fileQris, hapusQris]);

  // Peringatan sebelum meninggalkan halaman dengan perubahan yang belum disimpan.
  useEffect(() => {
    if (!berubah) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [berubah]);

  // Setelah percobaan simpan pertama, galat diperbarui saat mengetik agar langsung hilang ketika benar.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- validasi ulang dari isian form
    if (sudahKirim && form) setGalat(validasi(form, gambarTampil !== null));
  }, [form, gambarTampil, sudahKirim]);

  if (muat === 'memuat' && !form) return <Kerangka />;

  if (muat === 'gagal' || !form || !server) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 rounded-xl border border-rose-200 bg-white px-6 py-12 text-center">
        <AlertCircle className="h-6 w-6 text-rose-500" />
        <div>
          <p className="text-sm font-bold text-[#0f3d56]">Pengaturan tidak dapat dimuat</p>
          <p className="mt-1 text-xs text-slate-500">{galatMuat}</p>
        </div>
        <button
          type="button"
          onClick={() => void muatData()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0f3d56] hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8]/30 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Coba lagi
        </button>
      </div>
    );
  }

  const ubah = <B extends Bagian>(bagian: B, kolom: keyof Form[B], nilai: Form[B][keyof Form[B]]) =>
    setForm((f) => (f ? { ...f, [bagian]: { ...f[bagian], [kolom]: nilai } } : f));

  const pilihFile = (file: File | undefined) => {
    if (!file) return;
    if (!TIPE_GAMBAR.includes(file.type)) {
      setGalat((g) => ({ ...g, qrisGambar: 'Format gambar harus PNG, JPEG, atau WebP.' }));
      return;
    }
    if (file.size > MAKS_GAMBAR) {
      setGalat((g) => ({ ...g, qrisGambar: `Ukuran gambar ${formatUkuran(file.size)}; maksimal 5 MB.` }));
      return;
    }
    setGalat((g) => {
      const sisa = { ...g };
      delete sisa.qrisGambar;
      return sisa;
    });
    setFileQris(file);
    setHapusQris(false);
    setGambarRusak(false);
    setPratinjau(URL.createObjectURL(file));
  };

  const hapusGambar = () => {
    setFileQris(null);
    setPratinjau(null);
    setHapusQris(true);
  };

  const batalkan = () => {
    setForm(dariApi(server));
    setFileQris(null);
    setPratinjau(null);
    setHapusQris(false);
    setGalat({});
    setSudahKirim(false);
    setNotice(null);
  };

  const fokusGalatPertama = (g: Galat) => {
    const kunci = Object.keys(g)[0];
    if (!kunci) return;
    const el = formRef.current?.querySelector<HTMLElement>(`[data-field="${kunci}"]`);
    el?.focus();
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (terkunci || !berubah) return;

    setSudahKirim(true);
    const g = validasi(form, gambarTampil !== null);
    setGalat(g);
    if (Object.keys(g).length) {
      setNotice({ type: 'error', text: `Periksa ${Object.keys(g).length} isian yang ditandai.` });
      fokusGalatPertama(g);
      return;
    }

    setMenyimpan(true);
    setNotice(null);
    try {
      const res = await simpanMetodePembayaran({
        ...form,
        qrisGambar: fileQris,
        hapusGambarQris: hapusQris && !fileQris,
      });
      setServer(res.data);
      setForm(dariApi(res.data));
      setFileQris(null);
      setPratinjau(null);
      setHapusQris(false);
      setGambarRusak(false);
      setGalat({});
      setSudahKirim(false);
      setNotice({ type: 'success', text: 'Perubahan tersimpan.' });
    } catch (err) {
      const perField = errorPerField(err);
      setGalat(perField);
      setNotice({ type: 'error', text: pesanError(err, 'Perubahan gagal disimpan. Coba lagi.') });
      fokusGalatPertama(perField);
    } finally {
      setMenyimpan(false);
    }
  };

  /** Atribut umum input: id, data-field untuk fokus galat, aria-invalid/aria-describedby. */
  const attr = (kunci: string) => ({
    id: `mp-${kunci.replace('.', '-')}`,
    'data-field': kunci,
    'aria-invalid': galat[kunci] ? true : undefined,
    'aria-describedby': galat[kunci] ? `mp-${kunci.replace('.', '-')}-galat` : undefined,
    disabled: terkunci,
  });
  const idOf = (kunci: string) => `mp-${kunci.replace('.', '-')}`;

  const petunjuk = (bagian: Bagian, contoh: string) => {
    const k = `${bagian}.petunjuk`;
    const panjang = form[bagian].petunjuk.length;
    return (
      <Field
        htmlFor={idOf(k)}
        label="Petunjuk untuk pasien"
        galat={galat[k]}
        bantuan={
          <span className="flex justify-between gap-3">
            <span>Opsional. Ditampilkan ke pasien saat memilih metode ini.</span>
            <span className={`tabular-nums ${panjang > MAKS_PETUNJUK ? 'text-rose-600' : ''}`}>
              {panjang}/{MAKS_PETUNJUK}
            </span>
          </span>
        }
      >
        <textarea
          {...attr(k)}
          rows={3}
          value={form[bagian].petunjuk}
          placeholder={contoh}
          onChange={(e) => ubah(bagian, 'petunjuk', e.target.value)}
          className={`${kelasInput(!!galat[k])} resize-y font-normal`}
        />
      </Field>
    );
  };

  const teks = (
    bagian: Bagian,
    kolom: string,
    label: string,
    opsi: { wajib?: boolean; placeholder?: string; bantuan?: string; inputMode?: 'numeric' | 'text'; angka?: boolean } = {},
  ) => {
    const k = `${bagian}.${kolom}`;
    return (
      <Field htmlFor={idOf(k)} label={label} wajib={opsi.wajib} galat={galat[k]} bantuan={opsi.bantuan}>
        <input
          {...attr(k)}
          type="text"
          inputMode={opsi.inputMode}
          autoComplete="off"
          value={String((form[bagian] as Record<string, unknown>)[kolom] ?? '')}
          placeholder={opsi.placeholder}
          onChange={(e) => ubah(bagian, kolom as keyof Form[typeof bagian], e.target.value as never)}
          className={`${kelasInput(!!galat[k])} ${opsi.angka ? 'tabular-nums tracking-wide' : ''}`}
        />
      </Field>
    );
  };

  const ringkasan: { nama: string; aktif: boolean }[] = [
    { nama: form.transferBank.namaMetode || 'Transfer bank', aktif: form.transferBank.aktif },
    { nama: form.debitEdc.namaMetode || 'Kartu debit', aktif: form.debitEdc.aktif },
    { nama: form.qris.namaMetode || 'QRIS', aktif: form.qris.aktif },
  ];
  const jumlahAktif = ringkasan.filter((r) => r.aktif).length;
  const disimpanPada = formatWaktu(server.diperbaruiAt);
  const jumlahGalat = Object.keys(galat).length;
  const galatDi = (b: Bagian) => Object.keys(galat).some((k) => k.startsWith(`${b}.`));

  return (
    <form ref={formRef} onSubmit={(e) => void simpan(e)} noValidate className="w-full font-sans text-slate-700">
      <div className="space-y-4 pb-4">
        {/* Ringkasan: apa yang dilihat kasir saat menerima pembayaran */}
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-slate-200/90 bg-white px-5 py-3.5 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
            <span className="font-semibold text-[#0f3d56]">
              Pilihan di Kasir{' '}
              <span className="font-normal text-slate-500">
                ({jumlahAktif} dari {ringkasan.length} ditampilkan)
              </span>
            </span>
            <ul className="flex flex-wrap gap-2">
              {ringkasan.map((r) => (
                <li
                  key={r.nama}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    r.aktif ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-50 text-slate-400 line-through decoration-slate-300'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${r.aktif ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  {r.nama}
                </li>
              ))}
            </ul>
          </div>
          {disimpanPada && <span className="text-[11px] text-slate-500">Terakhir disimpan {disimpanPada}</span>}
        </div>

        {!server.bisaKelola && (
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3 text-xs text-[#0f3d56]">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0077b6]" />
            <p>Anda dapat melihat pengaturan ini. Perubahan hanya dapat dilakukan oleh Superadmin atau Admin Sistem.</p>
          </div>
        )}

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <KartuMetode
            ikon={Landmark}
            judul="Transfer bank"
            keterangan="Pasien mentransfer ke rekening klinik."
            aktif={form.transferBank.aktif}
            onAktif={(v) => ubah('transferBank', 'aktif', v)}
            terkunci={terkunci}
            adaGalat={galatDi('transferBank')}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {teks('transferBank', 'namaMetode', 'Nama metode', { wajib: true, bantuan: 'Nama yang tampil di Kasir.' })}
                {teks('transferBank', 'namaBank', 'Nama bank', { wajib: true, placeholder: 'Contoh: Bank Mandiri' })}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {teks('transferBank', 'namaPemilikRekening', 'Nama pemilik rekening', { wajib: true, bantuan: 'Sesuai buku tabungan.' })}
                {teks('transferBank', 'nomorRekening', 'Nomor rekening', {
                  wajib: true,
                  inputMode: 'numeric',
                  angka: true,
                  bantuan: 'Spasi dan tanda hubung dihapus otomatis.',
                })}
              </div>
              {petunjuk('transferBank', 'Contoh: Tunjukkan bukti transfer ke kasir.')}
            </div>
          </KartuMetode>

          <KartuMetode
            ikon={CreditCard}
            judul="Kartu debit / EDC"
            keterangan="Pembayaran kartu lewat mesin EDC di kasir."
            aktif={form.debitEdc.aktif}
            onAktif={(v) => ubah('debitEdc', 'aktif', v)}
            terkunci={terkunci}
            adaGalat={galatDi('debitEdc')}
          >
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {teks('debitEdc', 'namaMetode', 'Nama metode', { wajib: true, bantuan: 'Nama yang tampil di Kasir.' })}
                {teks('debitEdc', 'namaMerchant', 'Nama merchant', { wajib: true, placeholder: 'Contoh: Bank Mandiri' })}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {teks('debitEdc', 'idTerminal', 'ID terminal EDC', {
                  wajib: true,
                  angka: true,
                  bantuan: 'Tertera pada struk mesin EDC (TID).',
                })}
              </div>
              {petunjuk('debitEdc', 'Contoh: Kartu kredit belum dapat diterima.')}
            </div>
          </KartuMetode>
        </div>

        <KartuMetode
          ikon={QrCode}
          judul="QRIS"
          keterangan="Pasien memindai kode QRIS klinik dari aplikasi bank atau dompet digital."
          aktif={form.qris.aktif}
          onAktif={(v) => ubah('qris', 'aktif', v)}
          terkunci={terkunci}
          adaGalat={galatDi('qris')}
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {teks('qris', 'namaMetode', 'Nama metode', { wajib: true, bantuan: 'Nama yang tampil di Kasir.' })}
                {teks('qris', 'namaMerchant', 'Nama merchant', { wajib: true, bantuan: 'Sesuai nama pada poster QRIS.' })}
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {teks('qris', 'idMerchant', 'NMID', {
                  angka: true,
                  placeholder: 'Contoh: ID1023245789123',
                  bantuan: 'Opsional. National Merchant ID di bawah nama merchant.',
                })}
              </div>
              {petunjuk('qris', 'Contoh: Tunjukkan layar bukti bayar ke kasir.')}
            </div>

            {/* Gambar QRIS resmi: ditampilkan kasir lewat "Lihat QR" */}
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-xs font-semibold text-slate-700">
                Gambar QRIS resmi
                <span className="text-rose-500" aria-hidden>
                  *
                </span>
              </p>

              <div
                data-field="qrisGambar"
                tabIndex={-1}
                onDragOver={(e) => {
                  if (terkunci) return;
                  e.preventDefault();
                  setSeret(true);
                }}
                onDragLeave={() => setSeret(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setSeret(false);
                  if (!terkunci) pilihFile(e.dataTransfer.files?.[0]);
                }}
                className={`relative flex aspect-[3/4] w-full items-center justify-center overflow-hidden rounded-xl border bg-white focus:outline-none ${
                  seret
                    ? 'border-2 border-dashed border-[#009bb8] bg-[#edf9f8]'
                    : galat.qrisGambar
                      ? 'border-rose-300'
                      : gambarTampil
                        ? 'border-slate-200'
                        : 'border-dashed border-slate-300 bg-slate-50/60'
                }`}
              >
                {gambarTampil && !gambarRusak ? (
                  // eslint-disable-next-line @next/next/no-img-element -- URL bertanda tangan/pratinjau lokal, bukan aset statis
                  <img
                    src={gambarTampil}
                    alt={`Kode QRIS ${form.qris.namaMerchant || 'klinik'}`}
                    onError={() => setGambarRusak(true)}
                    className="h-full w-full object-contain p-3"
                  />
                ) : gambarTampil && gambarRusak ? (
                  <div className="px-5 text-center">
                    <Info className="mx-auto h-5 w-5 text-slate-400" />
                    <p className="mt-2 text-xs font-semibold text-[#0f3d56]">Pratinjau kedaluwarsa</p>
                    <p className="mt-1 text-[11px] text-slate-500">Tautan gambar berlaku 30 menit.</p>
                    <button
                      type="button"
                      onClick={() => void muatData()}
                      disabled={berubah}
                      title={berubah ? 'Simpan atau batalkan perubahan terlebih dahulu' : undefined}
                      className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0077b6] hover:underline disabled:cursor-not-allowed disabled:text-slate-400 disabled:no-underline cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Muat ulang
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={terkunci}
                    onClick={() => inputFileRef.current?.click()}
                    className="flex h-full w-full flex-col items-center justify-center gap-2 px-6 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#009bb8]/30 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ImagePlus className="h-6 w-6 text-slate-400" />
                    <span className="text-xs font-semibold text-[#0f3d56]">
                      {terkunci ? 'Belum ada gambar QRIS' : 'Pilih atau seret gambar QRIS ke sini'}
                    </span>
                    <span className="text-[11px] text-slate-500">PNG, JPEG, atau WebP, maksimal 5 MB</span>
                  </button>
                )}

                {fileQris && (
                  <span className="absolute left-2 top-2 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                    Belum disimpan
                  </span>
                )}
              </div>

              {galat.qrisGambar && (
                <p id="mp-qrisGambar-galat" className="mt-1.5 flex items-start gap-1 text-[11px] font-medium text-rose-600">
                  <AlertCircle className="mt-px h-3 w-3 shrink-0" />
                  {galat.qrisGambar}
                </p>
              )}

              {gambarTampil && (
                <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                  <span className="min-w-0 truncate text-[11px] text-slate-500" title={namaFileTampil ?? undefined}>
                    {namaFileTampil}
                    {fileQris && ` · ${formatUkuran(fileQris.size)}`}
                  </span>
                  {!terkunci && (
                    <span className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => inputFileRef.current?.click()}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-[#0f3d56] hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8]/30 cursor-pointer"
                      >
                        <ImagePlus className="h-3.5 w-3.5 text-slate-500" />
                        Ganti
                      </button>
                      <button
                        type="button"
                        onClick={hapusGambar}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold text-rose-600 hover:bg-rose-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-200 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hapus
                      </button>
                    </span>
                  )}
                </div>
              )}

              <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
                Ditampilkan di Kasir saat pasien membayar dengan QRIS. Gunakan file resmi dari bank penerbit; file disimpan
                privat di server.
              </p>

              <input
                ref={inputFileRef}
                type="file"
                accept={TIPE_GAMBAR.join(',')}
                className="hidden"
                onChange={(e) => {
                  pilihFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </div>
        </KartuMetode>
      </div>

      {/* Bilah simpan: pola footer form aplikasi (catatan di kiri, tombol utama teal di kanan).
          Saat ada perubahan, baris yang sama menempel di bawah layar sebagai kartu selebar konten. */}
      {server.bisaKelola && (
        <div
          className={`z-20 flex flex-wrap items-center justify-between gap-3 transition-shadow motion-reduce:transition-none ${
            berubah
              ? 'sticky bottom-4 rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-[0_8px_24px_rgba(15,61,86,0.12)] backdrop-blur supports-[backdrop-filter]:bg-white/85 sm:px-5'
              : 'pt-1'
          }`}
        >
          <p
            role={notice?.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`flex min-w-0 items-center gap-2 text-xs ${
              notice?.type === 'error'
                ? 'font-semibold text-rose-600'
                : notice?.type === 'success'
                  ? 'font-semibold text-emerald-700'
                  : berubah
                    ? 'font-semibold text-[#0f3d56]'
                    : 'text-slate-400'
            }`}
          >
            {notice?.type === 'error' ? (
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            ) : notice?.type === 'success' ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            ) : berubah ? (
              <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400" aria-hidden />
            ) : null}
            <span>
              {notice
                ? notice.text
                : berubah
                  ? jumlahGalat > 0
                    ? `Ada perubahan yang belum disimpan. ${jumlahGalat} isian perlu diperbaiki.`
                    : 'Ada perubahan yang belum disimpan.'
                  : 'Perubahan berlaku untuk pembayaran di Kasir setelah disimpan.'}
            </span>
          </p>

          <div className="ml-auto flex items-center gap-2">
            {berubah && (
              <button
                type="button"
                onClick={batalkan}
                disabled={menyimpan}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8]/30 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-slate-500" />
                <span>Batalkan</span>
              </button>
            )}
            <button
              type="submit"
              disabled={!berubah || menyimpan}
              className="inline-flex items-center gap-2 rounded-lg bg-[#009bb8] px-5 py-2.5 text-xs font-bold text-white shadow-2xs transition-colors hover:bg-[#00859e] active:bg-[#007389] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#009bb8]/40 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none sm:text-[13px] cursor-pointer"
            >
              {menyimpan ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>{menyimpan ? 'Menyimpan…' : 'Simpan perubahan'}</span>
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
