'use client';

// Logistik & Pengadaan > Pembelian & Pengadaan > Pemasok & Mapping. Desain mockup dipertahankan
// (salinan di ../_backup/pemasok-mapping-mockup-2026-12-13/); data dari /api/pemasok/*.
// Mapping menunjuk produk Master Farmasi (drug_products); satuan = satuan dasar/kemasan produk.
import React, { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  ArrowUpDown,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ClipboardList,
  Download,
  Eye,
  Info,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useDebouncedValue, useServerList } from '@/features/data-master/farmasi/components/useServerList';
import { DialogKonfirmasi, type Konfirmasi } from '@/features/manajemen-klinik/organisasi/shared/ui';
import type {
  JenisPemasok,
  OpsiPemasok,
  PemasokItem,
  PemasokStatus,
  ProdukOpsi,
  ProductMappingItem,
  RingkasanStatus,
} from '@/types/domain/pemasok';
import {
  cariProdukMapping,
  eksporMapping,
  errorField,
  fetchMapping,
  fetchOpsiPemasok,
  fetchPemasok,
  hapusMapping,
  pesanError,
  simpanMapping,
  simpanPemasok,
  ubahStatusPemasok,
  unduhBlob,
} from '../services/pemasokApi';

export type { PemasokItem, PemasokStatus, ProductMappingItem };

export type ActivePemasokTab = 'master_pemasok' | 'mapping_produk';

type PemasokSortField = 'kode' | 'nama' | 'jenis' | 'tempoHari' | 'status';
type MappingSortField =
  | 'produkNama'
  | 'pemasokNama'
  | 'hargaBeli'
  | 'moq'
  | 'status';
type SortDirection = 'asc' | 'desc';

/** Isian form pemasok (teks kosong = belum diisi). */
interface PemasokForm {
  id: string;
  kode: string;
  nama: string;
  jenis: JenisPemasok;
  telepon: string;
  email: string;
  alamat: string;
  tempoHari: number;
  status: PemasokStatus;
}

/** Isian form mapping; `satuanOpsi` = satuan produk terpilih dari Master Produk. */
interface MappingForm {
  id: string;
  produkId: string;
  produkNama: string;
  kodeProduk: string;
  satuanOpsi: string[];
  pemasokId: string;
  hargaBeli: number;
  satuan: string;
  moq: number;
  leadTimeHari: number | null;
  status: PemasokStatus;
}

const PEMASOK_KOSONG: PemasokForm = {
  id: '', kode: '', nama: '', jenis: 'distributor', telepon: '', email: '', alamat: '', tempoHari: 30, status: 'aktif',
};
const MAPPING_KOSONG: MappingForm = {
  id: '', produkId: '', produkNama: '', kodeProduk: '', satuanOpsi: [], pemasokId: '', hargaBeli: 0, satuan: '', moq: 0, leadTimeHari: null, status: 'aktif',
};
const RINGKASAN_KOSONG: RingkasanStatus = { total: 0, aktif: 0, nonaktif: 0 };
const JENIS_BAWAAN: OpsiPemasok['jenis'] = [
  { value: 'produsen', label: 'Produsen yang menjual langsung' },
  { value: 'distributor', label: 'Distributor' },
  { value: 'pbf', label: 'Pedagang Besar Farmasi' },
];

function formatRupiah(nominal: number): string {
  return `Rp ${nominal.toLocaleString('id-ID')}`;
}

function GalatIsian({ pesan }: { pesan?: string }) {
  return pesan ? <p className="text-[11px] text-rose-600 mt-1">{pesan}</p> : null;
}

/**
 * Kolom "Nama Produk" pada form mapping: tampilan input mockup + daftar saran produk aktif dari Master Produk.
 * Memilih produk mengisi kode produk dan pilihan satuan.
 */
