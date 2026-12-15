'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import {
  BedDouble,
  Building2,
  Download,
  FileSpreadsheet,
  FlaskConical,
  Loader2,
  Plus,
  Power,
  RefreshCw,
  Search,
  Shapes,
  Stethoscope,
  Upload,
  X,
} from 'lucide-react';
import type {
  JenisUnit,
  KeterkaitanUnitPoli,
  RingkasanUnitPoli,
  StatusUnit,
  UnitPoliItem,
  UnitPoliOptions,
} from '@/types/domain/unitPoli';
import { Notice, type NoticeState } from '@/features/data-master/farmasi/components/Notice';
import { kelasMemuatUlang, useDebouncedValue, useServerList } from '@/features/data-master/farmasi/components/useServerList';
import {
  eksporUnitPoli,
  errorField,
  fetchKeterkaitan,
  fetchOpsiUnitPoli,
  fetchUnitPoli,
  imporUnitPoli,
  pesanError,
  simpanUnitPoli,
  ubahStatusUnitPoli,
  type PayloadUnitPoli,
} from '../services/unitPoliApi';
import { DialogKonfirmasi, Isian, kelasFokus, kelasInput, kelasTombolSekunder, kelasTombolUtama, Paginasi, Pilihan, type Konfirmasi } from '../../shared/ui';
import { bacaCsv, KOLOM_UNIT_POLI, MAKS_BARIS_IMPOR, templateUnitPoli, unduhBlob } from '../services/csvUnitPoli';

/* =============================================================================
   Konstanta & gaya (sama dengan halaman Manajemen Perangkat)
   ============================================================================= */


const URUTAN_JENIS: JenisUnit[] = ['Poli', 'Penunjang', 'Rawat Inap', 'Administrasi', 'Lainnya'];

/** Satu warna per jenis: dari tinta gelap ke abu, dipakai di bar komposisi dan ubin ikon. */
const GAYA_JENIS: Record<JenisUnit, { ikon: React.ElementType; batang: string; ubin: string; ket: string }> = {
  Poli: { ikon: Stethoscope, batang: 'bg-[#0f3d56]', ubin: 'border-[#cdeaf1] bg-[#edf7fc] text-[#0f3d56]', ket: 'Rawat jalan, menerima kunjungan pasien' },
  Penunjang: { ikon: FlaskConical, batang: 'bg-[#009bb8]', ubin: 'border-[#bfe6ee] bg-[#e6f6f9] text-[#00708a]', ket: 'Laboratorium, radiologi, farmasi' },
  'Rawat Inap': { ikon: BedDouble, batang: 'bg-[#6cc3d5]', ubin: 'border-[#cdeaf1] bg-[#f2fafc] text-[#2a8aa0]', ket: 'Bangsal dan kamar perawatan' },
  Administrasi: { ikon: Building2, batang: 'bg-slate-400', ubin: 'border-slate-200 bg-slate-50 text-slate-600', ket: 'Pendaftaran, keuangan, manajemen' },
  Lainnya: { ikon: Shapes, batang: 'bg-slate-300', ubin: 'border-slate-200 bg-slate-50 text-slate-500', ket: 'Unit di luar kelompok di atas' },
};

const KOSONG: PayloadUnitPoli = { kode: '', nama: '', jenis: 'Poli', fasyankesId: null, deskripsi: '', untukAntrean: true };

/** Saran kode dari nama: "Poli Anak & Remaja" -> "POLI-ANAK-REMAJA" (maks. 20). */
const saranKode = (nama: string) =>
  nama
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 20)
    .replace(/-+$/, '');

/* =============================================================================
   Komponen kecil
   ============================================================================= */

