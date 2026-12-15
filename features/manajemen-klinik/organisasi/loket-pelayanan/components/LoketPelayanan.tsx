'use client';

import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Banknote,
  ClipboardList,
  Loader2,
  LogOut,
  Pill,
  Plus,
  Power,
  RefreshCw,
  Search,
  Stethoscope,
  X,
} from 'lucide-react';
import type { LayananAntrean, LoketOptions, LoketPapan, RingkasanPapanLoket, StatusLoket, TipeLoket } from '@/types/domain/loketCounter';
import { Notice, type NoticeState } from '@/features/data-master/farmasi/components/Notice';
import { useDebouncedValue } from '@/features/data-master/farmasi/components/useServerList';
import {
  errorField,
  fetchOpsiLoket,
  fetchPapanLoket,
  lepasOperatorLoket,
  pesanError,
  simpanLayananLoket,
  simpanLoket,
  simpanUrutanLoket,
  ubahStatusLoket,
} from '../services/loketPelayananApi';
import { DialogKonfirmasi, Isian, kelasFokus, kelasInput, kelasTombolSekunder, kelasTombolUtama, PilAktif, Pilihan, type Konfirmasi } from '../../shared/ui';

/* =============================================================================
 * Loket Pelayanan = papan loket. Setiap loket tampil seperti papan namanya di ruang tunggu:
 * nama besar, huruf layanan antrean yang dipanggil (A/B/C), dan siapa yang sedang memakainya.
 * Dikelompokkan per ruang (pendaftaran, poli, farmasi, kasir) dalam urutan tampil di layar antrean.
 * ========================================================================== */

const URUTAN_TIPE: TipeLoket[] = ['Ruang Pendaftaran', 'Ruang Poli', 'Ruang Farmasi', 'Ruang Kasir'];

const GAYA_TIPE: Record<TipeLoket, { ikon: React.ElementType; ubin: string; singkat: string; ket: string }> = {
  'Ruang Pendaftaran': { ikon: ClipboardList, ubin: 'bg-[#0f3d56] text-white', singkat: 'Pendaftaran', ket: 'Memanggil nomor dari mesin antrean dan mendaftarkan kunjungan.' },
  'Ruang Poli': { ikon: Stethoscope, ubin: 'bg-[#e6f6f9] text-[#00708a]', singkat: 'Poli', ket: 'Loket atau meja di unit poli.' },
  'Ruang Farmasi': { ikon: Pill, ubin: 'bg-emerald-50 text-emerald-700', singkat: 'Farmasi', ket: 'Penyerahan obat.' },
  'Ruang Kasir': { ikon: Banknote, ubin: 'bg-amber-50 text-amber-700', singkat: 'Kasir', ket: 'Pembayaran dan billing.' },
};

const FILTER_STATUS: { value: StatusLoket | ''; label: string }[] = [
  { value: '', label: 'Semua' },
  { value: 'Aktif', label: 'Aktif' },
  { value: 'Nonaktif', label: 'Nonaktif' },
];

const REGEX_KODE = /^[A-Z0-9][A-Z0-9-]{1,29}$/;

const saranKode = (nama: string) =>
  nama
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);

const jam = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : '');

