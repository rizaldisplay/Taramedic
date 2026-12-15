'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Building2,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  DoorOpen,
  Download,
  FileSpreadsheet,
  Layers,
  Loader2,
  MapPin,
  Plus,
  Power,
  RefreshCw,
  Search,
  Stethoscope,
  Upload,
  X,
} from 'lucide-react';
import type { KeterkaitanLokasi, LokasiItem, LokasiOptions, RingkasanLokasi, StatusLokasi, TipeLokasi } from '@/types/domain/lokasiPelayanan';
import { Notice, type NoticeState } from '@/features/data-master/farmasi/components/Notice';
import { useDebouncedValue } from '@/features/data-master/farmasi/components/useServerList';
import {
  eksporLokasi,
  errorField,
  fetchKeterkaitanLokasi,
  fetchOpsiLokasi,
  fetchPohonLokasi,
  imporLokasi,
  pesanError,
  simpanLokasi,
  ubahStatusLokasi,
  type PayloadLokasi,
} from '../services/lokasiPelayananApi';
import { bacaCsv, KOLOM_LOKASI, MAKS_BARIS_IMPOR, templateLokasi, unduhBlob } from '../services/csvLokasiPelayanan';
import { DialogKonfirmasi, Isian, kelasFokus, kelasInput, kelasTombolSekunder, kelasTombolUtama, PilAktif, Pilihan, type Konfirmasi } from '../../shared/ui';

/* =============================================================================
 * Lokasi Pelayanan = tempat fisik (Gedung › Lantai › Ruang). Ditampilkan sebagai denah berjenjang,
 * bukan tabel datar, karena hubungan induk–turunan adalah inti datanya. Pola lain (drawer Kelola,
 * dialog konfirmasi, CSV) sama dengan Unit & Poli.
 * ========================================================================== */

const URUTAN_TIPE: TipeLokasi[] = ['Gedung', 'Lantai', 'Ruang', 'Area Lainnya'];

const GAYA_TIPE: Record<TipeLokasi, { ikon: React.ElementType; ubin: string; satuan: string; ket: string }> = {
  Gedung: { ikon: Building2, ubin: 'bg-[#0f3d56] text-white', satuan: 'gedung', ket: 'Bangunan. Hanya pengelompokan, tidak dipilih saat kunjungan.' },
  Lantai: { ikon: Layers, ubin: 'bg-[#e6f6f9] text-[#00708a]', satuan: 'lantai', ket: 'Lantai di dalam gedung. Hanya pengelompokan.' },
  Ruang: { ikon: DoorOpen, ubin: 'bg-emerald-50 text-emerald-700', satuan: 'ruang', ket: 'Tempat pasien dilayani. Bisa dikaitkan ke satu unit/poli.' },
  'Area Lainnya': { ikon: MapPin, ubin: 'bg-amber-50 text-amber-700', satuan: 'area', ket: 'Area di luar ruang, mis. lobi, ruang tunggu, parkir.' },
};

/** Tipe yang biasanya dipakai untuk turunan baru. */
const TIPE_ANAK: Record<TipeLokasi, TipeLokasi> = { Gedung: 'Lantai', Lantai: 'Ruang', Ruang: 'Ruang', 'Area Lainnya': 'Ruang' };