function PilStatus({ status }: { status: StatusUnit }) {
  const aktif = status === 'Aktif';
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${
        aktif ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${aktif ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden />
      {status}
    </span>
  );
}

function UbinJenis({ jenis, redup = false }: { jenis: JenisUnit; redup?: boolean }) {
  const g = GAYA_JENIS[jenis];
  const Ikon = g.ikon;
  return (
    <span
      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${redup ? 'border-slate-200 bg-slate-50 text-slate-400' : g.ubin}`}
      aria-hidden
    >
      <Ikon className="h-4 w-4" />
    </span>
  );
}

function SaklarAntrean({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-slate-200 px-3 py-2.5">
      <button
        type="button"
        role="switch"
        aria-checked={value}
        aria-label="Tampilkan di pilihan antrean dan layar"
        onClick={() => onChange(!value)}
        className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${kelasFokus} ${
          value ? 'bg-[#009bb8]' : 'bg-slate-300'
        }`}
      >
        <span className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform ${value ? 'translate-x-6' : 'translate-x-1'}`} />
      </button>
      <div>
        <p className="text-xs font-semibold text-slate-700">Tampil di antrean</p>
        <p className="text-[11px] leading-relaxed text-slate-500">Unit bisa dipilih sebagai tujuan loket dan layar antrean.</p>
      </div>
    </div>
  );
}

/* =============================================================================
   Form unit (dipakai untuk tambah dan ubah)
   ============================================================================= */

function FormUnit({
  awal,
  opsi,
  id,
  onBatal,
  onTersimpan,
  ringkas = false,
}: {
  awal: PayloadUnitPoli;
  opsi: UnitPoliOptions | null;
  id: number | null;
  onBatal?: () => void;
  onTersimpan: (u: UnitPoliItem) => void;
  ringkas?: boolean;
}) {
  const [form, setForm] = useState<PayloadUnitPoli>(awal);
  const [kodeManual, setKodeManual] = useState(id !== null);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [simpan, setSimpan] = useState(false);
  const berubah = JSON.stringify(form) !== JSON.stringify(awal);

  const ubahNama = (nama: string) => setForm((f) => ({ ...f, nama, kode: kodeManual ? f.kode : saranKode(nama) }));

  const kirim = async (e: React.FormEvent) => {
    e.preventDefault();
    const g: Record<string, string> = {};
    if (form.nama.trim().length < 2) g.nama = 'Nama minimal 2 karakter.';
    if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(form.kode.trim().toUpperCase())) g.kode = 'Kode 2–20 karakter: huruf, angka, atau tanda hubung.';
    if (Object.keys(g).length) {
      setGalat(g);
      return;
    }
    setSimpan(true);
    setGalat({});
    try {
      const u = await simpanUnitPoli(id, { ...form, kode: form.kode.trim().toUpperCase(), nama: form.nama.trim(), deskripsi: form.deskripsi.trim() });
      onTersimpan(u);
    } catch (err) {
      const f = errorField(err);
      setGalat(Object.keys(f).length ? f : { umum: pesanError(err, 'Gagal menyimpan unit.') });
    } finally {
      setSimpan(false);
    }
  };

  const opsiFasyankes = [{ value: '', label: 'Tidak ditentukan' }, ...(opsi?.fasyankes ?? [])];

  return (
    <form onSubmit={kirim} noValidate className="space-y-3">
      <div className={`grid gap-3 ${ringkas ? '' : 'md:grid-cols-[1.4fr_1fr_1fr]'}`}>
        <Isian label="Nama unit / poli" value={form.nama} onChange={ubahNama} placeholder="Contoh: Poli Anak" galat={galat.nama} autoFocus={!ringkas} />
        <Isian
          label="Kode"
          value={form.kode}
          onChange={(v) => {
            setKodeManual(true);
            setForm({ ...form, kode: v.toUpperCase() });
          }}
          placeholder="POLI-ANAK"
          maxLength={20}
          mono
          galat={galat.kode}
          bantuan={kodeManual ? undefined : 'Dibuat dari nama, bisa diganti.'}
        />
        <Pilihan label="Jenis" value={form.jenis} onChange={(v) => setForm({ ...form, jenis: v })} opsi={URUTAN_JENIS.map((j) => ({ value: j, label: j }))} galat={galat.jenis} />
      </div>
      <div className={`grid gap-3 ${ringkas ? '' : 'md:grid-cols-[1.4fr_2fr]'}`}>
        <Pilihan label="Fasyankes" value={form.fasyankesId ?? ''} onChange={(v) => setForm({ ...form, fasyankesId: v || null })} opsi={opsiFasyankes} galat={galat.fasyankesId} />
        <div>
          <label htmlFor={`desk-${id ?? 'baru'}`} className="mb-1.5 block text-xs font-semibold text-slate-700">
            Deskripsi <span className="font-normal text-slate-400">(opsional)</span>
          </label>
          <input
            id={`desk-${id ?? 'baru'}`}
            value={form.deskripsi}
            onChange={(e) => setForm({ ...form, deskripsi: e.target.value })}
            maxLength={255}
            placeholder="Layanan yang diberikan unit ini"
            className={kelasInput}
          />
          {galat.deskripsi && <p className="mt-1 text-[11px] text-rose-600">{galat.deskripsi}</p>}
        </div>
      </div>
      <SaklarAntrean value={form.untukAntrean} onChange={(v) => setForm({ ...form, untukAntrean: v })} />
      {(galat.umum || galat.status) && <p className="text-[11px] text-rose-600">{galat.umum ?? galat.status}</p>}
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {onBatal && (
          <button type="button" onClick={onBatal} className={kelasTombolSekunder}>
            Batal
          </button>
        )}
        <button type="submit" disabled={simpan || (id !== null && !berubah)} className={kelasTombolUtama}>
          {simpan ? <Loader2 className="h-4 w-4 animate-spin" /> : id === null ? <Plus className="h-4 w-4" /> : null}
          {id === null ? 'Tambah unit' : 'Simpan perubahan'}
        </button>
      </div>
    </form>
  );
}

/* =============================================================================
   Panel kelola (drawer kanan): ubah data + keterkaitan + status
   ============================================================================= */

function DaftarKait({
  judul,
  jumlah,
  kosong,
  tautan,
  children,
}: {
  judul: string;
  jumlah: number;
  kosong: string;
  tautan?: { href: string; label: string };
  children: React.ReactNode;
}) {
  return (
    <section className="py-3">
      <div className="mb-1.5 flex items-baseline justify-between gap-2">
        <h3 className="text-xs font-semibold text-slate-700">
          {judul} <span className="ml-1 tabular-nums text-slate-400">{jumlah}</span>
        </h3>
        {tautan && (
          <Link href={tautan.href} className={`rounded text-[11px] font-semibold text-[#00859e] hover:underline ${kelasFokus}`}>
            {tautan.label}
          </Link>
        )}
      </div>
      {jumlah === 0 ? <p className="text-[11px] text-slate-400">{kosong}</p> : <ul className="space-y-1">{children}</ul>}
    </section>
  );
}