function UbinTipe({ tipe, besar = false }: { tipe: TipeLoket; besar?: boolean }) {
  const G = GAYA_TIPE[tipe];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-lg ${besar ? 'h-9 w-9' : 'h-7 w-7'} ${G.ubin}`} aria-hidden>
      <G.ikon className={besar ? 'h-4.5 w-4.5' : 'h-3.5 w-3.5'} />
    </span>
  );
}

/** Huruf layanan antrean, bentuknya meniru awalan nomor di tiket (A-012). */
function HurufLayanan({ l, kecil = false }: { l: LayananAntrean; kecil?: boolean }) {
  return (
    <span
      title={`${l.kode}: ${l.nama}${l.aktif ? '' : ' (nonaktif)'}`}
      className={`inline-flex items-center justify-center rounded-md font-extrabold tabular-nums ${kecil ? 'h-6 min-w-6 px-1 text-[11px]' : 'h-7 min-w-7 px-1.5 text-xs'} ${
        l.aktif ? 'bg-[#0f3d56] text-white' : 'bg-slate-200 text-slate-500 line-through'
      }`}
    >
      {l.kode}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Drawer Kelola                                                               */
/* -------------------------------------------------------------------------- */

type ModePanel = { jenis: 'baru'; tipe: TipeLoket } | { jenis: 'ubah'; id: number };

function PanelLoket({
  mode,
  daftar,
  opsi,
  opsiLayanan,
  onTutup,
  onTersimpan,
  minta,
}: {
  mode: ModePanel;
  daftar: LoketPapan[];
  opsi: LoketOptions | null;
  opsiLayanan: LayananAntrean[];
  onTutup: () => void;
  /** idBaru diisi setelah loket baru dibuat: drawer berpindah ke loket itu. */
  onTersimpan: (pesan: string, idBaru?: number) => void;
  minta: (k: Konfirmasi) => void;
}) {
  const idJudul = useId();
  const idDeskripsi = useId();
  const l = mode.jenis === 'ubah' ? (daftar.find((x) => x.id === mode.id) ?? null) : null;

  const [nama, setNama] = useState(l?.nama ?? '');
  const [kode, setKode] = useState(l?.code ?? '');
  const [kodeDisentuh, setKodeDisentuh] = useState(Boolean(l));
  const [tipe, setTipe] = useState<TipeLoket>(l?.tipe ?? (mode.jenis === 'baru' ? mode.tipe : 'Ruang Pendaftaran'));
  const [poliId, setPoliId] = useState(l?.poliId ? String(l.poliId) : '');
  const [deskripsi, setDeskripsi] = useState(l?.deskripsi ?? '');
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);

  const idLayananAwal = useMemo(() => (l?.layanan ?? []).map((x) => x.id).sort((a, b) => a - b), [l?.layanan]);
  const [layanan, setLayanan] = useState<number[]>(idLayananAwal);
  const [simpanLayananProses, setSimpanLayananProses] = useState(false);
  const layananBerubah = layanan.length !== idLayananAwal.length || layanan.some((x) => !idLayananAwal.includes(x));

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !menyimpan && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup, menyimpan]);

  if (mode.jenis === 'ubah' && !l) return null;
  const aktif = l?.status === 'Aktif';
  const kodeAkhir = kodeDisentuh ? kode : saranKode(nama);

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    const g: Record<string, string> = {};
    if (nama.trim().length < 2) g.nama = 'Nama minimal 2 karakter.';
    if (!REGEX_KODE.test(kodeAkhir)) g.code = 'Kode 2–30 karakter: huruf besar, angka, dan tanda hubung.';
    setGalat(g);
    if (Object.keys(g).length) return;
    setMenyimpan(true);
    try {
      const u = await simpanLoket(l?.id ?? null, { code: kodeAkhir, nama: nama.trim(), tipe, poliId: poliId ? Number(poliId) : null, deskripsi: deskripsi.trim() });
      onTersimpan(l ? `Perubahan ${u.nama} disimpan.` : `${u.nama} ditambahkan. Pilih layanan antrean yang dipanggil loket ini.`, l ? undefined : u.id);
    } catch (err) {
      const f = errorField(err);
      setGalat(Object.keys(f).length ? f : { umum: pesanError(err, 'Gagal menyimpan loket.') });
    } finally {
      setMenyimpan(false);
    }
  };

  const simpanLayanan = async () => {
    if (!l) return;
    setSimpanLayananProses(true);
    try {
      await simpanLayananLoket(l.id, layanan);
      onTersimpan(`Layanan antrean ${l.nama} disimpan.`);
    } catch (err) {
      setGalat({ layanan: pesanError(err, 'Gagal menyimpan layanan antrean.') });
    } finally {
      setSimpanLayananProses(false);
    }
  };

  const ubahStatus = () =>
    l &&
    minta({
      judul: aktif ? `Nonaktifkan ${l.nama}?` : `Aktifkan kembali ${l.nama}?`,
      bahaya: aktif,
      label: aktif ? 'Nonaktifkan' : 'Aktifkan',
      isi: aktif ? (
        <>
          <p>Loket tidak bisa dipilih petugas dan tidak muncul di pendaftaran. Riwayat panggilan tetap tersimpan.</p>
          {l.dipakaiOleh && <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Loket sedang dipakai {l.dipakaiOleh.nama}.</p>}
        </>
      ) : (
        <p>Loket bisa dipilih lagi oleh petugas.</p>
      ),
      jalankan: async () => {
        await ubahStatusLoket(l.id, aktif ? 'Nonaktif' : 'Aktif');
        onTersimpan(aktif ? `${l.nama} dinonaktifkan.` : `${l.nama} diaktifkan kembali.`);
      },
    });

  const lepas = () =>
    l?.dipakaiOleh &&
    minta({
      judul: `Lepas ${l.dipakaiOleh.nama} dari ${l.nama}?`,
      bahaya: true,
      label: 'Lepas operator',
      isi: <p>Gunakan bila petugas lupa keluar dari loket. Petugas lain bisa langsung memakai loket ini; nomor yang sedang dipanggil tidak berubah.</p>,
      jalankan: async () => {
        await lepasOperatorLoket(l.id);
        onTersimpan(`${l.nama} sekarang kosong.`);
      },
    });

  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-[#0f3d56]/25" onMouseDown={() => !menyimpan && onTutup()}>
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={idJudul}
        onMouseDown={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <UbinTipe tipe={l?.tipe ?? tipe} besar />
          <div className="min-w-0 flex-1">
            <h2 id={idJudul} className="truncate text-[15px] font-bold text-[#0f3d56]">
              {l ? l.nama : 'Loket baru'}
            </h2>
            {l ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                <PilAktif aktif={aktif} />
                <span className="font-mono">{l.code}</span>
                <span>{l.tipe}</span>
              </div>
            ) : (
              <p className="mt-0.5 text-[11px] text-slate-500">Loket langsung aktif. Layanan antrean diatur setelah loket disimpan.</p>
            )}
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 ${kelasFokus}`}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {l && (
            <section className="border-b border-slate-100 px-5 py-4">
              <div className="flex items-center justify-between gap-3">
                {l.dipakaiOleh ? (
                  <p className="flex min-w-0 items-center gap-2 text-xs text-slate-600">
                    <span className="relative flex h-2 w-2 shrink-0" aria-hidden>
                      <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                    </span>
                    <span className="truncate">
                      Dipakai <strong className="font-semibold text-slate-800">{l.dipakaiOleh.nama}</strong>
                      {l.dipakaiOleh.sejak && <> sejak {jam(l.dipakaiOleh.sejak)}</>}
                    </span>
                  </p>
                ) : (
                  <p className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="h-2 w-2 rounded-full bg-slate-300" aria-hidden /> Tidak ada petugas di loket ini
                  </p>
                )}
                {l.dipakaiOleh && (
                  <button type="button" onClick={lepas} className={`${kelasTombolSekunder} shrink-0 px-2.5 py-1.5 text-[11px] sm:text-[11px]`}>
                    <LogOut className="h-3.5 w-3.5" /> Lepas
                  </button>
                )}
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                <strong className="font-semibold tabular-nums text-slate-700">{l.dilayaniHariIni}</strong> nomor selesai dilayani hari ini.
              </p>
            </section>
          )}

          {l && (
            <section className="border-b border-slate-100 px-5 py-4">
              <p className="text-xs font-bold text-[#0f3d56]">Layanan antrean yang dipanggil</p>
              <p className="mt-0.5 text-[11px] text-slate-500">Petugas di loket ini hanya bisa memanggil nomor dari layanan yang dicentang.</p>
              {opsiLayanan.length === 0 ? (
                <p className="mt-3 text-[11px] text-slate-400">Belum ada layanan antrean. Tambahkan dari pengaturan antrean.</p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {opsiLayanan.map((s) => {
                    const dipilih = layanan.includes(s.id);
                    return (
                      <li key={s.id}>
                        <label
                          className={`flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors ${
                            dipilih ? 'border-[#009bb8] bg-[#edf7fc]' : 'border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={dipilih}
                            onChange={() => setLayanan((x) => (dipilih ? x.filter((id) => id !== s.id) : [...x, s.id]))}
                            className="h-4 w-4 cursor-pointer accent-[#009bb8]"
                          />
                          <HurufLayanan l={s} kecil />
                          <span className={`text-xs ${s.aktif ? 'text-slate-700' : 'text-slate-400'}`}>
                            {s.nama}
                            {!s.aktif && ' (nonaktif)'}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
              {galat.layanan && <p className="mt-2 text-[11px] text-rose-600">{galat.layanan}</p>}
              {layananBerubah && (
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setLayanan(idLayananAwal)} className={`${kelasTombolSekunder} py-2`}>
                    Batalkan
                  </button>
                  <button type="button" onClick={simpanLayanan} disabled={simpanLayananProses} className={`${kelasTombolUtama} py-2`}>
                    {simpanLayananProses && <Loader2 className="h-4 w-4 animate-spin" />} Simpan layanan
                  </button>
                </div>
              )}
            </section>
          )}

          <form id="form-loket" onSubmit={simpan} className="space-y-4 px-5 py-5">
            {l && <p className="text-xs font-bold text-[#0f3d56]">Data loket</p>}
            {galat.umum && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{galat.umum}</p>}
            <fieldset>
              <legend className="mb-1.5 text-xs font-semibold text-slate-700">Ruang</legend>
              <div role="radiogroup" aria-label="Tipe loket" className="grid grid-cols-2 gap-1.5">
                {URUTAN_TIPE.map((t) => {
                  const G = GAYA_TIPE[t];
                  const dipilih = tipe === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      role="radio"
                      aria-checked={dipilih}
                      onClick={() => setTipe(t)}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors ${kelasFokus} ${
                        dipilih ? 'border-[#009bb8] bg-[#edf7fc] text-[#0f3d56] ring-1 ring-[#009bb8]' : 'border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <G.ikon className={`h-3.5 w-3.5 ${dipilih ? 'text-[#00859e]' : 'text-slate-400'}`} aria-hidden />
                      {G.singkat}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-slate-500">{GAYA_TIPE[tipe].ket}</p>
              {galat.tipe && <p className="mt-1 text-[11px] text-rose-600">{galat.tipe}</p>}
            </fieldset>

            <Isian label="Nama loket" value={nama} onChange={setNama} placeholder="Loket 1" galat={galat.nama} autoFocus={!l} bantuan="Nama ini dibacakan dan tampil di layar antrean." />
            <Isian
              label="Kode"
              value={kodeAkhir}
              onChange={(v) => {
                setKodeDisentuh(true);
                setKode(v.toUpperCase().replace(/\s+/g, '-'));
              }}
              placeholder="LOKET-1"
              maxLength={30}
              mono
              galat={galat.code}
              bantuan={l ? undefined : 'Diisi otomatis dari nama; boleh diganti.'}
            />
            <div>
              <Pilihan
                label="Unit/poli"
                value={poliId}
                onChange={setPoliId}
                opsi={[{ value: '', label: 'Tidak terikat unit' }, ...(opsi?.poli ?? []).map((p) => ({ value: String(p.value), label: p.label }))]}
                galat={galat.poliId}
              />
              {!galat.poliId && <p className="mt-1 text-[11px] text-slate-400">Menentukan layar antrean unit mana yang menampilkan panggilan loket ini.</p>}
            </div>
            <div>
              <label htmlFor={idDeskripsi} className="mb-1.5 block text-xs font-semibold text-slate-700">
                Deskripsi <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <textarea
                id={idDeskripsi}
                value={deskripsi}
                onChange={(e) => setDeskripsi(e.target.value)}
                rows={2}
                maxLength={255}
                placeholder="Mis. khusus lansia dan disabilitas."
                className={`${kelasInput} h-auto py-2 leading-relaxed ${galat.deskripsi ? 'border-rose-300' : ''}`}
              />
            </div>
            {l && (
              <button type="button" onClick={ubahStatus} className={`${kelasTombolSekunder} ${aktif ? 'text-rose-600 hover:bg-rose-50' : ''}`}>
                <Power className="h-4 w-4" /> {aktif ? 'Nonaktifkan loket' : 'Aktifkan loket'}
              </button>
            )}
            {galat.status && <p className="text-[11px] text-rose-600">{galat.status}</p>}
          </form>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
          <button type="button" onClick={onTutup} disabled={menyimpan} className={kelasTombolSekunder}>
            {l ? 'Tutup' : 'Batal'}
          </button>
          <button type="submit" form="form-loket" disabled={menyimpan} className={kelasTombolUtama}>
            {menyimpan && <Loader2 className="h-4 w-4 animate-spin" />}
            {l ? 'Simpan perubahan' : 'Tambah loket'}
          </button>
        </div>
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Kartu loket                                                                 */
/* -------------------------------------------------------------------------- */

function KartuLoket({
  l,
  aturUrutan,
  bisaNaik,
  bisaTurun,
  onNaik,
  onTurun,
  onKelola,
}: {
  l: LoketPapan;
  aturUrutan: boolean;
  bisaNaik: boolean;
  bisaTurun: boolean;
  onNaik: () => void;
  onTurun: () => void;
  onKelola: () => void;
}) {
  const aktif = l.status === 'Aktif';
  const isi = (
    <>
      <div className="flex items-start justify-between gap-2 px-4 pt-3.5">
        <span className="font-mono text-[11px] text-slate-400">{l.code}</span>
        {!aktif && <PilAktif aktif={false} />}
      </div>
      <p className={`px-4 pt-1 text-xl font-extrabold leading-tight tracking-tight ${aktif ? 'text-[#0f3d56]' : 'text-slate-400'}`}>{l.nama}</p>
      <div className="flex min-h-9 flex-wrap items-center gap-1.5 px-4 pb-3 pt-2">
        {l.layanan.length > 0 ? (
          l.layanan.map((s) => <HurufLayanan key={s.id} l={s} />)
        ) : l.tipe === 'Ruang Pendaftaran' ? (
          <span className="text-[11px] font-medium text-amber-700">Belum ada layanan antrean</span>
        ) : null}
        {l.poliNama && <span className="ml-1 truncate text-[11px] text-slate-500">{l.poliNama}</span>}
      </div>
      <div className={`mt-auto flex items-center justify-between gap-2 border-t px-4 py-2.5 text-[11px] ${l.dipakaiOleh ? 'border-emerald-100 bg-emerald-50/60' : 'border-slate-100'}`}>
        {l.dipakaiOleh ? (
          <span className="flex min-w-0 items-center gap-1.5 text-emerald-800">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
            <span className="truncate">
              {l.dipakaiOleh.nama}
              {l.dipakaiOleh.sejak && <span className="text-emerald-700/70"> sejak {jam(l.dipakaiOleh.sejak)}</span>}
            </span>
          </span>
        ) : (
          <span className="text-slate-400">{aktif ? 'Kosong' : 'Tidak dipakai'}</span>
        )}
        <span className="shrink-0 tabular-nums text-slate-500">{l.dilayaniHariIni} dilayani</span>
      </div>
    </>
  );

  if (aturUrutan) {
    return (
      <li className="flex flex-col overflow-hidden rounded-xl border border-dashed border-[#009bb8]/50 bg-white">
        {isi}
        <div className="flex border-t border-slate-100">
          <button type="button" onClick={onNaik} disabled={!bisaNaik} aria-label={`Pindahkan ${l.nama} ke atas`} className={`flex flex-1 cursor-pointer items-center justify-center gap-1 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-default disabled:opacity-30 ${kelasFokus}`}>
            <ArrowUp className="h-3.5 w-3.5" /> Sebelumnya
          </button>
          <button type="button" onClick={onTurun} disabled={!bisaTurun} aria-label={`Pindahkan ${l.nama} ke bawah`} className={`flex flex-1 cursor-pointer items-center justify-center gap-1 border-l border-slate-100 py-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-default disabled:opacity-30 ${kelasFokus}`}>
            Sesudahnya <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </li>
    );
  }

  return (
    <li className="flex">
      <button
        type="button"
        onClick={onKelola}
        aria-label={`Kelola ${l.nama}`}
        className={`flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border bg-white text-left transition-colors hover:border-[#009bb8] ${aktif ? 'border-slate-200' : 'border-slate-200 bg-slate-50/60'} ${kelasFokus}`}
      >
        {isi}
      </button>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* Halaman                                                                     */
/* -------------------------------------------------------------------------- */

export default function LoketPelayanan() {
  const [daftar, setDaftar] = useState<LoketPapan[]>([]);
  const [ringkasan, setRingkasan] = useState<RingkasanPapanLoket | null>(null);
  const [opsiLayanan, setOpsiLayanan] = useState<LayananAntrean[]>([]);
  const [opsi, setOpsi] = useState<LoketOptions | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [menyegarkan, setMenyegarkan] = useState(false);

  const [q, setQ] = useState('');
  const kunci = useDebouncedValue(q.trim().toLowerCase());
  const [status, setStatus] = useState<StatusLoket | ''>('');

  const [urutan, setUrutan] = useState<number[] | null>(null); // null = bukan mode atur urutan
  const [menyimpanUrutan, setMenyimpanUrutan] = useState(false);
  const [panel, setPanel] = useState<ModePanel | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const tampilkanError = useCallback((text: string) => setNotice({ type: 'error', text }), []);
  const tutupPanel = useCallback(() => setPanel(null), []);
  const tutupKonfirmasi = useCallback(() => setKonfirmasi(null), []);

  const muat = useCallback(async () => {
    setMenyegarkan(true);
    try {
      const r = await fetchPapanLoket();
      setDaftar(r.data);
      setRingkasan(r.ringkasan);
      setOpsiLayanan(r.opsiLayanan);
      return r.data;
    } catch (e) {
      tampilkanError(pesanError(e, 'Gagal memuat loket.'));
      return null;
    } finally {
      setMemuat(false);
      setMenyegarkan(false);
    }
  }, [tampilkanError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pemuatan awal dari API
    void muat();
    fetchOpsiLoket()
      .then(setOpsi)
      .catch((e: unknown) => tampilkanError(pesanError(e, 'Gagal memuat pilihan unit/poli.')));
  }, [muat, tampilkanError]);

  const perId = useMemo(() => new Map(daftar.map((l) => [l.id, l])), [daftar]);
  const terurut = urutan ? urutan.map((id) => perId.get(id)).filter((x): x is LoketPapan => Boolean(x)) : daftar;

  const kelompok = URUTAN_TIPE.map((tipe) => ({
    tipe,
    loket: terurut.filter(
      (l) => l.tipe === tipe && (urutan !== null || ((!status || l.status === status) && (!kunci || l.nama.toLowerCase().includes(kunci) || l.code.toLowerCase().includes(kunci)))),
    ),
  }));
  const adaFilter = Boolean(kunci || status);
  const kosongSemua = kelompok.every((k) => k.loket.length === 0);

  /** Tukar posisi dua loket bertetangga dalam satu kelompok. */
  const geser = (tipe: TipeLoket, id: number, arah: -1 | 1) =>
    setUrutan((u) => {
      if (!u) return u;
      const sekelompok = u.filter((x) => perId.get(x)?.tipe === tipe);
      const i = sekelompok.indexOf(id);
      const tetangga = sekelompok[i + arah];
      if (tetangga === undefined) return u;
      const b = [...u];
      const ia = b.indexOf(id);
      const ib = b.indexOf(tetangga);
      [b[ia], b[ib]] = [b[ib], b[ia]];
      return b;
    });

  const simpanUrutan = async () => {
    if (!urutan) return;
    setMenyimpanUrutan(true);
    try {
      // Urutan global = kelompok demi kelompok, agar sort_order konsisten dengan tampilan.
      const ids = URUTAN_TIPE.flatMap((t) => urutan.filter((id) => perId.get(id)?.tipe === t));
      await simpanUrutanLoket(ids);
      setUrutan(null);
      setNotice({ type: 'success', text: 'Urutan loket disimpan.' });
      void muat();
    } catch (e) {
      tampilkanError(pesanError(e, 'Gagal menyimpan urutan.'));
    } finally {
      setMenyimpanUrutan(false);
    }
  };

  const setelahSimpan = async (pesan: string, idBaru?: number) => {
    setNotice({ type: 'success', text: pesan });
    await muat();
    // Loket baru: buka drawer-nya agar layanan antrean bisa langsung dipilih.
    if (idBaru) setPanel({ jenis: 'ubah', id: idBaru });
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Ringkasan + aksi */}
        <div className="flex flex-col gap-4 border-b border-slate-100 px-4 py-4 md:px-5 xl:flex-row xl:items-center xl:justify-between">
          <dl className="flex flex-wrap gap-x-6 gap-y-3">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-50" aria-hidden>
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              <div>
                <dd className="text-[15px] font-bold leading-none tabular-nums text-[#0f3d56]">{ringkasan ? `${ringkasan.dipakai}/${ringkasan.aktif}` : '–'}</dd>
                <dt className="mt-1 text-[11px] leading-none text-slate-500">loket aktif sedang dipakai</dt>
              </div>
            </div>
            {URUTAN_TIPE.map((t) => {
              const r = ringkasan?.perTipe[t];
              return (
                <div key={t} className="flex items-center gap-2.5">
                  <UbinTipe tipe={t} />
                  <div>
                    <dd className="text-[15px] font-bold leading-none tabular-nums text-[#0f3d56]">{r ? r.aktif : '–'}</dd>
                    <dt className="mt-1 text-[11px] leading-none text-slate-500">
                      {GAYA_TIPE[t].singkat.toLowerCase()}
                      {r && r.total > r.aktif && <span className="text-slate-400"> (+{r.total - r.aktif} nonaktif)</span>}
                    </dt>
                  </div>
                </div>
              );
            })}
          </dl>
          <div className="flex shrink-0 flex-wrap gap-2">
            {urutan ? (
              <>
                <button type="button" onClick={() => setUrutan(null)} disabled={menyimpanUrutan} className={kelasTombolSekunder}>
                  Batal
                </button>
                <button type="button" onClick={simpanUrutan} disabled={menyimpanUrutan} className={kelasTombolUtama}>
                  {menyimpanUrutan && <Loader2 className="h-4 w-4 animate-spin" />} Simpan urutan
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setUrutan(daftar.map((l) => l.id))} disabled={daftar.length < 2} className={kelasTombolSekunder}>
                  <ArrowUpDown className="h-4 w-4" /> Atur urutan
                </button>
                <button type="button" onClick={() => setPanel({ jenis: 'baru', tipe: 'Ruang Pendaftaran' })} className={kelasTombolUtama}>
                  <Plus className="h-4 w-4" /> Tambah loket
                </button>
              </>
            )}
          </div>
        </div>

        {/* Pencarian + status, atau petunjuk mode urutan */}
        {urutan ? (
          <p className="border-b border-slate-100 bg-[#edf7fc] px-4 py-2.5 text-xs text-[#0f3d56] md:px-5">
            Geser loket dengan tombol Sebelumnya/Sesudahnya. Urutan ini dipakai saat petugas memilih loket dan di layar antrean.
          </p>
        ) : (
          <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center md:px-5">
            <label className="relative block w-full sm:w-72">
              <span className="sr-only">Cari nama atau kode loket</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau kode loket" maxLength={100} className={`${kelasInput} h-9 pl-8 text-xs`} />
            </label>
            <div role="tablist" aria-label="Filter status" className="inline-flex self-start rounded-lg border border-slate-200 p-0.5 sm:self-auto">
              {FILTER_STATUS.map((s) => (
                <button
                  key={s.value || 'semua'}
                  type="button"
                  role="tab"
                  aria-selected={status === s.value}
                  onClick={() => setStatus(s.value)}
                  className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${kelasFokus} ${
                    status === s.value ? 'bg-[#e6f6f9] text-[#00708a]' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void muat()}
              aria-label="Muat ulang"
              title="Muat ulang status petugas"
              className={`ml-auto hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 sm:flex ${kelasFokus}`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${menyegarkan ? 'animate-spin' : ''}`} />
            </button>
          </div>
        )}

        {/* Papan */}
        {memuat ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-xs text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" /> Memuat loket…
          </div>
        ) : daftar.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-[13px] font-semibold text-slate-700">Belum ada loket</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">Pendaftaran butuh minimal satu loket Ruang Pendaftaran yang aktif.</p>
            <button type="button" onClick={() => setPanel({ jenis: 'baru', tipe: 'Ruang Pendaftaran' })} className={`${kelasTombolUtama} mt-4`}>
              <Plus className="h-4 w-4" /> Tambah loket pendaftaran
            </button>
          </div>
        ) : kosongSemua && adaFilter ? (
          <div className="px-6 py-16 text-center">
            <p className="text-[13px] font-semibold text-slate-700">Tidak ada loket yang cocok</p>
            <p className="mt-1 text-xs text-slate-500">Ubah kata kunci atau status.</p>
          </div>
        ) : (
          <div className={`divide-y divide-slate-100 ${menyegarkan ? 'opacity-70 transition-opacity' : ''}`}>
            {kelompok
              .filter((k) => k.loket.length > 0 || (!adaFilter && urutan === null))
              .map(({ tipe, loket }) => (
                <section key={tipe} aria-labelledby={`kelompok-${tipe}`} className="px-4 py-4 md:px-5">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 id={`kelompok-${tipe}`} className="flex items-center gap-2 text-[13px] font-bold text-[#0f3d56]">
                      <UbinTipe tipe={tipe} /> {tipe}
                      <span className="font-medium tabular-nums text-slate-400">{loket.length}</span>
                    </h2>
                    {urutan === null && (
                      <button
                        type="button"
                        onClick={() => setPanel({ jenis: 'baru', tipe })}
                        className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#00859e] hover:bg-[#edf7fc] ${kelasFokus}`}
                      >
                        <Plus className="h-3.5 w-3.5" /> Tambah
                      </button>
                    )}
                  </div>
                  {loket.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-center text-[11px] text-slate-400">Belum ada loket di {GAYA_TIPE[tipe].singkat.toLowerCase()}.</p>
                  ) : (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                      {loket.map((l, i) => (
                        <KartuLoket
                          key={l.id}
                          l={l}
                          aturUrutan={urutan !== null}
                          bisaNaik={i > 0}
                          bisaTurun={i < loket.length - 1}
                          onNaik={() => geser(tipe, l.id, -1)}
                          onTurun={() => geser(tipe, l.id, 1)}
                          onKelola={() => setPanel({ jenis: 'ubah', id: l.id })}
                        />
                      ))}
                    </ul>
                  )}
                </section>
              ))}
          </div>
        )}
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-slate-400">
        Loket tidak dihapus agar riwayat panggilan tetap utuh, cukup dinonaktifkan. Minimal satu loket Ruang Pendaftaran harus tetap aktif.
      </p>

      {panel && (
        <PanelLoket
          key={panel.jenis === 'ubah' ? `u-${panel.id}-${perId.get(panel.id)?.layanan.map((x) => x.id).join('.')}` : `b-${panel.tipe}`}
          mode={panel}
          daftar={daftar}
          opsi={opsi}
          opsiLayanan={opsiLayanan}
          onTutup={tutupPanel}
          onTersimpan={(pesan, idBaru) => void setelahSimpan(pesan, idBaru)}
          minta={setKonfirmasi}
        />
      )}
      {konfirmasi && <DialogKonfirmasi k={konfirmasi} onTutup={tutupKonfirmasi} onGalat={tampilkanError} />}
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