function PilihProduk({
  nilai,
  onPilih,
  onKetik,
}: {
  nilai: string;
  onPilih: (p: ProdukOpsi) => void;
  onKetik: (teks: string) => void;
}) {
  const [buka, setBuka] = useState(false);
  const [hasil, setHasil] = useState<ProdukOpsi[]>([]);
  const [memuat, setMemuat] = useState(false);
  const cari = useDebouncedValue(nilai.trim(), 300);

  useEffect(() => {
    if (!buka) return;
    let batal = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status muat untuk pencarian baru
    setMemuat(true);
    cariProdukMapping(cari)
      .then((d) => !batal && setHasil(d))
      .catch(() => !batal && setHasil([]))
      .finally(() => !batal && setMemuat(false));
    return () => {
      batal = true;
    };
  }, [cari, buka]);

  return (
    <div className="relative">
      <input
        type="text"
        required
        role="combobox"
        aria-expanded={buka}
        aria-controls="daftar-produk-mapping"
        aria-autocomplete="list"
        autoComplete="off"
        value={nilai}
        placeholder="Cari nama atau kode produk"
        onFocus={() => setBuka(true)}
        onBlur={() => setTimeout(() => setBuka(false), 150)}
        onChange={(e) => {
          onKetik(e.target.value);
          setBuka(true);
        }}
        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
      />
      {buka && (
        <ul
          id="daftar-produk-mapping"
          role="listbox"
          className="absolute z-10 left-0 right-0 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg py-1"
        >
          {memuat && hasil.length === 0 && <li className="px-3 py-2 text-slate-400">Mencari produk…</li>}
          {!memuat && hasil.length === 0 && (
            <li className="px-3 py-2 text-slate-400">Produk aktif tidak ditemukan di Master Produk.</li>
          )}
          {hasil.map((p) => (
            <li key={p.id} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  onPilih(p);
                  setBuka(false);
                }}
                className="w-full text-left px-3 py-2 hover:bg-[#edf7fc] cursor-pointer"
              >
                <span className="block font-bold text-[#0f3d56]">{p.nama}</span>
                <span className="block text-[11px] text-slate-400 font-mono">
                  {p.kode} · {p.kelas}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function ManajemenPemasok({
  defaultTab = 'master_pemasok',
}: {
  defaultTab?: ActivePemasokTab;
}) {
  const [activeTab, setActiveTab] = useState<ActivePemasokTab>(defaultTab);
  const [umpanBalik, setUmpanBalik] = useState<{ pesan: string; galat: boolean } | null>(null);
  const beriTahu = useCallback((pesan: string, galat = false) => setUmpanBalik({ pesan, galat }), []);
  const [konfirmasi, setKonfirmasi] = useState<Konfirmasi | null>(null);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<Record<string, string>>({});
  const [bisaKelola, setBisaKelola] = useState(false);
  const [opsi, setOpsi] = useState<OpsiPemasok>({ pemasok: [], jenis: JENIS_BAWAAN });

  // =========================================================================
  // STATE MASTER PEMASOK
  // =========================================================================
  const [supSearch, setSupSearch] = useState('');
  const cariPemasok = useDebouncedValue(supSearch.trim(), 350);
  const [supStatusFilter, setSupStatusFilter] = useState<'all' | PemasokStatus>(
    'all',
  );
  const [supSortField, setSupSortField] = useState<PemasokSortField>('kode');
  const [supSortDir, setSupSortDir] = useState<SortDirection>('asc');
  const [supPageSize, setSupPageSize] = useState<number>(10);
  const [supPage, setSupPage] = useState<number>(1);
  const [supStats, setSupStats] = useState<RingkasanStatus>(RINGKASAN_KOSONG);

  // Modals Master Pemasok
  const [detailPemasok, setDetailPemasok] = useState<PemasokItem | null>(null);
  const [editingPemasok, setEditingPemasok] = useState<PemasokForm | null>(
    null,
  );
  const [isCreatingPemasok, setIsCreatingPemasok] = useState(false);
  const [newPemasok, setNewPemasok] = useState<PemasokForm>(PEMASOK_KOSONG);

  // =========================================================================
  // STATE MAPPING PRODUK PEMASOK
  // =========================================================================
  const [mapSearch, setMapSearch] = useState('');
  const cariMapping = useDebouncedValue(mapSearch.trim(), 350);
  const [mapSupplierFilter, setMapSupplierFilter] = useState<string>('all');
  const [mapStatusFilter, setMapStatusFilter] = useState<'all' | PemasokStatus>(
    'all',
  );
  const [mapSortField, setMapSortField] =
    useState<MappingSortField>('produkNama');
  const [mapSortDir, setMapSortDir] = useState<SortDirection>('asc');
  const [mapPageSize, setMapPageSize] = useState<number>(5);
  const [mapPage, setMapPage] = useState<number>(1);
  const [mapStats, setMapStats] = useState<RingkasanStatus>(RINGKASAN_KOSONG);

  // Modals Mapping Produk Pemasok
  const [detailMapping, setDetailMapping] = useState<ProductMappingItem | null>(
    null,
  );
  const [editingMapping, setEditingMapping] =
    useState<MappingForm | null>(null);
  const [isCreatingMapping, setIsCreatingMapping] = useState(false);
  const [newMapping, setNewMapping] = useState<MappingForm>(MAPPING_KOSONG);

  // =========================================================================
  // DATA DARI SERVER
  // =========================================================================
  const filterPemasok = {
    search: cariPemasok,
    status: supStatusFilter === 'all' ? '' : supStatusFilter,
    sort: supSortField,
    dir: supSortDir,
    page: supPage,
    perPage: supPageSize,
  } as const;
  const daftarPemasok = useServerList<PemasokItem>(
    () =>
      fetchPemasok(filterPemasok).then((r) => {
        setSupStats(r.ringkasan);
        setBisaKelola(r.bisaKelola);
        return r;
      }),
    JSON.stringify(filterPemasok),
    (p) => beriTahu(p, true),
  );

  const filterMapping = {
    search: cariMapping,
    status: mapStatusFilter === 'all' ? '' : mapStatusFilter,
    pemasokId: mapSupplierFilter === 'all' ? '' : mapSupplierFilter,
    sort: mapSortField,
    dir: mapSortDir,
    page: mapPage,
    perPage: mapPageSize,
  } as const;
  const daftarMapping = useServerList<ProductMappingItem>(
    () =>
      fetchMapping(filterMapping).then((r) => {
        setMapStats(r.ringkasan);
        setBisaKelola(r.bisaKelola);
        return r;
      }),
    JSON.stringify(filterMapping),
    (p) => beriTahu(p, true),
  );

  // Pilihan pemasok (filter & form mapping) + jenis; dimuat ulang setelah daftar pemasok berubah.
  useEffect(() => {
    let batal = false;
    fetchOpsiPemasok()
      .then((o) => !batal && setOpsi(o))
      .catch(() => undefined); // daftar utama sudah menampilkan galat
    return () => {
      batal = true;
    };
  }, [daftarPemasok.version]);

  const paginatedPemasok = daftarPemasok.items;
  const supTotalItems = daftarPemasok.meta.totalData;
  const safeSupPage = daftarPemasok.meta.currentPage;
  const supTotalPages = Math.max(1, daftarPemasok.meta.lastPage);
  const supPerPage = daftarPemasok.meta.perPage;

  const paginatedMappings = daftarMapping.items;
  const mapTotalItems = daftarMapping.meta.totalData;
  const safeMapPage = daftarMapping.meta.currentPage;
  const mapTotalPages = Math.max(1, daftarMapping.meta.lastPage);
  const mapPerPage = daftarMapping.meta.perPage;

  const supplierFilterOptions = opsi.pemasok;
  const formMapping = isCreatingMapping ? newMapping : editingMapping;
  // Pemasok di form mapping: yang aktif + pemasok mapping saat ini (walau diarsipkan).
  const opsiPemasokForm = opsi.pemasok.filter(
    (p) => p.status === 'aktif' || p.id === formMapping?.pemasokId,
  );

  // =========================================================================
  // HANDLERS MASTER PEMASOK
  // =========================================================================
  const toggleSupSort = (field: PemasokSortField) => {
    if (supSortField === field) {
      setSupSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSupSortField(field);
      setSupSortDir('asc');
    }
    setSupPage(1);
  };

  const openNewPemasokModal = () => {
    setGalat({});
    setNewPemasok(PEMASOK_KOSONG);
    setIsCreatingPemasok(true);
  };

  const keFormPemasok = (item: PemasokItem): PemasokForm => ({
    id: item.id,
    kode: item.kode,
    nama: item.nama,
    jenis: item.jenis,
    telepon: item.telepon ?? '',
    email: item.email ?? '',
    alamat: item.alamat ?? '',
    tempoHari: item.tempoHari,
    status: item.status,
  });

  const tutupFormPemasok = () => {
    setIsCreatingPemasok(false);
    setEditingPemasok(null);
    setGalat({});
  };

  const simpanFormPemasok = async (form: PemasokForm, id: string | null) => {
    if (!form.nama.trim() || proses) return;
    setProses(true);
    setGalat({});
    try {
      const hasil = await simpanPemasok(id, {
        kode: form.kode,
        nama: form.nama,
        jenis: form.jenis,
        telepon: form.telepon,
        email: form.email,
        alamat: form.alamat,
        tempoHari: form.tempoHari,
        status: form.status,
      });
      tutupFormPemasok();
      daftarPemasok.reload();
      if (id) daftarMapping.reload();
      beriTahu(id ? `Perubahan pemasok ${hasil.nama} disimpan.` : `Pemasok ${hasil.nama} (${hasil.kode}) ditambahkan.`);
    } catch (err) {
      const f = errorField(err);
      setGalat(Object.keys(f).length ? f : { umum: pesanError(err, 'Gagal menyimpan pemasok.') });
    } finally {
      setProses(false);
    }
  };

  const handleSaveNewPemasok = (e: React.FormEvent) => {
    e.preventDefault();
    simpanFormPemasok(newPemasok, null);
  };

  const handleSaveEditPemasok = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingPemasok) simpanFormPemasok(editingPemasok, editingPemasok.id);
  };

  const handleArchivePemasok = (target: PemasokItem) => {
    setKonfirmasi({
      judul: `Arsipkan ${target.nama}?`,
      isi: (
        <>
          <p>Pemasok yang diarsipkan tidak bisa dipilih untuk mapping baru.</p>
          {(target.jumlahMappingAktif ?? 0) > 0 && (
            <p>
              {target.jumlahMappingAktif} mapping produk aktif dari pemasok ini ikut dinonaktifkan. Aktifkan lagi lewat
              Ubah bila pemasok dipakai kembali.
            </p>
          )}
        </>
      ),
      label: 'Arsipkan',
      bahaya: true,
      jalankan: async () => {
        const hasil = await ubahStatusPemasok(target.id, 'nonaktif');
        daftarPemasok.reload();
        daftarMapping.reload();
        beriTahu(
          `Pemasok ${target.nama} diarsipkan` +
            (hasil.mappingDinonaktifkan > 0 ? `; ${hasil.mappingDinonaktifkan} mapping dinonaktifkan.` : '.'),
        );
      },
    });
  };

  // =========================================================================
  // HANDLERS MAPPING PRODUK PEMASOK
  // =========================================================================
  const toggleMapSort = (field: MappingSortField) => {
    if (mapSortField === field) {
      setMapSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setMapSortField(field);
      setMapSortDir('asc');
    }
    setMapPage(1);
  };

  const openNewMappingModal = () => {
    setGalat({});
    const pemasokAwal = mapSupplierFilter !== 'all' ? mapSupplierFilter : opsi.pemasok.find((p) => p.status === 'aktif')?.id ?? '';
    setNewMapping({ ...MAPPING_KOSONG, pemasokId: pemasokAwal });
    setIsCreatingMapping(true);
  };

  const keFormMapping = (item: ProductMappingItem): MappingForm => ({
    id: item.id,
    produkId: item.produkId,
    produkNama: item.produkNama,
    kodeProduk: item.kodeProduk,
    satuanOpsi: [item.satuan],
    pemasokId: item.pemasokId,
    hargaBeli: item.hargaBeli,
    satuan: item.satuan,
    moq: item.moq,
    leadTimeHari: item.leadTimeHari,
    status: item.status,
  });

  // Saat mengubah mapping, lengkapi pilihan satuan dari Master Produk.
  const bukaUbahMapping = (item: ProductMappingItem) => {
    setGalat({});
    setEditingMapping(keFormMapping(item));
    cariProdukMapping(item.kodeProduk)
      .then((hasil) => {
        const p = hasil.find((x) => x.id === item.produkId);
        if (!p) return;
        setEditingMapping((m) =>
          m && m.id === item.id
            ? { ...m, satuanOpsi: p.satuan.includes(m.satuan) ? p.satuan : [m.satuan, ...p.satuan] }
            : m,
        );
      })
      .catch(() => undefined); // satuan saat ini tetap bisa dipakai
  };

  const setFormMapping = (ubah: Partial<MappingForm>) =>
    isCreatingMapping
      ? setNewMapping((m) => ({ ...m, ...ubah }))
      : setEditingMapping((m) => (m ? { ...m, ...ubah } : m));

  const tutupFormMapping = () => {
    setIsCreatingMapping(false);
    setEditingMapping(null);
    setGalat({});
  };

  const simpanFormMapping = async (form: MappingForm, id: string | null) => {
    if (proses) return;
    if (!form.produkId) {
      setGalat({ produkId: 'Pilih produk dari daftar Master Produk.' });
      return;
    }
    setProses(true);
    setGalat({});
    try {
      const hasil = await simpanMapping(id, {
        pemasokId: Number(form.pemasokId),
        produkId: Number(form.produkId),
        satuan: form.satuan,
        hargaBeli: form.hargaBeli,
        moq: form.moq,
        leadTimeHari: form.leadTimeHari,
        status: form.status,
      });
      tutupFormMapping();
      daftarMapping.reload();
      daftarPemasok.reload();
      beriTahu(id ? `Mapping ${hasil.produkNama} disimpan.` : `${hasil.produkNama} dipetakan ke ${hasil.pemasokNama}.`);
    } catch (err) {
      const f = errorField(err);
      setGalat(Object.keys(f).length ? f : { umum: pesanError(err, 'Gagal menyimpan mapping.') });
    } finally {
      setProses(false);
    }
  };

  const handleSaveNewMapping = (e: React.FormEvent) => {
    e.preventDefault();
    simpanFormMapping(newMapping, null);
  };

  const handleSaveEditMapping = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingMapping) simpanFormMapping(editingMapping, editingMapping.id);
  };

  const handleDeleteMapping = (target: ProductMappingItem) => {
    setKonfirmasi({
      judul: 'Hapus mapping produk?',
      isi: (
        <p>
          {target.produkNama} ({target.satuan}) dari {target.pemasokNama} akan dihapus. Gunakan status Nonaktif bila
          hanya ingin menghentikan sementara.
        </p>
      ),
      label: 'Hapus mapping',
      bahaya: true,
      jalankan: async () => {
        await hapusMapping(target.id);
        daftarMapping.reload();
        daftarPemasok.reload();
        beriTahu(`Mapping ${target.produkNama} dihapus.`);
      },
    });
  };

  const handleExportMappingsCsv = async () => {
    try {
      unduhBlob('mapping-produk-pemasok.csv', await eksporMapping(filterMapping));
    } catch (err) {
      beriTahu(pesanError(err, 'Gagal mengekspor mapping.'), true);
    }
  };

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {umpanBalik && (
        <div
          role={umpanBalik.galat ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 flex items-start justify-between gap-2.5 text-xs ${
            umpanBalik.galat
              ? 'border-rose-200 bg-rose-50 text-rose-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          <p>{umpanBalik.pesan}</p>
          <button
            type="button"
            onClick={() => setUmpanBalik(null)}
            aria-label="Tutup pesan"
            className="shrink-0 rounded p-0.5 hover:bg-white/60 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* =====================================================================
          1. KARTU UTAMA TAB NAVIGASI, KPI & FILTER / TABEL
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Top Tabs: Master Pemasok & Mapping Produk Pemasok */}
        <div
          role="tablist"
          aria-label="Navigasi Pemasok dan Mapping Produk"
          className="px-5 pt-2 border-b border-slate-200/80 flex items-center gap-6 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'master_pemasok'}
            onClick={() => setActiveTab('master_pemasok')}
            className={`relative py-3.5 inline-flex items-center gap-2 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'master_pemasok'
                ? 'text-[#008ba6] font-extrabold'
                : 'text-slate-500 font-semibold hover:text-[#0f3d56]'
            }`}
          >
            <Store
              className={`w-4 h-4 ${
                activeTab === 'master_pemasok'
                  ? 'text-[#008ba6]'
                  : 'text-slate-400'
              }`}
            />
            <span>Master Pemasok</span>
            {activeTab === 'master_pemasok' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#009bb8]" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'mapping_produk'}
            onClick={() => setActiveTab('mapping_produk')}
            className={`relative py-3.5 inline-flex items-center gap-2 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'mapping_produk'
                ? 'text-[#008ba6] font-extrabold'
                : 'text-slate-500 font-semibold hover:text-[#0f3d56]'
            }`}
          >
            <ClipboardList
              className={`w-4 h-4 ${
                activeTab === 'mapping_produk'
                  ? 'text-[#008ba6]'
                  : 'text-slate-400'
              }`}
            />
            <span>Mapping Produk Pemasok</span>
            {activeTab === 'mapping_produk' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#009bb8]" />
            )}
          </button>
        </div>

        {/* ===================================================================
            TAB 1: MASTER PEMASOK
           =================================================================== */}
        {activeTab === 'master_pemasok' && (
          <div className="p-5 space-y-4">
            {/* Baris 3 KPI Card + 1 Kartu Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.45fr] gap-3.5">
              {/* Total Pemasok */}
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#edf7fc] text-[#008ba6] flex items-center justify-center shrink-0">
                  <Store className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Total Pemasok
                  </p>
                  <p className="text-lg font-extrabold text-[#0f3d56] mt-0.5 tabular-nums">
                    {supStats.total}
                  </p>
                </div>
              </div>

              {/* Pemasok Aktif */}
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Pemasok Aktif
                  </p>
                  <p className="text-lg font-extrabold text-[#0f3d56] mt-0.5 tabular-nums">
                    {supStats.aktif}
                  </p>
                </div>
              </div>

              {/* Pemasok Nonaktif */}
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                  <XCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Pemasok Nonaktif
                  </p>
                  <p className="text-lg font-extrabold text-[#0f3d56] mt-0.5 tabular-nums">
                    {supStats.nonaktif}
                  </p>
                </div>
              </div>

              {/* Kartu Info Master Pemasok */}
              <div className="rounded-xl border border-[#b8e6ef] bg-[#edf7fc]/65 px-4 py-3.5 flex items-start gap-3">
                <Info className="w-4 h-4 text-[#008ba6] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-extrabold text-[#0f3d56]">
                    Master Pemasok
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    Kelola identitas perusahaan pemasok (vendor) yang memasok
                    produk ke fasilitas.
                  </p>
                </div>
              </div>
            </div>

            {/* Toolbar Pencarian, Filter Status & Tombol + Pemasok Baru */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={supSearch}
                  onChange={(e) => {
                    setSupSearch(e.target.value);
                    setSupPage(1);
                  }}
                  placeholder="Cari pemasok (nama, kode, kontak, email)..."
                  className="w-full pl-10 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
                {supSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setSupSearch('');
                      setSupPage(1);
                    }}
                    aria-label="Hapus pencarian pemasok"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="relative">
                  <select
                    aria-label="Filter status pemasok"
                    value={supStatusFilter}
                    onChange={(e) => {
                      setSupStatusFilter(
                        e.target.value as 'all' | PemasokStatus,
                      );
                      setSupPage(1);
                    }}
                    className="appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="all">Semua Status</option>
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button
                  type="button"
                  onClick={openNewPemasokModal}
                  disabled={!bisaKelola}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] active:bg-[#005787] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Pemasok Baru</span>
                </button>
              </div>
            </div>

            {/* Tabel Master Pemasok */}
            <div className="rounded-xl border border-slate-200/90 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[880px]">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSupSort('kode')}
                        className="inline-flex items-center gap-1 hover:text-[#0f3d56] cursor-pointer"
                      >
                        <span>KODE</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSupSort('nama')}
                        className="inline-flex items-center gap-1 text-[#008ba6] hover:text-[#006b80] cursor-pointer"
                      >
                        <span>NAMA PEMASOK</span>
                        <ArrowUpDown className="w-3 h-3 text-[#008ba6]" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSupSort('jenis')}
                        className="inline-flex items-center gap-1 hover:text-[#0f3d56] cursor-pointer"
                      >
                        <span>JENIS</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                    <th className="px-4 py-3">KONTAK</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSupSort('tempoHari')}
                        className="inline-flex items-center gap-1 hover:text-[#0f3d56] cursor-pointer"
                      >
                        <span>TEMPO</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSupSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[#0f3d56] cursor-pointer"
                      >
                        <span>STATUS</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left">AKSI</th>
                  </tr>
                </thead>

                <tbody className={`divide-y divide-slate-200/70 text-xs${daftarPemasok.refreshing ? ' opacity-60 transition-opacity' : ' transition-opacity'}`}>
                  {paginatedPemasok.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-12 px-4 text-center text-slate-400"
                      >
                        {daftarPemasok.loading
                          ? 'Memuat pemasok…'
                          : supSearch || supStatusFilter !== 'all'
                            ? 'Tidak ada data pemasok yang ditemukan.'
                            : 'Belum ada pemasok. Tambahkan lewat tombol Pemasok Baru.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedPemasok.map((item) => {
                      const hasContactDetail = Boolean(
                        item.telepon || item.email,
                      );

                      return (
                        <tr
                          key={item.id}
                          className="bg-white hover:bg-slate-50/70 transition-colors"
                        >
                          {/* KODE */}
                          <td className="px-4 py-4 align-middle font-mono text-[11px] text-slate-400 whitespace-nowrap">
                            {item.kode}
                          </td>

                          {/* NAMA PEMASOK */}
                          <td className="px-4 py-4 align-middle font-bold text-[#0f3d56] whitespace-nowrap">
                            {item.nama}
                          </td>

                          {/* JENIS */}
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            <span className="inline-flex items-center px-2.5 py-1 rounded-md bg-slate-100/90 border border-slate-200/70 text-[11px] font-semibold text-slate-600">
                              {item.jenisLabel}
                            </span>
                          </td>

                          {/* KONTAK */}
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            {hasContactDetail ? (
                              <div>
                                <p className="font-semibold text-[#0f3d56] tabular-nums">
                                  {item.telepon || '—'}
                                </p>
                                {item.email && (
                                  <p className="text-[11px] text-slate-400 mt-0.5">
                                    {item.email}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div>
                                <p className="font-semibold text-[#0f3d56]">
                                  —
                                </p>
                                <p className="text-[11px] text-slate-400 mt-0.5">
                                  Kontak belum diisi
                                </p>
                              </div>
                            )}
                          </td>

                          {/* TEMPO */}
                          <td className="px-4 py-4 align-middle text-[#0f3d56] font-medium tabular-nums whitespace-nowrap">
                            {item.tempoHari} hari
                          </td>

                          {/* STATUS */}
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            {item.status === 'aktif' ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold">
                                Aktif
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200/80 text-rose-600 text-[11px] font-bold">
                                Nonaktif
                              </span>
                            )}
                          </td>

                          {/* AKSI */}
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDetailPemasok(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0f3d56] transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-500" />
                                <span>Detail</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setGalat({});
                                  setEditingPemasok(keFormPemasok(item));
                                }}
                                disabled={!bisaKelola}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0f3d56] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Pencil className="w-3.5 h-3.5 text-slate-500" />
                                <span>Ubah</span>
                              </button>

                              {item.status === 'aktif' && (
                                <button
                                  type="button"
                                  onClick={() => handleArchivePemasok(item)}
                                  disabled={!bisaKelola}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50/60 text-[11px] font-bold text-rose-600 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  <Archive className="w-3.5 h-3.5 text-rose-500" />
                                  <span>Arsip</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Master Pemasok */}
            <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span>
                  {supTotalItems === 0
                    ? '0'
                    : `${(safeSupPage - 1) * supPerPage + 1}–${Math.min(
                        safeSupPage * supPerPage,
                        supTotalItems,
                      )}`}{' '}
                  dari{' '}
                  <strong className="font-bold text-[#0f3d56]">
                    {supTotalItems}
                  </strong>{' '}
                  Pemasok
                </span>

                <div className="flex items-center gap-2">
                  <span>Per Halaman</span>
                  <div className="relative">
                    <select
                      aria-label="Jumlah baris pemasok per halaman"
                      value={supPageSize}
                      onChange={(e) => {
                        setSupPageSize(Number(e.target.value));
                        setSupPage(1);
                      }}
                      className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setSupPage(1)}
                  disabled={safeSupPage <= 1}
                  aria-label="Halaman pertama pemasok"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSupPage((p) => Math.max(1, p - 1))}
                  disabled={safeSupPage <= 1}
                  aria-label="Halaman sebelumnya pemasok"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                {Array.from({ length: supTotalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setSupPage(page)}
                      className={`w-7 h-7 rounded-lg border text-xs font-bold cursor-pointer ${
                        page === safeSupPage
                          ? 'bg-[#edf7fc] border-[#009bb8] text-[#008ba6]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {page}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() =>
                    setSupPage((p) => Math.min(supTotalPages, p + 1))
                  }
                  disabled={safeSupPage >= supTotalPages}
                  aria-label="Halaman berikutnya pemasok"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSupPage(supTotalPages)}
                  disabled={safeSupPage >= supTotalPages}
                  aria-label="Halaman terakhir pemasok"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            TAB 2: MAPPING PRODUK PEMASOK
           =================================================================== */}
        {activeTab === 'mapping_produk' && (
          <div className="p-5 space-y-4">
            {/* Baris 3 KPI Card + 1 Kartu Info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1.45fr] gap-3.5">
              {/* Total Mapping */}
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-[#edf7fc] text-[#008ba6] flex items-center justify-center shrink-0">
                  <Box className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Total Mapping
                  </p>
                  <p className="text-lg font-extrabold text-[#0f3d56] mt-0.5 tabular-nums">
                    {mapStats.total}
                  </p>
                </div>
              </div>

              {/* Mapping Aktif */}
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Mapping Aktif
                  </p>
                  <p className="text-lg font-extrabold text-[#0f3d56] mt-0.5 tabular-nums">
                    {mapStats.aktif}
                  </p>
                </div>
              </div>

              {/* Mapping Nonaktif */}
              <div className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-full bg-rose-50 text-rose-500 flex items-center justify-center shrink-0">
                  <XCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">
                    Mapping Nonaktif
                  </p>
                  <p className="text-lg font-extrabold text-[#0f3d56] mt-0.5 tabular-nums">
                    {mapStats.nonaktif}
                  </p>
                </div>
              </div>

              {/* Kartu Info Mapping Produk Pemasok */}
              <div className="rounded-xl border border-[#b8e6ef] bg-[#edf7fc]/65 px-4 py-3.5 flex items-start gap-3">
                <Info className="w-4 h-4 text-[#008ba6] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-extrabold text-[#0f3d56]">
                    Mapping Produk Pemasok
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    Hubungkan produk dari Master Produk dengan pemasok, harga,
                    dan ketentuan pembelian.
                  </p>
                </div>
              </div>
            </div>

            {/* Toolbar Pencarian, Filter Pemasok, Filter Status, Ekspor & + Mapping Baru */}
            <div className="rounded-xl border border-slate-200/80 bg-white p-3 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={mapSearch}
                  onChange={(e) => {
                    setMapSearch(e.target.value);
                    setMapPage(1);
                  }}
                  placeholder="Cari produk (nama atau kode produk)..."
                  className="w-full pl-10 pr-8 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
                {mapSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setMapSearch('');
                      setMapPage(1);
                    }}
                    aria-label="Hapus pencarian mapping"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="relative">
                  <select
                    aria-label="Filter pemasok mapping"
                    value={mapSupplierFilter}
                    onChange={(e) => {
                      setMapSupplierFilter(e.target.value);
                      setMapPage(1);
                    }}
                    className="appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="all">Semua Pemasok</option>
                    {supplierFilterOptions.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.nama}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <div className="relative">
                  <select
                    aria-label="Filter status mapping"
                    value={mapStatusFilter}
                    onChange={(e) => {
                      setMapStatusFilter(
                        e.target.value as 'all' | PemasokStatus,
                      );
                      setMapPage(1);
                    }}
                    className="appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="all">Semua Status</option>
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button
                  type="button"
                  onClick={handleExportMappingsCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>Ekspor</span>
                </button>

                <button
                  type="button"
                  onClick={openNewMappingModal}
                  disabled={!bisaKelola}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] active:bg-[#005787] text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Mapping Baru</span>
                </button>
              </div>
            </div>

            {/* Tabel Mapping Produk Pemasok */}
            <div className="rounded-xl border border-slate-200/90 overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[900px]">
                <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3 w-12">NO</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleMapSort('produkNama')}
                        className="inline-flex items-center gap-1 text-[#008ba6] hover:text-[#006b80] cursor-pointer"
                      >
                        <span>PRODUK</span>
                        <ArrowUpDown className="w-3 h-3 text-[#008ba6]" />
                      </button>
                    </th>
                    <th className="px-4 py-3">KODE PRODUK</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleMapSort('pemasokNama')}
                        className="inline-flex items-center gap-1 hover:text-[#0f3d56] cursor-pointer"
                      >
                        <span>PEMASOK</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleMapSort('hargaBeli')}
                        className="inline-flex items-center gap-1 hover:text-[#0f3d56] cursor-pointer"
                      >
                        <span>HARGA BELI</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                    <th className="px-4 py-3">SATUAN</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleMapSort('moq')}
                        className="inline-flex items-center gap-1 hover:text-[#0f3d56] cursor-pointer"
                      >
                        <span>MOQ</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleMapSort('status')}
                        className="inline-flex items-center gap-1 hover:text-[#0f3d56] cursor-pointer"
                      >
                        <span>STATUS</span>
                        <ArrowUpDown className="w-3 h-3 text-slate-400" />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-left">AKSI</th>
                  </tr>
                </thead>

                <tbody className={`divide-y divide-slate-200/70 text-xs${daftarMapping.refreshing ? ' opacity-60 transition-opacity' : ' transition-opacity'}`}>
                  {paginatedMappings.length === 0 ? (
                    <tr>
                      <td
                        colSpan={9}
                        className="py-12 px-4 text-center text-slate-400"
                      >
                        {daftarMapping.loading
                          ? 'Memuat mapping…'
                          : mapSearch || mapStatusFilter !== 'all' || mapSupplierFilter !== 'all'
                            ? 'Tidak ada mapping yang sesuai filter.'
                            : 'Belum ada mapping produk pemasok. Tambahkan lewat tombol Mapping Baru.'}
                      </td>
                    </tr>
                  ) : (
                    paginatedMappings.map((item, idx) => {
                      const rowNumber = (safeMapPage - 1) * mapPerPage + idx + 1;

                      return (
                        <tr
                          key={item.id}
                          className="bg-white hover:bg-slate-50/70 transition-colors"
                        >
                          {/* NO */}
                          <td className="px-4 py-4 align-middle text-slate-500 tabular-nums whitespace-nowrap">
                            {rowNumber}
                          </td>

                          {/* PRODUK */}
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            <div className="inline-flex items-center gap-2.5">
                              <span className="w-6 h-6 rounded-md bg-[#edf7fc] text-[#008ba6] flex items-center justify-center shrink-0">
                                <Link2 className="w-3.5 h-3.5" />
                              </span>
                              <span className="font-bold text-[#0f3d56]">
                                {item.produkNama}
                              </span>
                            </div>
                          </td>

                          {/* KODE PRODUK */}
                          <td className="px-4 py-4 align-middle font-mono text-[11px] text-slate-400 whitespace-nowrap">
                            {item.kodeProduk}
                          </td>

                          {/* PEMASOK */}
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <Store className="w-3.5 h-3.5 text-[#008ba6] shrink-0" />
                              <span className="font-bold text-[#0f3d56]">
                                {item.pemasokNama}
                              </span>
                              {!item.pemasokAktif && (
                                <span className="text-[10px] font-semibold text-rose-500">diarsipkan</span>
                              )}
                            </div>
                          </td>

                          {/* HARGA BELI */}
                          <td className="px-4 py-4 align-middle font-extrabold text-[#0f3d56] tabular-nums whitespace-nowrap">
                            {formatRupiah(item.hargaBeli)}
                          </td>

                          {/* SATUAN */}
                          <td className="px-4 py-4 align-middle text-[#0f3d56] font-medium whitespace-nowrap">
                            {item.satuan}
                          </td>

                          {/* MOQ */}
                          <td className="px-4 py-4 align-middle text-[#0f3d56] font-medium tabular-nums whitespace-nowrap">
                            {item.moq}
                          </td>

                          {/* STATUS */}
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            {item.status === 'aktif' ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 text-[11px] font-bold">
                                Aktif
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-rose-50 border border-rose-200/80 text-rose-600 text-[11px] font-bold">
                                Nonaktif
                              </span>
                            )}
                          </td>

                          {/* AKSI */}
                          <td className="px-4 py-4 align-middle whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setDetailMapping(item)}
                                aria-label={`Detail ${item.produkNama}`}
                                className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => bukaUbahMapping(item)}
                                disabled={!bisaKelola}
                                aria-label={`Ubah ${item.produkNama}`}
                                className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-600 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDeleteMapping(item)}
                                disabled={!bisaKelola}
                                aria-label={`Hapus ${item.produkNama}`}
                                className="w-7 h-7 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 inline-flex items-center justify-center text-rose-500 transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Mapping */}
            <div className="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span>
                  {mapTotalItems === 0
                    ? '0'
                    : `${(safeMapPage - 1) * mapPerPage + 1}–${Math.min(
                        safeMapPage * mapPerPage,
                        mapTotalItems,
                      )}`}{' '}
                  dari{' '}
                  <strong className="font-bold text-[#0f3d56]">
                    {mapTotalItems}
                  </strong>{' '}
                  Mapping
                </span>

                <div className="flex items-center gap-2">
                  <span>Per Halaman</span>
                  <div className="relative">
                    <select
                      aria-label="Jumlah baris mapping per halaman"
                      value={mapPageSize}
                      onChange={(e) => {
                        setMapPageSize(Number(e.target.value));
                        setMapPage(1);
                      }}
                      className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setMapPage(1)}
                  disabled={safeMapPage <= 1}
                  aria-label="Halaman pertama mapping"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMapPage((p) => Math.max(1, p - 1))}
                  disabled={safeMapPage <= 1}
                  aria-label="Halaman sebelumnya mapping"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                {Array.from({ length: mapTotalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setMapPage(page)}
                      className={`w-7 h-7 rounded-lg border text-xs font-bold cursor-pointer ${
                        page === safeMapPage
                          ? 'bg-[#edf7fc] border-[#009bb8] text-[#008ba6]'
                          : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {page}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  onClick={() =>
                    setMapPage((p) => Math.min(mapTotalPages, p + 1))
                  }
                  disabled={safeMapPage >= mapTotalPages}
                  aria-label="Halaman berikutnya mapping"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setMapPage(mapTotalPages)}
                  disabled={safeMapPage >= mapTotalPages}
                  aria-label="Halaman terakhir mapping"
                  className="w-7 h-7 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Banner Alur Mapping Produk di Bawah Tabel */}
            <div className="pt-2">
              <div className="rounded-xl border border-slate-200/90 bg-slate-50/40 p-3 flex flex-col xl:flex-row items-stretch xl:items-center gap-2.5">
                {/* Step 0: Alur Mapping Produk */}
                <div className="rounded-xl border border-[#b8e6ef] bg-[#edf7fc]/80 px-3.5 py-2.5 flex items-center gap-2.5 shrink-0">
                  <Link2 className="w-4 h-4 text-[#008ba6] shrink-0" />
                  <div>
                    <p className="text-xs font-extrabold text-[#0f3d56]">
                      Alur Mapping Produk
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      Keterkaitan data dalam proses pengadaan.
                    </p>
                  </div>
                </div>

                {/* Step 1: Master Produk */}
                <div className="flex-1 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 flex items-center gap-2.5">
                  <Box className="w-4 h-4 text-[#008ba6] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0f3d56] truncate">
                      Master Produk
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                      Data produk/obat
                    </p>
                  </div>
                </div>

                <span className="hidden xl:inline text-slate-400 text-xs font-semibold shrink-0">
                  &rarr;
                </span>

                {/* Step 2: Master Pemasok */}
                <div className="flex-1 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 flex items-center gap-2.5">
                  <Store className="w-4 h-4 text-[#008ba6] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0f3d56] truncate">
                      Master Pemasok
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                      Data vendor
                    </p>
                  </div>
                </div>

                <span className="hidden xl:inline text-slate-400 text-xs font-semibold shrink-0">
                  &rarr;
                </span>

                {/* Step 3: Mapping Produk Pemasok */}
                <div className="flex-1 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 flex items-center gap-2.5">
                  <Link2 className="w-4 h-4 text-[#008ba6] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0f3d56] truncate">
                      Mapping Produk Pemasok
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                      Produk, pemasok, harga, satuan, MOQ, dan lead time
                    </p>
                  </div>
                </div>

                <span className="hidden xl:inline text-slate-400 text-xs font-semibold shrink-0">
                  &rarr;
                </span>

                {/* Step 4: Digunakan di Pengadaan */}
                <div className="flex-1 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 flex items-center gap-2.5">
                  <ShoppingCart className="w-4 h-4 text-[#008ba6] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0f3d56] truncate">
                      Digunakan di Pengadaan
                    </p>
                    <p className="text-[10px] text-slate-400 truncate mt-0.5">
                      PR &rarr; PO &rarr; Penerimaan &rarr; Faktur &rarr;
                      Pembayaran
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          2. MODAL DETAIL PEMASOK
         ===================================================================== */}
      {detailPemasok && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  DETAIL PEMASOK
                </p>
                <h2 className="text-base font-extrabold text-[#0f3d56]">
                  {detailPemasok.nama}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailPemasok(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] font-bold text-slate-400">Kode</p>
                  <p className="font-mono font-bold text-[#0f3d56] mt-0.5">
                    {detailPemasok.kode}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    Tempo Pembayaran
                  </p>
                  <p className="font-bold text-[#0f3d56] mt-0.5 tabular-nums">
                    {detailPemasok.tempoHari} hari
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">Jenis</p>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {detailPemasok.jenisLabel}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    Telepon / Email
                  </p>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {detailPemasok.telepon || detailPemasok.email || '—'}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-slate-400">Alamat</p>
                <p className="text-slate-600 mt-0.5 leading-relaxed">
                  {detailPemasok.alamat || 'Belum diisi'}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailPemasok(null)}
                  className="px-4 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] text-white font-bold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          3. MODAL TAMBAH / UBAH PEMASOK
         ===================================================================== */}
      {(isCreatingPemasok || editingPemasok) && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  {isCreatingPemasok ? 'TAMBAH PEMASOK BARU' : 'UBAH PEMASOK'}
                </p>
                <h2 className="text-base font-extrabold text-[#0f3d56]">
                  {isCreatingPemasok
                    ? 'Registrasi Vendor Pemasok'
                    : editingPemasok?.nama}
                </h2>
              </div>
              <button
                type="button"
                onClick={tutupFormPemasok}
                aria-label="Tutup"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={
                isCreatingPemasok ? handleSaveNewPemasok : handleSaveEditPemasok
              }
              className="p-5 space-y-3.5"
            >
              {(() => {
                const f = isCreatingPemasok ? newPemasok : editingPemasok;
                if (!f) return null;
                const ubah = (u: Partial<PemasokForm>) =>
                  isCreatingPemasok
                    ? setNewPemasok({ ...newPemasok, ...u })
                    : editingPemasok && setEditingPemasok({ ...editingPemasok, ...u });
                return (
                  <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pemasok-kode" className="block font-bold text-[#0f3d56] mb-1">
                    Kode Pemasok
                  </label>
                  <input
                    id="pemasok-kode"
                    type="text"
                    required={!isCreatingPemasok}
                    maxLength={20}
                    value={f.kode}
                    placeholder={isCreatingPemasok ? 'Otomatis (SUP-000001)' : undefined}
                    onChange={(e) => ubah({ kode: e.target.value.toUpperCase() })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 font-mono text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <GalatIsian pesan={galat.kode} />
                </div>

                <div>
                  <label htmlFor="pemasok-nama" className="block font-bold text-[#0f3d56] mb-1">
                    Nama Pemasok
                  </label>
                  <input
                    id="pemasok-nama"
                    type="text"
                    required
                    maxLength={150}
                    value={f.nama}
                    onChange={(e) => ubah({ nama: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <GalatIsian pesan={galat.nama} />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="pemasok-jenis" className="block font-bold text-[#0f3d56] mb-1">
                    Jenis
                  </label>
                  <select
                    id="pemasok-jenis"
                    value={f.jenis}
                    onChange={(e) => ubah({ jenis: e.target.value as JenisPemasok })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  >
                    {opsi.jenis.map((j) => (
                      <option key={j.value} value={j.value}>
                        {j.label}
                      </option>
                    ))}
                  </select>
                  <GalatIsian pesan={galat.jenis} />
                </div>

                <div>
                  <label htmlFor="pemasok-tempo" className="block font-bold text-[#0f3d56] mb-1">
                    Tempo (hari)
                  </label>
                  <input
                    id="pemasok-tempo"
                    type="number"
                    min={0}
                    max={365}
                    value={f.tempoHari}
                    onChange={(e) => ubah({ tempoHari: Number(e.target.value) || 0 })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs tabular-nums text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <GalatIsian pesan={galat.tempoHari} />
                </div>

                <div>
                  <label htmlFor="pemasok-status" className="block font-bold text-[#0f3d56] mb-1">
                    Status
                  </label>
                  <select
                    id="pemasok-status"
                    value={f.status}
                    onChange={(e) => ubah({ status: e.target.value as PemasokStatus })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="pemasok-telepon" className="block font-bold text-[#0f3d56] mb-1">
                    No. Telepon
                  </label>
                  <input
                    id="pemasok-telepon"
                    type="tel"
                    maxLength={20}
                    value={f.telepon}
                    onChange={(e) => ubah({ telepon: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <GalatIsian pesan={galat.telepon} />
                </div>

                <div>
                  <label htmlFor="pemasok-email" className="block font-bold text-[#0f3d56] mb-1">
                    Email
                  </label>
                  <input
                    id="pemasok-email"
                    type="email"
                    maxLength={150}
                    value={f.email}
                    onChange={(e) => ubah({ email: e.target.value })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <GalatIsian pesan={galat.email} />
                </div>
              </div>

              <div>
                <label htmlFor="pemasok-alamat" className="block font-bold text-[#0f3d56] mb-1">
                  Alamat
                </label>
                <textarea
                  id="pemasok-alamat"
                  rows={2}
                  maxLength={255}
                  value={f.alamat}
                  onChange={(e) => ubah({ alamat: e.target.value })}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                />
                <GalatIsian pesan={galat.alamat} />
              </div>
                  </>
                );
              })()}

              {galat.umum && (
                <p role="alert" className="text-[11px] text-rose-600">
                  {galat.umum}
                </p>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={tutupFormPemasok}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={proses}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {proses && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          4. MODAL DETAIL MAPPING PRODUK PEMASOK
         ===================================================================== */}
      {detailMapping && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  DETAIL MAPPING PRODUK
                </p>
                <h2 className="text-base font-extrabold text-[#0f3d56]">
                  {detailMapping.produkNama}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetailMapping(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    Kode Produk
                  </p>
                  <p className="font-mono font-bold text-[#0f3d56] mt-0.5">
                    {detailMapping.kodeProduk}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    Pemasok
                  </p>
                  <p className="font-bold text-[#0f3d56] mt-0.5">
                    {detailMapping.pemasokNama}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    Harga Beli
                  </p>
                  <p className="font-extrabold text-[#0f3d56] mt-0.5 tabular-nums">
                    {formatRupiah(detailMapping.hargaBeli)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    Satuan &amp; MOQ
                  </p>
                  <p className="font-semibold text-slate-700 mt-0.5 tabular-nums">
                    {detailMapping.satuan} &middot; MOQ {detailMapping.moq}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    Lead Time
                  </p>
                  <p className="font-semibold text-slate-700 mt-0.5 tabular-nums">
                    {detailMapping.leadTimeHari !== null ? `${detailMapping.leadTimeHari} hari` : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400">
                    Status
                  </p>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {detailMapping.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                    {!detailMapping.pemasokAktif && ' (pemasok diarsipkan)'}
                    {!detailMapping.produkAktif && ' (produk nonaktif)'}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailMapping(null)}
                  className="px-4 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] text-white font-bold cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          5. MODAL TAMBAH / UBAH MAPPING PRODUK PEMASOK
         ===================================================================== */}
      {(isCreatingMapping || editingMapping) && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden text-xs">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  {isCreatingMapping ? 'MAPPING BARU' : 'UBAH MAPPING'}
                </p>
                <h2 className="text-base font-extrabold text-[#0f3d56]">
                  {isCreatingMapping
                    ? 'Hubungkan Produk dengan Pemasok'
                    : editingMapping?.produkNama}
                </h2>
              </div>
              <button
                type="button"
                onClick={tutupFormMapping}
                aria-label="Tutup"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={
                isCreatingMapping ? handleSaveNewMapping : handleSaveEditMapping
              }
              className="p-5 space-y-3.5"
            >
              {formMapping && (
                <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-[#0f3d56] mb-1">
                    Nama Produk
                  </label>
                  <PilihProduk
                    nilai={formMapping.produkNama}
                    onKetik={(teks) =>
                      setFormMapping({ produkNama: teks, produkId: '', kodeProduk: '', satuanOpsi: [], satuan: '' })
                    }
                    onPilih={(p) =>
                      setFormMapping({
                        produkId: p.id,
                        produkNama: p.nama,
                        kodeProduk: p.kode,
                        satuanOpsi: p.satuan,
                        satuan: p.satuan[0] ?? '',
                      })
                    }
                  />
                  <GalatIsian pesan={galat.produkId} />
                </div>

                <div>
                  <label htmlFor="mapping-kode" className="block font-bold text-[#0f3d56] mb-1">
                    Kode Produk
                  </label>
                  <input
                    id="mapping-kode"
                    type="text"
                    readOnly
                    value={formMapping.kodeProduk}
                    placeholder="Terisi dari Master Produk"
                    className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3 py-2 font-mono text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="mapping-pemasok" className="block font-bold text-[#0f3d56] mb-1">
                    Pemasok
                  </label>
                  <select
                    id="mapping-pemasok"
                    required
                    value={formMapping.pemasokId}
                    onChange={(e) => setFormMapping({ pemasokId: e.target.value })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  >
                    <option value="">Pilih pemasok</option>
                    {opsiPemasokForm.map((sup) => (
                      <option key={sup.id} value={sup.id}>
                        {sup.status === 'aktif' ? sup.nama : `${sup.nama} (diarsipkan)`}
                      </option>
                    ))}
                  </select>
                  <GalatIsian pesan={galat.pemasokId} />
                </div>

                <div>
                  <label htmlFor="mapping-harga" className="block font-bold text-[#0f3d56] mb-1">
                    Harga Beli (Rp)
                  </label>
                  <input
                    id="mapping-harga"
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={formMapping.hargaBeli}
                    onChange={(e) => setFormMapping({ hargaBeli: Number(e.target.value) || 0 })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs tabular-nums text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <GalatIsian pesan={galat.hargaBeli} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="mapping-satuan" className="block font-bold text-[#0f3d56] mb-1">
                    Satuan
                  </label>
                  {formMapping.satuanOpsi.length > 0 ? (
                    <select
                      id="mapping-satuan"
                      required
                      value={formMapping.satuan}
                      onChange={(e) => setFormMapping({ satuan: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                    >
                      {formMapping.satuanOpsi.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="mapping-satuan"
                      type="text"
                      required
                      maxLength={30}
                      value={formMapping.satuan}
                      placeholder={formMapping.produkId ? 'Mis. Box' : 'Pilih produk dulu'}
                      onChange={(e) => setFormMapping({ satuan: e.target.value })}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                    />
                  )}
                  <GalatIsian pesan={galat.satuan} />
                </div>

                <div>
                  <label htmlFor="mapping-moq" className="block font-bold text-[#0f3d56] mb-1">
                    MOQ
                  </label>
                  <input
                    id="mapping-moq"
                    type="number"
                    min={0}
                    value={formMapping.moq}
                    onChange={(e) => setFormMapping({ moq: Number(e.target.value) || 0 })}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs tabular-nums text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <GalatIsian pesan={galat.moq} />
                </div>

                <div>
                  <label htmlFor="mapping-lead" className="block font-bold text-[#0f3d56] mb-1">
                    Lead Time (hari)
                  </label>
                  <input
                    id="mapping-lead"
                    type="number"
                    min={0}
                    max={365}
                    value={formMapping.leadTimeHari ?? ''}
                    placeholder="Opsional"
                    onChange={(e) =>
                      setFormMapping({ leadTimeHari: e.target.value === '' ? null : Number(e.target.value) || 0 })
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs tabular-nums text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  />
                  <GalatIsian pesan={galat.leadTimeHari} />
                </div>

                <div>
                  <label htmlFor="mapping-status" className="block font-bold text-[#0f3d56] mb-1">
                    Status
                  </label>
                  <select
                    id="mapping-status"
                    value={formMapping.status}
                    onChange={(e) => setFormMapping({ status: e.target.value as PemasokStatus })}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8]"
                  >
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                </div>
              </div>
                </>
              )}

              {galat.umum && (
                <p role="alert" className="text-[11px] text-rose-600">
                  {galat.umum}
                </p>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={tutupFormMapping}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={proses}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0077b6] hover:bg-[#00669e] text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {proses && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Simpan Mapping
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {konfirmasi && (
        <DialogKonfirmasi
          k={konfirmasi}
          onTutup={() => setKonfirmasi(null)}
          onGalat={(p) => beriTahu(p, true)}
        />
      )}
    </div>
  );
}