function PanelKelola({
  u,
  opsi,
  onTutup,
  onTersimpan,
  minta,
}: {
  u: UnitPoliItem;
  opsi: UnitPoliOptions | null;
  onTutup: () => void;
  onTersimpan: (u: UnitPoliItem, pesan: string) => void;
  minta: (k: Konfirmasi) => void;
}) {
  const idJudul = useId();
  const [kait, setKait] = useState<KeterkaitanUnitPoli | null>(null);
  const [galatKait, setGalatKait] = useState<string | null>(null);
  const aktif = u.status === 'Aktif';

  useEffect(() => {
    let batal = false;
    fetchKeterkaitan(u.id)
      .then((k) => !batal && setKait(k))
      .catch((e: unknown) => !batal && setGalatKait(pesanError(e, 'Gagal memuat data terkait.')));
    return () => {
      batal = true;
    };
  }, [u.id]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup]);

  const dokterAktif = kait?.dokter.filter((d) => d.aktif).length ?? 0;

  const ubahStatus = () =>
    minta({
      judul: aktif ? `Nonaktifkan ${u.nama}?` : `Aktifkan kembali ${u.nama}?`,
      bahaya: aktif,
      label: aktif ? 'Nonaktifkan' : 'Aktifkan',
      isi: aktif ? (
        <>
          <p>Unit tidak bisa dipilih lagi untuk kunjungan, jadwal, dan antrean baru. Riwayat kunjungan tetap tersimpan.</p>
          {dokterAktif > 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
              Masih ada {dokterAktif} dokter aktif di unit ini. Nonaktifkan atau pindahkan dokternya di SDMK terlebih dahulu.
            </p>
          )}
        </>
      ) : (
        <p>Unit bisa dipilih lagi untuk kunjungan, jadwal, dan antrean.</p>
      ),
      jalankan: async () => {
        const baru = await ubahStatusUnitPoli(u.id, aktif ? 'Nonaktif' : 'Aktif');
        onTersimpan(baru, aktif ? `${u.nama} dinonaktifkan.` : `${u.nama} diaktifkan kembali.`);
      },
    });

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
          <UbinJenis jenis={u.jenis} redup={!aktif} />
          <div className="min-w-0 flex-1">
            <h2 id={idJudul} className="truncate text-[15px] font-bold text-[#0f3d56]">
              {u.nama}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <PilStatus status={u.status} />
              <span className="font-mono">{u.kode}</span>
              <span>{u.jenis}</span>
            </div>
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 ${kelasFokus}`}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className="mx-5 my-4 rounded-xl border border-slate-200 p-4">
            <p className="mb-3 text-xs font-bold text-[#0f3d56]">Data unit</p>
            <FormUnit
              key={JSON.stringify(u)}
              ringkas
              id={u.id}
              opsi={opsi}
              awal={{ kode: u.kode, nama: u.nama, jenis: u.jenis, fasyankesId: u.fasyankesId, deskripsi: u.deskripsi ?? '', untukAntrean: u.untukAntrean }}
              onTersimpan={(baru) => onTersimpan(baru, `Perubahan ${baru.nama} disimpan.`)}
            />
          </div>

          <div className="mx-5 mb-4">
            <p className="text-xs font-bold text-[#0f3d56]">Terhubung dengan</p>
            <p className="mt-0.5 text-[11px] text-slate-500">Data lain yang memakai unit ini. Ubah dari menu masing-masing.</p>
            {galatKait ? (
              <p className="mt-3 text-[11px] text-rose-600">{galatKait}</p>
            ) : !kait ? (
              <p className="mt-3 flex items-center gap-2 text-[11px] text-slate-500" role="status">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#009bb8]" /> Memuat…
              </p>
            ) : (
              <div className="mt-1 divide-y divide-slate-100 text-xs">
                <DaftarKait judul="Dokter" jumlah={kait.dokter.length} kosong="Belum ada dokter di unit ini." tautan={{ href: '/sdmk', label: 'Buka SDMK' }}>
                  {kait.dokter.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-2">
                      <span className={d.aktif ? 'text-slate-700' : 'text-slate-400 line-through'}>{d.nama}</span>
                      {!d.aktif && <span className="text-[11px] text-slate-400">Nonaktif</span>}
                    </li>
                  ))}
                </DaftarKait>
                <DaftarKait judul="Tenaga kesehatan ditempatkan" jumlah={kait.penempatan.length} kosong="Belum ada penempatan aktif.">
                  {kait.penempatan.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2">
                      <span className="text-slate-700">{p.nama}</span>
                      <span className="shrink-0 text-[11px] text-slate-500">{p.jabatan ?? p.peran}</span>
                    </li>
                  ))}
                </DaftarKait>
                <DaftarKait judul="Loket" jumlah={kait.loket.length} kosong="Belum ada loket untuk unit ini." tautan={{ href: '/organisasi-loket-pelayanan', label: 'Buka loket' }}>
                  {kait.loket.map((l) => (
                    <li key={l.id} className={l.aktif ? 'text-slate-700' : 'text-slate-400'}>
                      {l.nama}
                      {!l.aktif && <span className="ml-2 text-[11px]">Nonaktif</span>}
                    </li>
                  ))}
                </DaftarKait>
                <DaftarKait
                  judul="Lokasi pelayanan"
                  jumlah={kait.lokasi.length}
                  kosong="Belum ada ruang yang ditautkan."
                  tautan={{ href: '/organisasi-lokasi-pelayanan', label: 'Buka lokasi' }}
                >
                  {kait.lokasi.map((l) => (
                    <li key={l.id} className={l.aktif ? 'text-slate-700' : 'text-slate-400'}>
                      {l.nama}
                      {l.kode && <span className="ml-2 font-mono text-[11px] text-slate-400">{l.kode}</span>}
                    </li>
                  ))}
                </DaftarKait>
                <div className="flex items-baseline justify-between py-3">
                  <span className="font-semibold text-slate-700">Akun staf dengan unit kerja ini</span>
                  <span className="tabular-nums text-slate-600">{kait.akunStaf}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-slate-100 px-5 py-4">
          <button
            type="button"
            onClick={ubahStatus}
            className={
              aktif
                ? 'inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 sm:text-[13px]'
                : `${kelasTombolSekunder} w-full`
            }
          >
            <Power className="h-4 w-4" /> {aktif ? 'Nonaktifkan unit' : 'Aktifkan kembali'}
          </button>
          <p className="mt-2 text-center text-[11px] text-slate-400">Unit tidak dihapus karena dirujuk kunjungan, jadwal, dan penempatan.</p>
        </div>
      </aside>
    </div>
  );
}

/* =============================================================================
   Komposisi jenis: satu batang proporsional yang sekaligus filter jenis
   ============================================================================= */

function KomposisiJenis({
  ringkasan,
  jenis,
  onPilih,
}: {
  ringkasan: RingkasanUnitPoli | null;
  jenis: JenisUnit | '';
  onPilih: (j: JenisUnit | '') => void;
}) {
  const per = ringkasan?.perJenis;
  const total = ringkasan?.total ?? 0;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13px] text-slate-600">
          <strong className="text-xl font-bold tabular-nums text-[#0f3d56]">{total}</strong> unit terdaftar,{' '}
          <span className="tabular-nums">{ringkasan?.aktif ?? 0}</span> aktif
        </p>
        {jenis && (
          <button type="button" onClick={() => onPilih('')} className={`cursor-pointer rounded text-[11px] font-semibold text-[#00859e] hover:underline ${kelasFokus}`}>
            Tampilkan semua jenis
          </button>
        )}
      </div>

      <div className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        {per &&
          total > 0 &&
          URUTAN_JENIS.filter((j) => per[j].total > 0).map((j) => (
            <span
              key={j}
              className={`h-full transition-opacity ${GAYA_JENIS[j].batang} ${jenis && jenis !== j ? 'opacity-25' : ''}`}
              style={{ width: `${(per[j].total / total) * 100}%` }}
            />
          ))}
      </div>

      <div role="tablist" aria-label="Filter jenis unit" className="-mx-1 flex flex-wrap gap-1 px-1">
        {URUTAN_JENIS.map((j) => {
          const dipilih = jenis === j;
          const n = per?.[j].total ?? 0;
          return (
            <button
              key={j}
              type="button"
              role="tab"
              aria-selected={dipilih}
              title={GAYA_JENIS[j].ket}
              onClick={() => onPilih(dipilih ? '' : j)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${kelasFokus} ${
                dipilih ? 'bg-[#0f3d56] text-white' : n === 0 ? 'text-slate-400 hover:bg-slate-50' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${GAYA_JENIS[j].batang}`} aria-hidden />
              {j}
              <span className={`tabular-nums ${dipilih ? 'text-white/70' : 'text-slate-400'}`}>{n}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* =============================================================================
   Halaman
   ============================================================================= */

const FILTER_STATUS: { value: StatusUnit | ''; label: string }[] = [
  { value: '', label: 'Semua' },
  { value: 'Aktif', label: 'Aktif' },
  { value: 'Nonaktif', label: 'Nonaktif' },
];

export default function TabUnit() {
  const [opsi, setOpsi] = useState<UnitPoliOptions | null>(null);
  const [ringkasan, setRingkasan] = useState<RingkasanUnitPoli | null>(null);

  const [q, setQ] = useState('');
  const [status, setStatus] = useState<StatusUnit | ''>('');
  const [jenis, setJenis] = useState<JenisUnit | ''>('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const cari = useDebouncedValue(q.trim());

  const [tambah, setTambah] = useState(false);
  const [kelola, setKelola] = useState<UnitPoliItem | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [proses, setProses] = useState<'ekspor' | 'impor' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const tampilkanError = useCallback((text: string) => setNotice({ type: 'error', text }), []);
  const tutupKelola = useCallback(() => setKelola(null), []);
  const tutupKonfirmasi = useCallback(() => setKonfirmasi(null), []);

  useEffect(() => {
    fetchOpsiUnitPoli()
      .then(setOpsi)
      .catch((e: unknown) => tampilkanError(pesanError(e, 'Gagal memuat pilihan fasyankes.')));
  }, [tampilkanError]);

  const list = useServerList(
    async () => {
      const r = await fetchUnitPoli({ search: cari, status, jenis, page, perPage: limit });
      setRingkasan(r.ringkasan);
      return r;
    },
    JSON.stringify([cari, status, jenis, page, limit]),
    tampilkanError,
  );

  const setelahSimpan = (u: UnitPoliItem, pesan: string) => {
    setNotice({ type: 'success', text: pesan });
    setKelola((k) => (k && k.id === u.id ? u : k));
    list.reload();
  };

  const ekspor = async () => {
    setProses('ekspor');
    try {
      const blob = await eksporUnitPoli({ search: cari, status, jenis });
      unduhBlob(`unit-poli-${new Date().toISOString().slice(0, 10)}.csv`, blob);
    } catch (e) {
      tampilkanError(pesanError(e, 'Gagal mengekspor data.'));
    } finally {
      setProses(null);
    }
  };

  const impor = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const { rows, headerValid } = bacaCsv(await file.text(), KOLOM_UNIT_POLI, ['kode', 'nama']);
    if (!headerValid) {
      tampilkanError('Kolom kode dan nama tidak ditemukan. Unduh template lalu isi sesuai kolomnya.');
      return;
    }
    if (rows.length === 0) {
      tampilkanError('File tidak berisi baris data.');
      return;
    }
    if (rows.length > MAKS_BARIS_IMPOR) {
      tampilkanError(`File berisi ${rows.length} baris. Maksimal ${MAKS_BARIS_IMPOR} baris per impor; pecah menjadi beberapa file.`);
      return;
    }
    setProses('impor');
    setNotice({ type: 'info', text: `Mengimpor ${rows.length} baris…` });
    try {
      const h = await imporUnitPoli(rows);
      setNotice({
        type: h.gagal.length ? 'error' : 'success',
        text: `Impor selesai: ${h.dibuat} unit baru, ${h.diubah} diperbarui, ${h.gagal.length} gagal.`,
        detail: h.gagal.slice(0, 20).map((g) => `Baris ${g.baris}${g.kode ? ` (${g.kode})` : ''}: ${g.pesan}`),
      });
      list.reload();
    } catch (err) {
      tampilkanError(pesanError(err, 'Gagal mengimpor file.'));
    } finally {
      setProses(null);
    }
  };

  const adaFilter = Boolean(cari || status || jenis);

  return (
    <div className="flex flex-col gap-4">
      {tambah && (
        <section className="rounded-xl border border-[#cdeaf1] bg-white p-4 md:p-5">
          <div className="mb-4 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-bold text-[#0f3d56]">Unit baru</h2>
              <p className="mt-0.5 text-xs text-slate-500">Unit langsung aktif dan bisa dipilih di pendaftaran, jadwal, dan SDMK.</p>
            </div>
            <button type="button" onClick={() => setTambah(false)} aria-label="Tutup form" className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 ${kelasFokus}`}>
              <X className="h-4 w-4" />
            </button>
          </div>
          <FormUnit
            awal={KOSONG}
            opsi={opsi}
            id={null}
            onBatal={() => setTambah(false)}
            onTersimpan={(u) => {
              setTambah(false);
              setelahSimpan(u, `${u.nama} ditambahkan.`);
            }}
          />
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Komposisi jenis + aksi */}
        <div className="flex flex-col gap-4 border-b border-slate-100 px-4 py-4 md:px-5 xl:flex-row xl:items-start xl:justify-between">
          <div className="min-w-0 xl:max-w-2xl xl:flex-1">
            <KomposisiJenis
              ringkasan={ringkasan}
              jenis={jenis}
              onPilih={(j) => {
                setJenis(j);
                setPage(1);
              }}
            />
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={() => unduhBlob('template-unit-poli.csv', templateUnitPoli())} className={kelasTombolSekunder}>
              <FileSpreadsheet className="h-4 w-4" /> Template
            </button>
            <button type="button" onClick={ekspor} disabled={proses !== null} className={kelasTombolSekunder}>
              {proses === 'ekspor' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Ekspor
            </button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={impor} className="hidden" />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={proses !== null} className={kelasTombolSekunder}>
              {proses === 'impor' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Impor
            </button>
            <button type="button" onClick={() => setTambah(true)} disabled={tambah} className={kelasTombolUtama}>
              <Plus className="h-4 w-4" /> Tambah unit
            </button>
          </div>
        </div>

        {/* Pencarian + status */}
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center md:px-5">
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Cari nama atau kode unit</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama atau kode unit"
              maxLength={100}
              className={`${kelasInput} h-9 pl-8 text-xs`}
            />
          </label>
          <div role="tablist" aria-label="Filter status" className="inline-flex rounded-lg border border-slate-200 p-0.5">
            {FILTER_STATUS.map((s) => (
              <button
                key={s.value || 'semua'}
                type="button"
                role="tab"
                aria-selected={status === s.value}
                onClick={() => {
                  setStatus(s.value);
                  setPage(1);
                }}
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
            <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" /> Memuat unit…
          </div>
        ) : list.items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            {adaFilter ? (
              <>
                <p className="text-[13px] font-semibold text-slate-700">Tidak ada unit yang cocok</p>
                <p className="mt-1 text-xs text-slate-500">Ubah kata kunci, jenis, atau status.</p>
              </>
            ) : (
              <>
                <p className="text-[13px] font-semibold text-slate-700">Belum ada unit atau poli</p>
                <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">Tambahkan poli dan unit penunjang klinik, atau impor sekaligus dari file CSV.</p>
                <button type="button" onClick={() => setTambah(true)} className={`${kelasTombolUtama} mt-4`}>
                  <Plus className="h-4 w-4" /> Tambah unit
                </button>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70">
                  <tr className="text-[11px] font-semibold text-slate-500">
                    <th scope="col" className="py-3 pl-4 pr-3 md:pl-5">Unit / poli</th>
                    <th scope="col" className="px-3 py-3">Deskripsi</th>
                    <th scope="col" className="px-3 py-3">Fasyankes</th>
                    <th scope="col" className="px-3 py-3">Antrean</th>
                    <th scope="col" className="px-3 py-3">Status</th>
                    <th scope="col" className="py-3 pl-3 pr-4 text-right md:pr-5">
                      <span className="sr-only">Aksi</span>
                    </th>
                  </tr>
                </thead>
                <tbody className={`divide-y divide-slate-100${kelasMemuatUlang(list.refreshing)}`}>
                  {list.items.map((u) => {
                    const aktif = u.status === 'Aktif';
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/60">
                        <td className="py-3 pl-4 pr-3 md:pl-5">
                          <div className="flex items-center gap-3">
                            <UbinJenis jenis={u.jenis} redup={!aktif} />
                            <div className="min-w-0">
                              <p className={`truncate font-semibold ${aktif ? 'text-slate-800' : 'text-slate-500'}`}>{u.nama}</p>
                              <p className="truncate text-[11px] text-slate-500">
                                {u.jenis}
                                <span className="ml-1.5 font-mono text-slate-400">{u.kode}</span>
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="max-w-[280px] px-3 py-3 text-slate-600">
                          <p className="line-clamp-2">{u.deskripsi || <span className="text-slate-400">—</span>}</p>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{u.fasyankesNama ?? <span className="text-slate-400">—</span>}</td>
                        <td className="whitespace-nowrap px-3 py-3">
                          {u.untukAntrean ? <span className="text-slate-700">Tampil</span> : <span className="text-slate-400">Tidak tampil</span>}
                        </td>
                        <td className="px-3 py-3">
                          <PilStatus status={u.status} />
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right md:pr-5">
                          <button
                            type="button"
                            onClick={() => setKelola(u)}
                            className={`cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0f3d56] hover:border-[#009bb8] hover:text-[#00859e] ${kelasFokus}`}
                          >
                            Kelola
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Paginasi
              satuan="unit"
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
        Unit dan poli dipakai pendaftaran, jadwal dokter, SDMK, loket, dan layar antrean. Unit tidak bisa dihapus; nonaktifkan bila tidak dipakai lagi.
      </p>

      {kelola && <PanelKelola u={kelola} opsi={opsi} onTutup={tutupKelola} onTersimpan={setelahSimpan} minta={setKonfirmasi} />}
      {konfirmasi && <DialogKonfirmasi k={konfirmasi} onTutup={tutupKonfirmasi} onGalat={tampilkanError} />}
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