const FILTER_STATUS: { value: StatusLokasi | ''; label: string }[] = [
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

const urutNama = (a: LokasiItem, b: LokasiItem) => a.nama.localeCompare(b.nama, 'id', { numeric: true, sensitivity: 'base' });

/* -------------------------------------------------------------------------- */
/* Pohon                                                                       */
/* -------------------------------------------------------------------------- */

interface Simpul {
  item: LokasiItem;
  anak: Simpul[];
}

function susunPohon(items: LokasiItem[]) {
  const peta = new Map<number, Simpul>();
  items.forEach((item) => peta.set(item.id, { item, anak: [] }));
  const akar: Simpul[] = [];
  [...items].sort(urutNama).forEach((item) => {
    const s = peta.get(item.id)!;
    const induk = item.indukId ? peta.get(Number(item.indukId)) : undefined;
    // Induk yang tidak ada (data rusak) atau siklus → tampil di tingkat teratas.
    if (induk && induk !== s) induk.anak.push(s);
    else akar.push(s);
  });
  return { akar, peta };
}

/** Id seluruh turunan sebuah simpul. */
function idTurunan(s: Simpul, hasil = new Set<number>()): Set<number> {
  for (const a of s.anak) {
    if (hasil.has(a.item.id)) continue;
    hasil.add(a.item.id);
    idTurunan(a, hasil);
  }
  return hasil;
}

/** Jumlah turunan per tipe, mis. "2 lantai, 12 ruang". */
function ringkasTurunan(s: Simpul): string {
  const n: Partial<Record<TipeLokasi, number>> = {};
  const jalan = (x: Simpul, lihat: Set<number>) =>
    x.anak.forEach((a) => {
      if (lihat.has(a.item.id)) return;
      lihat.add(a.item.id);
      n[a.item.tipe] = (n[a.item.tipe] ?? 0) + 1;
      jalan(a, lihat);
    });
  jalan(s, new Set());
  return URUTAN_TIPE.filter((t) => n[t])
    .map((t) => `${n[t]} ${GAYA_TIPE[t].satuan}`)
    .join(', ');
}

/** "Gedung Utama › Lantai 1" untuk sebuah lokasi (tanpa dirinya). */
function jalurInduk(item: LokasiItem, peta: Map<number, Simpul>): string {
  const bagian: string[] = [];
  const lihat = new Set<number>([item.id]);
  let id = item.indukId ? Number(item.indukId) : null;
  while (id && !lihat.has(id)) {
    lihat.add(id);
    const s = peta.get(id);
    if (!s) break;
    bagian.unshift(s.item.nama);
    id = s.item.indukId ? Number(s.item.indukId) : null;
  }
  return bagian.join(' › ');
}

function Sorot({ teks, kunci }: { teks: string; kunci: string }) {
  if (!kunci) return <>{teks}</>;
  const i = teks.toLowerCase().indexOf(kunci.toLowerCase());
  if (i < 0) return <>{teks}</>;
  return (
    <>
      {teks.slice(0, i)}
      <mark className="rounded-sm bg-[#cdeaf1] px-0.5 text-inherit">{teks.slice(i, i + kunci.length)}</mark>
      {teks.slice(i + kunci.length)}
    </>
  );
}

function UbinTipe({ tipe, redup = false, besar = false }: { tipe: TipeLokasi; redup?: boolean; besar?: boolean }) {
  const G = GAYA_TIPE[tipe];
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-lg ${besar ? 'h-9 w-9' : 'h-7 w-7'} ${redup ? 'bg-slate-100 text-slate-400' : G.ubin}`}
      title={tipe}
      aria-hidden
    >
      <G.ikon className={besar ? 'h-4.5 w-4.5' : 'h-3.5 w-3.5'} />
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Form & drawer                                                               */
/* -------------------------------------------------------------------------- */

type ModePanel = { jenis: 'baru'; induk: LokasiItem | null } | { jenis: 'ubah'; id: number };

function PanelLokasi({
  mode,
  items,
  peta,
  opsi,
  onTutup,
  onTersimpan,
  minta,
}: {
  mode: ModePanel;
  items: LokasiItem[];
  peta: Map<number, Simpul>;
  opsi: LokasiOptions | null;
  onTutup: () => void;
  onTersimpan: (u: LokasiItem, pesan: string, tutup: boolean) => void;
  minta: (k: Konfirmasi) => void;
}) {
  const idJudul = useId();
  const idDeskripsi = useId();
  const item = mode.jenis === 'ubah' ? (items.find((x) => x.id === mode.id) ?? null) : null;
  const indukAwal = mode.jenis === 'baru' ? mode.induk : null;

  const [nama, setNama] = useState(item?.nama ?? '');
  const [kode, setKode] = useState(item?.kode ?? '');
  const [kodeDisentuh, setKodeDisentuh] = useState(Boolean(item));
  const [tipe, setTipe] = useState<TipeLokasi>(item?.tipe ?? (indukAwal ? TIPE_ANAK[indukAwal.tipe] : 'Gedung'));
  const [indukId, setIndukId] = useState(item?.indukId ?? (indukAwal ? String(indukAwal.id) : ''));
  const [poliId, setPoliId] = useState(item?.poliId ?? '');
  const [fasyankesId, setFasyankesId] = useState(item?.fasyankesId ?? '');
  const [deskripsi, setDeskripsi] = useState(item?.deskripsi ?? '');
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [menyimpan, setMenyimpan] = useState(false);

  const [kait, setKait] = useState<KeterkaitanLokasi | null>(null);
  const [galatKait, setGalatKait] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    let batal = false;
    fetchKeterkaitanLokasi(item.id)
      .then((k) => !batal && setKait(k))
      .catch((e: unknown) => !batal && setGalatKait(pesanError(e, 'Gagal memuat data terkait.')));
    return () => {
      batal = true;
    };
    // Muat ulang setelah status berubah (item.status) agar daftar turunan tetap benar.
  }, [item?.id, item?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && !menyimpan && onTutup();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onTutup, menyimpan]);

  const kodeAkhir = kodeDisentuh ? kode : saranKode(nama);

  // Induk: lokasi aktif selain dirinya & turunannya, berlabel jalur lengkap.
  const opsiInduk = useMemo(() => {
    const larang = item && peta.get(item.id) ? idTurunan(peta.get(item.id)!).add(item.id) : new Set<number>();
    return items
      .filter((x) => !larang.has(x.id) && (x.status === 'Aktif' || String(x.id) === indukId))
      .map((x) => {
        const jalur = jalurInduk(x, peta);
        return { value: String(x.id), label: jalur ? `${jalur} › ${x.nama}` : x.nama };
      })
      .sort((a, b) => a.label.localeCompare(b.label, 'id', { numeric: true }));
  }, [items, peta, item, indukId]);

  if (mode.jenis === 'ubah' && !item) return null;
  const aktif = item?.status === 'Aktif';
  const jalur = item ? jalurInduk(item, peta) : '';

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    const g: Record<string, string> = {};
    if (nama.trim().length < 2) g.nama = 'Nama minimal 2 karakter.';
    if (!REGEX_KODE.test(kodeAkhir)) g.kode = 'Kode 2–30 karakter: huruf besar, angka, dan tanda hubung.';
    setGalat(g);
    if (Object.keys(g).length) return;

    const p: PayloadLokasi = {
      kode: kodeAkhir,
      nama: nama.trim(),
      tipe,
      indukId: indukId ? Number(indukId) : null,
      poliId: tipe === 'Ruang' && poliId ? Number(poliId) : null,
      fasyankesId: fasyankesId ? Number(fasyankesId) : null,
      deskripsi: deskripsi.trim(),
    };
    setMenyimpan(true);
    try {
      const u = await simpanLokasi(item?.id ?? null, p);
      onTersimpan(u, item ? `Perubahan ${u.nama} disimpan.` : `${u.nama} ditambahkan.`, !item);
    } catch (err) {
      const f = errorField(err);
      setGalat(Object.keys(f).length ? f : { umum: pesanError(err, 'Gagal menyimpan lokasi.') });
    } finally {
      setMenyimpan(false);
    }
  };

  const turunanAktif = kait?.turunan.filter((t) => t.aktif).length ?? 0;
  const ubahStatus = () => {
    if (!item) return;
    minta({
      judul: aktif ? `Nonaktifkan ${item.nama}?` : `Aktifkan kembali ${item.nama}?`,
      bahaya: aktif,
      label: aktif ? 'Nonaktifkan' : 'Aktifkan',
      isi: aktif ? (
        <>
          <p>Lokasi tidak bisa dipilih lagi untuk kunjungan, jadwal, dan penempatan baru. Riwayat yang sudah tercatat tetap tersimpan.</p>
          {turunanAktif > 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">Masih ada {turunanAktif} lokasi turunan yang aktif. Nonaktifkan turunannya terlebih dahulu.</p>
          )}
          {(kait?.penempatan.length ?? 0) > 0 && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-amber-800">
              Dipakai {kait!.penempatan.length} penempatan SDMK aktif. Pindahkan atau akhiri penempatannya terlebih dahulu.
            </p>
          )}
        </>
      ) : (
        <p>Lokasi bisa dipilih lagi. Induknya harus aktif.</p>
      ),
      jalankan: async () => {
        const u = await ubahStatusLokasi(item.id, aktif ? 'Nonaktif' : 'Aktif');
        onTersimpan(u, aktif ? `${item.nama} dinonaktifkan.` : `${item.nama} diaktifkan kembali.`, false);
      },
    });
  };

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
          <UbinTipe tipe={item?.tipe ?? tipe} redup={Boolean(item) && !aktif} besar />
          <div className="min-w-0 flex-1">
            <h2 id={idJudul} className="truncate text-[15px] font-bold text-[#0f3d56]">
              {item ? item.nama : 'Lokasi baru'}
            </h2>
            {item ? (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                <PilAktif aktif={aktif} />
                <span className="font-mono">{item.kode}</span>
                {jalur && <span className="truncate">di {jalur}</span>}
              </div>
            ) : (
              <p className="mt-0.5 text-[11px] text-slate-500">{indukAwal ? `Ditambahkan di ${[jalurInduk(indukAwal, peta), indukAwal.nama].filter(Boolean).join(' › ')}.` : 'Lokasi langsung aktif.'}</p>
            )}
          </div>
          <button type="button" onClick={onTutup} aria-label="Tutup" className={`cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 ${kelasFokus}`}>
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={simpan} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto">
            <div className="space-y-4 px-5 py-5">
              {galat.umum && <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">{galat.umum}</p>}

              <fieldset>
                <legend className="mb-1.5 text-xs font-semibold text-slate-700">Tipe</legend>
                <div role="radiogroup" aria-label="Tipe lokasi" className="grid grid-cols-2 gap-1.5">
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
                        {t}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] text-slate-500">{GAYA_TIPE[tipe].ket}</p>
                {galat.tipe && <p className="mt-1 text-[11px] text-rose-600">{galat.tipe}</p>}
              </fieldset>

              <Isian label="Nama lokasi" value={nama} onChange={setNama} placeholder={tipe === 'Ruang' ? 'Ruang Poli Umum 1' : tipe === 'Lantai' ? 'Lantai 1' : 'Gedung Utama'} galat={galat.nama} autoFocus />
              <Isian
                label="Kode"
                value={kodeAkhir}
                onChange={(v) => {
                  setKodeDisentuh(true);
                  setKode(v.toUpperCase().replace(/\s+/g, '-'));
                }}
                placeholder="R-PU-1"
                maxLength={30}
                mono
                galat={galat.kode}
                bantuan={item ? 'Mengubah kode tidak memengaruhi riwayat kunjungan.' : 'Diisi otomatis dari nama; boleh diganti.'}
              />

              <Pilihan
                label="Berada di"
                value={indukId}
                onChange={setIndukId}
                opsi={[{ value: '', label: 'Tingkat teratas (tanpa induk)' }, ...opsiInduk]}
                galat={galat.indukId}
              />

              {tipe === 'Ruang' && (
                <div>
                  <Pilihan
                    label="Unit/poli yang memakai ruang ini"
                    value={poliId}
                    onChange={setPoliId}
                    opsi={[{ value: '', label: 'Tidak terikat unit' }, ...(opsi?.poli ?? [])]}
                    galat={galat.poliId}
                  />
                  {!galat.poliId && <p className="mt-1 text-[11px] text-slate-400">Dipakai saat dokter memanggil pasien ke ruang di layar antrean poli.</p>}
                </div>
              )}

              {(opsi?.fasyankes.length ?? 0) > 1 && (
                <Pilihan
                  label="Fasyankes"
                  value={fasyankesId}
                  onChange={setFasyankesId}
                  opsi={[{ value: '', label: 'Ikuti induk atau unit' }, ...(opsi?.fasyankes ?? [])]}
                  galat={galat.fasyankesId}
                />
              )}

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
                  placeholder="Petunjuk arah atau fasilitas ruang, mis. dekat tangga, akses kursi roda."
                  className={`${kelasInput} h-auto py-2 leading-relaxed ${galat.deskripsi ? 'border-rose-300' : ''}`}
                />
                {galat.deskripsi && <p className="mt-1 text-[11px] text-rose-600">{galat.deskripsi}</p>}
              </div>
            </div>

            {item && (
              <div className="space-y-4 border-t border-slate-100 bg-slate-50/60 px-5 py-5">
                <p className="text-xs font-bold text-[#0f3d56]">Dipakai oleh</p>
                {galatKait ? (
                  <p className="text-[11px] text-rose-600">{galatKait}</p>
                ) : !kait ? (
                  <p className="flex items-center gap-2 text-[11px] text-slate-500" role="status">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Memuat…
                  </p>
                ) : (
                  <>
                    <dl className="grid grid-cols-3 gap-2 text-center">
                      {[
                        { n: kait.jumlahTurunan, l: 'lokasi turunan' },
                        { n: kait.kunjunganHariIni, l: 'kunjungan hari ini' },
                        { n: kait.jadwalMendatang, l: 'jadwal mendatang' },
                      ].map((x) => (
                        <div key={x.l} className="rounded-lg border border-slate-200 bg-white px-2 py-2.5">
                          <dt className="sr-only">{x.l}</dt>
                          <dd className="text-[15px] font-bold tabular-nums text-[#0f3d56]">{x.n}</dd>
                          <dd className="text-[11px] leading-tight text-slate-500">{x.l}</dd>
                        </div>
                      ))}
                    </dl>
                    {kait.turunan.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-[11px] font-semibold text-slate-500">Turunan langsung</p>
                        <ul className="flex flex-wrap gap-1.5">
                          {kait.turunan.map((t) => (
                            <li key={t.id} className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${t.aktif ? 'bg-white text-[#0f3d56] ring-1 ring-slate-200' : 'bg-slate-100 text-slate-400 line-through'}`}>
                              {t.nama}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-slate-500">Penempatan SDMK aktif ({kait.penempatan.length})</p>
                      {kait.penempatan.length === 0 ? (
                        <p className="text-[11px] text-slate-400">Belum ada tenaga kesehatan yang ditempatkan di sini.</p>
                      ) : (
                        <ul className="space-y-1">
                          {kait.penempatan.map((p) => (
                            <li key={p.id} className="text-[11px] text-slate-600">
                              <span className="font-semibold text-slate-700">{p.nama}</span>
                              <span className="text-slate-400"> · {p.jabatan || p.peran}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </>
                )}
                <button type="button" onClick={ubahStatus} className={`${kelasTombolSekunder} ${aktif ? 'text-rose-600 hover:bg-rose-50' : ''}`}>
                  <Power className="h-4 w-4" /> {aktif ? 'Nonaktifkan lokasi' : 'Aktifkan lokasi'}
                </button>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3.5">
            <button type="button" onClick={onTutup} disabled={menyimpan} className={kelasTombolSekunder}>
              {item ? 'Tutup' : 'Batal'}
            </button>
            <button type="submit" disabled={menyimpan} className={kelasTombolUtama}>
              {menyimpan && <Loader2 className="h-4 w-4 animate-spin" />}
              {item ? 'Simpan perubahan' : 'Tambah lokasi'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Baris denah                                                                 */
/* -------------------------------------------------------------------------- */

function BarisDenah({
  s,
  tampil,
  cocok,
  terlipat,
  kunci,
  onLipat,
  onKelola,
  onTambahAnak,
  lihat,
}: {
  s: Simpul;
  tampil: Set<number> | null;
  cocok: Set<number> | null;
  terlipat: Set<number>;
  kunci: string;
  onLipat: (id: number) => void;
  onKelola: (item: LokasiItem) => void;
  onTambahAnak: (item: LokasiItem) => void;
  lihat: Set<number>;
}) {
  const { item } = s;
  if (lihat.has(item.id)) return null;
  const lihatBaru = new Set(lihat).add(item.id);

  const anak = s.anak.filter((a) => !tampil || tampil.has(a.item.id));
  const punyaAnak = anak.length > 0;
  // Saat menyaring, semua cabang yang tampil dibuka agar hasil terlihat.
  const buka = punyaAnak && (tampil !== null || !terlipat.has(item.id));
  const aktif = item.status === 'Aktif';
  const konteks = cocok !== null && !cocok.has(item.id);
  const ringkas = ringkasTurunan(s);

  return (
    <li className="relative">
      <div
        className={`group flex items-center gap-2.5 rounded-lg py-2 pl-1 pr-2 transition-colors hover:bg-[#f4fafc] md:pr-3 ${konteks ? 'opacity-60' : ''}`}
      >
        {punyaAnak ? (
          <button
            type="button"
            onClick={() => onLipat(item.id)}
            aria-expanded={buka}
            aria-label={`${buka ? 'Tutup' : 'Buka'} isi ${item.nama}`}
            disabled={tampil !== null}
            className={`flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 disabled:cursor-default disabled:hover:bg-transparent ${kelasFokus}`}
          >
            <ChevronRight className={`h-4 w-4 transition-transform ${buka ? 'rotate-90' : ''}`} />
          </button>
        ) : (
          <span className="h-6 w-6 shrink-0" aria-hidden />
        )}
        <UbinTipe tipe={item.tipe} redup={!aktif} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className={`text-[13px] font-semibold ${aktif ? 'text-[#0f3d56]' : 'text-slate-400'}`}>
              <Sorot teks={item.nama} kunci={kunci} />
            </span>
            <span className="font-mono text-[11px] text-slate-400">
              <Sorot teks={item.kode} kunci={kunci} />
            </span>
          </div>
          {(item.poliNama || ringkas || item.deskripsi) && (
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
              {item.poliNama && (
                <span className="inline-flex items-center gap-1 text-[#00708a]">
                  <Stethoscope className="h-3 w-3" aria-hidden /> {item.poliNama}
                </span>
              )}
              {ringkas && <span>{ringkas}</span>}
              {item.deskripsi && <span className="hidden max-w-[320px] truncate text-slate-400 lg:inline">{item.deskripsi}</span>}
            </p>
          )}
        </div>
        {!aktif && <PilAktif aktif={false} />}
        {item.tipe !== 'Ruang' && aktif && (
          <button
            type="button"
            onClick={() => onTambahAnak(item)}
            aria-label={`Tambah lokasi di ${item.nama}`}
            title={`Tambah ${GAYA_TIPE[TIPE_ANAK[item.tipe]].satuan} di sini`}
            className={`flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-[#00859e] hover:ring-1 hover:ring-slate-200 focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 ${kelasFokus}`}
          >
            <Plus className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onKelola(item)}
          className={`shrink-0 cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-[#0f3d56] hover:border-[#009bb8] hover:text-[#00859e] ${kelasFokus}`}
        >
          Kelola
        </button>
      </div>
      {buka && (
        <ul className="relative ml-[18px] border-l border-slate-200 pl-3">
          {anak.map((a) => (
            <BarisDenah
              key={a.item.id}
              s={a}
              tampil={tampil}
              cocok={cocok}
              terlipat={terlipat}
              kunci={kunci}
              onLipat={onLipat}
              onKelola={onKelola}
              onTambahAnak={onTambahAnak}
              lihat={lihatBaru}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* Halaman                                                                     */
/* -------------------------------------------------------------------------- */

function RingkasanTipe({ ringkasan }: { ringkasan: RingkasanLokasi | null }) {
  return (
    <dl className="flex flex-wrap gap-x-6 gap-y-3">
      {URUTAN_TIPE.map((t) => {
        const r = ringkasan?.perTipe?.[t];
        const G = GAYA_TIPE[t];
        return (
          <div key={t} className="flex items-center gap-2.5">
            <UbinTipe tipe={t} />
            <div>
              <dd className="text-[15px] font-bold leading-none tabular-nums text-[#0f3d56]">{r ? r.aktif : '–'}</dd>
              <dt className="mt-1 text-[11px] leading-none text-slate-500">
                {t === 'Area Lainnya' ? 'area lainnya' : G.satuan} aktif
                {r && r.total > r.aktif && <span className="text-slate-400"> (+{r.total - r.aktif} nonaktif)</span>}
              </dt>
            </div>
          </div>
        );
      })}
    </dl>
  );
}

export default function LokasiPelayanan() {
  const [items, setItems] = useState<LokasiItem[]>([]);
  const [ringkasan, setRingkasan] = useState<RingkasanLokasi | null>(null);
  const [opsi, setOpsi] = useState<LokasiOptions | null>(null);
  const [memuat, setMemuat] = useState(true);
  const [menyegarkan, setMenyegarkan] = useState(false);

  const [q, setQ] = useState('');
  const kunci = useDebouncedValue(q.trim());
  const [status, setStatus] = useState<StatusLokasi | ''>('');
  const [terlipat, setTerlipat] = useState<Set<number>>(new Set());

  const [panel, setPanel] = useState<ModePanel | null>(null);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [proses, setProses] = useState<'ekspor' | 'impor' | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const tampilkanError = useCallback((text: string) => setNotice({ type: 'error', text }), []);
  const tutupPanel = useCallback(() => setPanel(null), []);
  const tutupKonfirmasi = useCallback(() => setKonfirmasi(null), []);

  const muat = useCallback(async () => {
    setMenyegarkan(true);
    try {
      const r = await fetchPohonLokasi();
      setItems(r.data);
      setRingkasan(r.ringkasan);
    } catch (e) {
      tampilkanError(pesanError(e, 'Gagal memuat lokasi pelayanan.'));
    } finally {
      setMemuat(false);
      setMenyegarkan(false);
    }
  }, [tampilkanError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pemuatan awal dari API
    void muat();
    fetchOpsiLokasi()
      .then(setOpsi)
      .catch((e: unknown) => tampilkanError(pesanError(e, 'Gagal memuat pilihan unit/poli.')));
  }, [muat, tampilkanError]);

  const { akar, peta } = useMemo(() => susunPohon(items), [items]);

  // Saring: lokasi yang cocok + seluruh induknya (sebagai konteks).
  const { tampil, cocok } = useMemo(() => {
    if (!kunci && !status) return { tampil: null, cocok: null };
    const k = kunci.toLowerCase();
    const c = new Set(
      items
        .filter((x) => (!k || x.nama.toLowerCase().includes(k) || x.kode.toLowerCase().includes(k)) && (!status || x.status === status))
        .map((x) => x.id),
    );
    const t = new Set(c);
    c.forEach((id) => {
      let induk = peta.get(id)?.item.indukId;
      const lihat = new Set<number>([id]);
      while (induk && !lihat.has(Number(induk))) {
        lihat.add(Number(induk));
        t.add(Number(induk));
        induk = peta.get(Number(induk))?.item.indukId;
      }
    });
    return { tampil: t, cocok: c };
  }, [items, peta, kunci, status]);

  const akarTampil = akar.filter((s) => !tampil || tampil.has(s.item.id));
  const idInduk = useMemo(() => items.filter((x) => (peta.get(x.id)?.anak.length ?? 0) > 0).map((x) => x.id), [items, peta]);
  const semuaTerlipat = idInduk.length > 0 && idInduk.every((id) => terlipat.has(id));

  const lipat = useCallback(
    (id: number) =>
      setTerlipat((s) => {
        const b = new Set(s);
        if (b.has(id)) b.delete(id);
        else b.add(id);
        return b;
      }),
    [],
  );
  const kelola = useCallback((item: LokasiItem) => setPanel({ jenis: 'ubah', id: item.id }), []);
  const tambahAnak = useCallback((item: LokasiItem) => setPanel({ jenis: 'baru', induk: item }), []);

  const setelahSimpan = (u: LokasiItem, pesan: string, tutup: boolean) => {
    setNotice({ type: 'success', text: pesan });
    // Pastikan lokasi baru terlihat: buka induknya.
    if (u.indukId) setTerlipat((s) => (s.has(Number(u.indukId)) ? new Set([...s].filter((x) => x !== Number(u.indukId))) : s));
    if (tutup) setPanel(null);
    void muat();
  };

  const ekspor = async () => {
    setProses('ekspor');
    try {
      unduhBlob(`lokasi-pelayanan-${new Date().toISOString().slice(0, 10)}.csv`, await eksporLokasi({ search: kunci, status }));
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
    const { rows, headerValid } = bacaCsv(await file.text(), KOLOM_LOKASI, ['kode', 'nama']);
    if (!headerValid) return tampilkanError('Kolom kode dan nama tidak ditemukan. Unduh template lalu isi sesuai kolomnya.');
    if (rows.length === 0) return tampilkanError('File tidak berisi baris data.');
    if (rows.length > MAKS_BARIS_IMPOR) return tampilkanError(`File berisi ${rows.length} baris. Maksimal ${MAKS_BARIS_IMPOR} baris per impor; pecah menjadi beberapa file.`);

    setProses('impor');
    setNotice({ type: 'info', text: `Mengimpor ${rows.length} baris…` });
    try {
      const h = await imporLokasi(rows);
      setNotice({
        type: h.gagal.length ? 'error' : 'success',
        text: `Impor selesai: ${h.dibuat} lokasi baru, ${h.diubah} diperbarui, ${h.gagal.length} gagal.`,
        detail: h.gagal.slice(0, 20).map((g) => `Baris ${g.baris}${g.kode ? ` (${g.kode})` : ''}: ${g.pesan}`),
      });
      void muat();
    } catch (err) {
      tampilkanError(pesanError(err, 'Gagal mengimpor file.'));
    } finally {
      setProses(null);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Ringkasan per tipe + aksi */}
        <div className="flex flex-col gap-4 border-b border-slate-100 px-4 py-4 md:px-5 xl:flex-row xl:items-center xl:justify-between">
          <RingkasanTipe ringkasan={ringkasan} />
          <div className="flex shrink-0 flex-wrap gap-2">
            <button type="button" onClick={() => unduhBlob('template-lokasi-pelayanan.csv', templateLokasi())} className={kelasTombolSekunder}>
              <FileSpreadsheet className="h-4 w-4" /> Template
            </button>
            <button type="button" onClick={ekspor} disabled={proses !== null} className={kelasTombolSekunder}>
              {proses === 'ekspor' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Ekspor
            </button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" onChange={impor} className="hidden" />
            <button type="button" onClick={() => fileRef.current?.click()} disabled={proses !== null} className={kelasTombolSekunder}>
              {proses === 'impor' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Impor
            </button>
            <button type="button" onClick={() => setPanel({ jenis: 'baru', induk: null })} className={kelasTombolUtama}>
              <Plus className="h-4 w-4" /> Tambah lokasi
            </button>
          </div>
        </div>

        {/* Pencarian + status + lipat */}
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center md:px-5">
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Cari nama atau kode lokasi</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama atau kode lokasi"
              maxLength={100}
              className={`${kelasInput} h-9 pl-8 text-xs`}
            />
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
          <div className="flex items-center gap-2 sm:ml-auto">
            <button
              type="button"
              onClick={() => setTerlipat(semuaTerlipat ? new Set() : new Set(idInduk))}
              disabled={tampil !== null || idInduk.length === 0}
              className={`${kelasTombolSekunder} h-9 py-0`}
            >
              {semuaTerlipat ? <ChevronsUpDown className="h-3.5 w-3.5" /> : <ChevronsDownUp className="h-3.5 w-3.5" />}
              {semuaTerlipat ? 'Buka semua' : 'Tutup semua'}
            </button>
            <button
              type="button"
              onClick={() => void muat()}
              aria-label="Muat ulang"
              title="Muat ulang"
              className={`hidden h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 sm:flex ${kelasFokus}`}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${menyegarkan ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Denah */}
        {memuat ? (
          <div className="flex items-center justify-center gap-2 px-6 py-16 text-xs text-slate-500" role="status">
            <Loader2 className="h-4 w-4 animate-spin text-[#009bb8]" /> Memuat lokasi…
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-[13px] font-semibold text-slate-700">Belum ada lokasi pelayanan</p>
            <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">Mulai dari gedung, lalu tambahkan lantai dan ruang di dalamnya. Atau impor sekaligus dari file CSV.</p>
            <button type="button" onClick={() => setPanel({ jenis: 'baru', induk: null })} className={`${kelasTombolUtama} mt-4`}>
              <Plus className="h-4 w-4" /> Tambah gedung
            </button>
          </div>
        ) : akarTampil.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-[13px] font-semibold text-slate-700">Tidak ada lokasi yang cocok</p>
            <p className="mt-1 text-xs text-slate-500">Ubah kata kunci atau status.</p>
          </div>
        ) : (
          <ul className={`px-2 py-3 md:px-3 ${menyegarkan ? 'opacity-70 transition-opacity' : ''}`} aria-label="Denah lokasi pelayanan">
            {akarTampil.map((s) => (
              <BarisDenah
                key={s.item.id}
                s={s}
                tampil={tampil}
                cocok={cocok}
                terlipat={terlipat}
                kunci={kunci}
                onLipat={lipat}
                onKelola={kelola}
                onTambahAnak={tambahAnak}
                lihat={new Set()}
              />
            ))}
          </ul>
        )}
      </section>

      <p className="px-1 text-[11px] leading-relaxed text-slate-400">
        Gedung dan lantai hanya pengelompokan; pasien dilayani di ruang atau area. Lokasi tidak dihapus agar riwayat kunjungan tetap utuh, cukup dinonaktifkan.
      </p>

      {panel && (
        <PanelLokasi
          key={panel.jenis === 'ubah' ? `u-${panel.id}` : `b-${panel.induk?.id ?? 0}`}
          mode={panel}
          items={items}
          peta={peta}
          opsi={opsi}
          onTutup={tutupPanel}
          onTersimpan={setelahSimpan}
          minta={setKonfirmasi}
        />
      )}
      {konfirmasi && <DialogKonfirmasi k={konfirmasi} onTutup={tutupKonfirmasi} onGalat={tampilkanError} />}
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
