'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArrowRight,
  Check,
  ChevronDown,
  Clock,
  Download,
  FileSpreadsheet,
  History,
  Pill,
  Plus,
  RotateCcw,
  Search,
  SquarePen,
  Tag,
  Upload,
  User,
  X,
} from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Notice, type NoticeState } from '../../components/Notice';
import { RowActionMenu } from '../../components/RowActionMenu';
import { kelasMemuatUlang, useDebouncedValue, useServerList } from '../../components/useServerList';
import { KOLOM_TARIF, bacaCsv, imporBertahap, ringkasImpor, templateTarif, unduhBlob } from '../../services/csvFarmasi';
import {
  eksporTarif,
  fetchOpsiProduk,
  imporTarif,
  fetchRiwayatTarif,
  fetchTarif,
  pesanError,
  simpanTarif,
  ubahStatusTarif,
} from '../../services/farmasiApi';
import type {
  OpsiProdukTarif,
  PenjaminFarmasi,
  RiwayatTarifFarmasi,
  SimpanTarifPayload,
  TarifFarmasi,
} from '@/types/domain/farmasi';
import { StatusBadge } from '../../components/StatusBadge';
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
} from '../../components/TablePagination';

export type TariffStatus = 'Aktif' | 'Nonaktif' | 'Diarsipkan';
export type TaxBehavior =
  | 'Pajak di Luar Pendapatan'
  | 'Pajak Termasuk di Harga';
export type TariffHistoryAction =
  | 'Tarif Baru'
  | 'Perubahan Tarif'
  | 'Perubahan Status';

export interface MasterProductRef {
  id: string;
  kode: string;
  nama: string;
  defaultUnit: string;
  unitLabel: string;
}

export interface DrugTariffItem {
  id: string;
  produkId: string;
  kodeObat: string;
  namaObat: string;
  penjamin: string;
  satuan: string;
  satuanLabel: string;
  tarif: number;
  diskonPersen: number;
  pajakPersen: number;
  jenisPajak: string;
  perlakuanPendapatan: TaxBehavior;
  berlakuMulai: string;
  berlakuSampai: string;
  sumberTarif: string;
  catatan: string;
  status: TariffStatus;
}

export interface TariffHistoryItem {
  id: string;
  waktu: string;
  kodeObat: string;
  namaObat: string;
  penjamin: string;
  satuan: string;
  jenisPerubahan: TariffHistoryAction;
  tarifLama: number | null;
  tarifBaru: number;
  masaBerlaku: string;
  statusBaru: TariffStatus;
  keterangan: string;
  oleh: string;
}

// Sama dengan enum backend App\Enums\Patient\Penjamin.
const PENJAMIN_OPTIONS: PenjaminFarmasi[] = [
  'Umum',
  'BPJS Kesehatan',
  'Asuransi Swasta',
];

const SATUAN_JUAL_OPTIONS = [
  { value: 'Tablet', label: 'Tablet · TAB' },
  { value: 'Kapsul', label: 'Kapsul · CAP' },
  { value: 'Botol', label: 'Botol · BTL' },
  { value: 'Strip', label: 'Strip · STR' },
  { value: 'Box', label: 'Box · BOX' },
  { value: 'Ampul', label: 'Ampul · AMP' },
  { value: 'mg', label: 'mg · MG' },
];

const JENIS_PAJAK_OPTIONS = [
  { value: 'none', label: 'none' },
  { value: 'ppn', label: 'PPN 11%' },
  { value: 'pph', label: 'PPh Final' },
];

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

function formatWaktu(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  const datePart = d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const timePart = d.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  return `${datePart}, ${timePart}`;
}

function hariIni(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const labelSatuan = (satuan: string) =>
  SATUAN_JUAL_OPTIONS.find((o) => o.value.toLowerCase() === satuan.toLowerCase())?.label ?? satuan;

function tarifDariApi(t: TarifFarmasi): DrugTariffItem {
  return {
    id: String(t.id),
    produkId: String(t.produkId),
    kodeObat: t.kodeObat,
    namaObat: t.namaObat,
    penjamin: t.penjamin,
    satuan: t.satuan,
    satuanLabel: labelSatuan(t.satuan),
    tarif: t.tarif,
    diskonPersen: t.diskonPersen,
    pajakPersen: t.pajakPersen,
    jenisPajak: t.jenisPajak,
    perlakuanPendapatan: t.perlakuanPajak as TaxBehavior,
    berlakuMulai: t.berlakuMulai,
    berlakuSampai: t.berlakuSampai ?? '',
    sumberTarif: t.sumber ?? '',
    catatan: t.catatan ?? '',
    status: t.status,
  };
}

function riwayatDariApi(h: RiwayatTarifFarmasi): TariffHistoryItem {
  return {
    id: String(h.id),
    waktu: formatWaktu(h.waktu),
    kodeObat: h.kodeObat,
    namaObat: h.namaObat,
    penjamin: h.penjamin,
    satuan: h.satuan,
    jenisPerubahan: h.jenisPerubahan,
    tarifLama: h.tarifLama,
    tarifBaru: h.tarifBaru,
    masaBerlaku: h.masaBerlaku,
    statusBaru: h.statusBaru as TariffStatus,
    keterangan: h.keterangan,
    oleh: h.oleh,
  };
}

export default function TarifObatFarmasi() {
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const [saving, setSaving] = useState(false);
  const [masterObat, setMasterObat] = useState<OpsiProdukTarif[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [sibukCsv, setSibukCsv] = useState(false);

  // Filter & Pagination State — Tabel Tarif Utama
  const [searchQuery, setSearchQuery] = useState('');
  const [penjaminFilter, setPenjaminFilter] = useState<string>('Semua');
  const [statusFilter, setStatusFilter] = useState<'Semua' | TariffStatus>(
    'Semua',
  );
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [currentPage, setCurrentPage] = useState(1);

  // Filter & Pagination State — Tabel Riwayat Perubahan Tarif
  const [historySearch, setHistorySearch] = useState('');
  const [historyActionFilter, setHistoryActionFilter] = useState<
    'Semua' | TariffHistoryAction
  >('Semua');
  const [historyPageSize, setHistoryPageSize] =
    useState<number>(DEFAULT_PAGE_SIZE);
  const [historyPage, setHistoryPage] = useState(1);

  // Modal Tambah / Edit Tarif Obat
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTariff, setEditingTariff] = useState<DrugTariffItem | null>(
    null,
  );

  // Form State
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductCode, setSelectedProductCode] = useState(''); // id produk
  const [formPenjamin, setFormPenjamin] = useState('Umum');
  const [formSatuan, setFormSatuan] = useState('Tablet');
  const [formHargaJual, setFormHargaJual] = useState('');
  const [formDiskon, setFormDiskon] = useState('0');
  const [formPajak, setFormPajak] = useState('0');
  const [formJenisPajak, setFormJenisPajak] = useState('none');
  const [formPerlakuanPendapatan, setFormPerlakuanPendapatan] =
    useState<TaxBehavior>('Pajak di Luar Pendapatan');
  const [formBerlakuMulai, setFormBerlakuMulai] = useState('');
  const [formBerlakuSampai, setFormBerlakuSampai] = useState('');
  const [formStatus, setFormStatus] = useState<TariffStatus>('Aktif');
  const [formSumberTarif, setFormSumberTarif] = useState('');
  const [formCatatan, setFormCatatan] = useState('');

  const masterObatList: MasterProductRef[] = useMemo(
    () =>
      masterObat.map((p) => ({
        id: String(p.id),
        kode: p.kode,
        nama: p.nama,
        defaultUnit: p.satuanDasar ?? '',
        unitLabel: p.satuanDasar ? labelSatuan(p.satuanDasar) : '',
      })),
    [masterObat],
  );

  useEffect(() => {
    fetchOpsiProduk()
      .then(setMasterObat)
      .catch((e) => setNotice({ type: 'error', text: pesanError(e, 'Gagal memuat daftar produk.') }));
  }, []);

  const filteredMasterProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    const hasil = !q
      ? masterObatList
      : masterObatList.filter(
          (p) =>
            p.kode.toLowerCase().includes(q) || p.nama.toLowerCase().includes(q),
        );
    // Produk yang sedang dipilih tetap ada di daftar agar pilihan tidak hilang.
    const terpilih = masterObatList.find((p) => p.id === selectedProductCode);
    return terpilih && !hasil.includes(terpilih) ? [terpilih, ...hasil] : hasil;
  }, [productSearch, masterObatList, selectedProductCode]);

  /** Satuan dasar + kemasan aktif produk terpilih, lalu daftar umum. */
  const satuanJualOptions = useMemo(() => {
    const produk = masterObat.find((p) => String(p.id) === selectedProductCode);
    const milikProduk = produk ? [produk.satuanDasar, ...produk.kemasan].filter((x): x is string => Boolean(x)) : [];
    const opsi = milikProduk.map((v) => ({ value: v, label: labelSatuan(v) }));
    for (const o of SATUAN_JUAL_OPTIONS) {
      if (!opsi.some((x) => x.value.toLowerCase() === o.value.toLowerCase())) opsi.push(o);
    }
    if (formSatuan && !opsi.some((x) => x.value === formSatuan)) opsi.push({ value: formSatuan, label: formSatuan });
    return opsi;
  }, [masterObat, selectedProductCode, formSatuan]);

  const q = useDebouncedValue(searchQuery);
  const penjaminApi = penjaminFilter === 'Semua' ? '' : penjaminFilter;
  const statusApi =
    statusFilter === 'Semua' ? '' : (statusFilter.toLowerCase() as 'aktif' | 'nonaktif' | 'diarsipkan');
  const tarifList = useServerList<DrugTariffItem>(
    async () => {
      const res = await fetchTarif({ q, penjamin: penjaminApi, status: statusApi, page: currentPage, limit: pageSize });
      return { ...res, data: res.data.map(tarifDariApi) };
    },
    `${q}|${penjaminApi}|${statusApi}|${currentPage}|${pageSize}`,
    (text) => setNotice({ type: 'error', text }),
  );
  const paginatedTariffs = tarifList.items;
  const totalCount = tarifList.meta.totalData;
  const safePage = Math.min(currentPage, Math.max(1, tarifList.meta.lastPage));

  const hq = useDebouncedValue(historySearch);
  const jenisApi = historyActionFilter === 'Semua' ? '' : historyActionFilter;
  const riwayatList = useServerList<TariffHistoryItem>(
    async () => {
      const res = await fetchRiwayatTarif({ q: hq, jenisPerubahan: jenisApi, page: historyPage, limit: historyPageSize });
      return { ...res, data: res.data.map(riwayatDariApi) };
    },
    `${hq}|${jenisApi}|${historyPage}|${historyPageSize}`,
    (text) => setNotice({ type: 'error', text }),
  );
  const paginatedHistory = riwayatList.items;
  const historyTotalCount = riwayatList.meta.totalData;
  const safeHistoryPage = Math.min(historyPage, Math.max(1, riwayatList.meta.lastPage));

  const muatUlangSemua = () => {
    tarifList.reload();
    riwayatList.reload();
  };

  const resetFormFields = () => {
    setProductSearch('');
    const pertama = masterObatList[0];
    setSelectedProductCode(pertama?.id ?? '');
    setFormPenjamin('Umum');
    setFormSatuan(pertama?.defaultUnit || 'Tablet');
    setFormHargaJual('');
    setFormDiskon('0');
    setFormPajak('0');
    setFormJenisPajak('none');
    setFormPerlakuanPendapatan('Pajak di Luar Pendapatan');
    setFormBerlakuMulai(hariIni());
    setFormBerlakuSampai('');
    setFormStatus('Aktif');
    setFormSumberTarif('');
    setFormCatatan('');
  };

  const openCreateModal = () => {
    setEditingTariff(null);
    resetFormFields();
    setIsModalOpen(true);
  };

  const openEditModal = (item: DrugTariffItem) => {
    setEditingTariff(item);
    setProductSearch(item.namaObat);
    setSelectedProductCode(item.produkId);
    setFormPenjamin(item.penjamin);
    setFormSatuan(item.satuan);
    setFormHargaJual(String(item.tarif));
    setFormDiskon(String(item.diskonPersen));
    setFormPajak(String(item.pajakPersen));
    setFormJenisPajak(item.jenisPajak || 'none');
    setFormPerlakuanPendapatan(item.perlakuanPendapatan);
    setFormBerlakuMulai(item.berlakuMulai);
    setFormBerlakuSampai(item.berlakuSampai);
    setFormStatus(item.status);
    setFormSumberTarif(item.sumberTarif);
    setFormCatatan(item.catatan);
    setIsModalOpen(true);
  };

  const handleSelectMasterProduct = (id: string) => {
    setSelectedProductCode(id);
    const found = masterObatList.find((p) => p.id === id);
    if (found?.defaultUnit) {
      setFormSatuan(found.defaultUnit);
    }
  };

  // ── Template, ekspor & impor CSV ──
  const handleTemplate = () => unduhBlob('template-tarif-obat.csv', templateTarif());

  /** Ekspor dibuat server, mengikuti pencarian & filter penjamin/status yang aktif. */
  const handleEkspor = async () => {
    if (sibukCsv) return;
    setSibukCsv(true);
    setNotice({ type: 'info', text: 'Menyiapkan file ekspor…' });
    try {
      unduhBlob('tarif-obat.csv', await eksporTarif({ q, penjamin: penjaminApi, status: statusApi }));
      setNotice({ type: 'success', text: 'File ekspor diunduh.' });
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal mengekspor data.') });
    } finally {
      setSibukCsv(false);
    }
  };

  /** Kunci baris = kode obat + penjamin + satuan + berlaku mulai: sama -> diubah, selain itu tarif baru. */
  const handleImpor = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || sibukCsv) return;

    const { rows, headerValid } = bacaCsv(await file.text(), KOLOM_TARIF, ['kode_obat']);
    if (!headerValid || rows.length === 0) {
      setNotice({
        type: 'error',
        text: 'File tidak dapat dibaca. Gunakan header sesuai template (kode_obat, penjamin, satuan, tarif, …).',
      });
      return;
    }

    setSibukCsv(true);
    try {
      const hasil = await imporBertahap(rows, imporTarif, (n, total) =>
        setNotice({ type: 'info', text: `Mengimpor ${n} / ${total} baris…` }),
      );
      setNotice({
        type: hasil.gagal.length ? 'error' : 'success',
        text: `Impor selesai: ${ringkasImpor(hasil)}.`,
        detail: hasil.gagal.slice(0, 50).map((g) => `Baris ${g.baris}${g.kode ? ` (${g.kode})` : ''}: ${g.pesan}`),
      });
    } catch (err) {
      setNotice({ type: 'error', text: `Impor berhenti: ${pesanError(err)}` });
    } finally {
      setSibukCsv(false);
      setHistoryPage(1);
      muatUlangSemua();
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const numericPrice = Number(formHargaJual.replace(/[^\d]/g, ''));
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      setNotice({ type: 'error', text: 'Harga jual harus lebih dari 0.' });
      return;
    }
    if (!selectedProductCode) {
      setNotice({ type: 'error', text: 'Pilih produk master terlebih dahulu.' });
      return;
    }

    setSaving(true);
    try {
      const res = await simpanTarif(editingTariff ? Number(editingTariff.id) : null, {
        produkId: Number(selectedProductCode),
        penjamin: formPenjamin as PenjaminFarmasi,
        satuan: formSatuan,
        tarif: numericPrice,
        diskonPersen: Number(formDiskon) || 0,
        pajakPersen: Number(formPajak) || 0,
        jenisPajak: formJenisPajak as SimpanTarifPayload['jenisPajak'],
        perlakuanPajak: formPerlakuanPendapatan,
        berlakuMulai: formBerlakuMulai || hariIni(),
        berlakuSampai: formBerlakuSampai || null,
        sumber: formSumberTarif.trim() || null,
        catatan: formCatatan.trim() || null,
        status: formStatus,
      });
      setNotice({ type: 'success', text: res.message });
      setIsModalOpen(false);
      setHistoryPage(1);
      muatUlangSemua();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal menyimpan tarif.') });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleArchive = async (item: DrugTariffItem) => {
    const nextStatus: TariffStatus =
      item.status === 'Diarsipkan' ? 'Aktif' : 'Diarsipkan';
    try {
      const res = await ubahStatusTarif(Number(item.id), nextStatus);
      setNotice({ type: 'success', text: res.message });
      setHistoryPage(1);
      muatUlangSemua();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal mengubah status tarif.') });
    }
  };

  return (
    <div className="w-full font-sans text-slate-700 space-y-5">
      {/* =====================================================================
          HEADER HALAMAN: TARIF OBAT (TEMA CYAN)
         ===================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200/90 px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e6f6f9] border border-[#bfe6ee]/80 text-[10px] font-bold text-[#008ba6]">
            <Tag className="w-3 h-3 text-[#008ba6]" />
            <span>Tarif internal lokal</span>
          </div>
          <h2 className="text-base font-extrabold text-[#0f3d56] tracking-tight mt-1">
            Tarif Internal
          </h2>
        </div>

        <div className="shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white text-xs font-bold shadow-[0_1px_2px_rgba(8,145,178,0.2)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          KARTU 1: TARIF OBAT PER PENJAMIN
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.02)] overflow-hidden">
        {/* Sub-Header Kartu + Tombol Template, Ekspor Data, Impor */}
        <div className="px-5 pt-5 pb-4 flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0f3d56] tracking-tight">
              Tarif Obat per Penjamin
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tarif lokal untuk invoice internal. Tarif Umum tidak otomatis
              dipakai untuk BPJS atau Asuransi.
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Ekspor mengikuti hasil filter yang aktif; impor memperbarui tarif dengan kode obat, penjamin, satuan, dan tanggal mulai yang sama.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTemplate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200/90 hover:bg-[#e6f6f9]/60 hover:border-[#bfe6ee] text-xs font-bold text-slate-700 hover:text-[#007389] transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-[#008ba6]" />
              <span>Template</span>
            </button>

            <button
              type="button"
              onClick={handleEkspor}
              disabled={sibukCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200/90 hover:bg-[#e6f6f9]/60 hover:border-[#bfe6ee] text-xs font-bold text-slate-700 hover:text-[#007389] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <Download className="w-3.5 h-3.5 text-[#008ba6]" />
              <span>Ekspor Data</span>
            </button>

            <button
              type="button"
              onClick={() => !sibukCsv && fileInputRef.current?.click()}
              disabled={sibukCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200/90 hover:bg-[#e6f6f9]/60 hover:border-[#bfe6ee] text-xs font-bold text-slate-700 hover:text-[#007389] transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-wait"
            >
              <Upload className="w-3.5 h-3.5 text-[#008ba6]" />
              <span>Impor</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              aria-hidden="true"
              tabIndex={-1}
              onChange={handleImpor}
            />
          </div>
        </div>

        {/* Baris Pencarian & Filter Penjamin / Status */}
        <div className="px-5 pb-4 flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Cari tarif obat"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari Nama, Kode, Satuan..."
              className="w-full pl-10 pr-8 py-2 bg-white border border-slate-200/90 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Hapus pencarian tarif obat"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Filter Semua Penjamin */}
            <div className="relative">
              <select
                aria-label="Filter penjamin tarif obat"
                value={penjaminFilter}
                onChange={(e) => {
                  setPenjaminFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none bg-white border border-slate-200/90 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="Semua">Semua Penjamin</option>
                {PENJAMIN_OPTIONS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {/* Filter Semua Status */}
            <div className="relative">
              <select
                aria-label="Filter status tarif obat"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value as 'Semua' | TariffStatus);
                  setCurrentPage(1);
                }}
                className="appearance-none bg-white border border-slate-200/90 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="Semua">Semua Status</option>
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
                <option value="Diarsipkan">Diarsipkan</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Tabel Tarif Obat */}
        <div className="border-t border-slate-200/80 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[900px]">
            <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="pl-5 pr-3 py-3">OBAT</th>
                <th className="px-3 py-3">PENJAMIN</th>
                <th className="px-3 py-3">SATUAN</th>
                <th className="px-3 py-3">TARIF</th>
                <th className="px-3 py-3">MASA BERLAKU</th>
                <th className="px-3 py-3">STATUS</th>
                <th className="pl-3 pr-5 py-3 text-right">AKSI</th>
              </tr>
            </thead>

            <tbody aria-busy={tarifList.refreshing} className={`divide-y divide-slate-200/75 text-xs${kelasMemuatUlang(tarifList.refreshing)}`}>
              {tarifList.loading || paginatedTariffs.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 px-6 text-center text-slate-400"
                  >
                    {tarifList.loading
                      ? 'Memuat data tarif…'
                      : 'Tidak ada data tarif obat yang sesuai dengan filter aktif.'}
                  </td>
                </tr>
              ) : (
                paginatedTariffs.map((item) => (
                  <tr
                    key={item.id}
                    className="bg-white hover:bg-[#e6f6f9]/40 transition-colors"
                  >
                    {/* Obat */}
                    <td className="pl-5 pr-3 py-3.5 align-middle">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-[#e6f6f9] border border-[#bfe6ee]/80 text-[#008ba6] flex items-center justify-center shrink-0">
                          <Pill className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="font-extrabold text-[#0f3d56] leading-snug">
                            {item.namaObat}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {item.kodeObat}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Penjamin */}
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#e6f6f9] border border-[#bfe6ee]/80 text-[11px] font-bold text-[#008ba6]">
                        {item.penjamin}
                      </span>
                    </td>

                    {/* Satuan */}
                    <td className="px-3 py-3.5 align-middle font-bold text-slate-700 whitespace-nowrap">
                      {item.satuan}
                    </td>

                    {/* Tarif */}
                    <td className="px-3 py-3.5 align-middle font-extrabold text-[#0f3d56] tabular-nums whitespace-nowrap">
                      {formatRupiah(item.tarif)}
                    </td>

                    {/* Masa Berlaku */}
                    <td className="px-3 py-3.5 align-middle text-slate-600 tabular-nums whitespace-nowrap">
                      {item.berlakuMulai} -{' '}
                      {item.berlakuSampai ? item.berlakuSampai : 'seterusnya'}
                    </td>

                    {/* Status */}
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <StatusBadge status={item.status} />
                    </td>

                    {/* Aksi: Edit & Arsipkan */}
                    <td className="pl-3 pr-5 py-3.5 align-middle text-right whitespace-nowrap">
                      <RowActionMenu
                        label={`${item.namaObat} (${item.penjamin})`}
                        actions={[
                          {
                            label: 'Edit',
                            icon: SquarePen,
                            onSelect: () => openEditModal(item),
                          },
                          {
                            label:
                              item.status === 'Diarsipkan'
                                ? 'Aktifkan'
                                : 'Arsipkan',
                            icon: item.status === 'Diarsipkan' ? RotateCcw : Archive,
                            onSelect: () => handleToggleArchive(item),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <TablePagination
          id="tarif-obat"
          page={safePage}
          pageSize={pageSize}
          totalItems={totalCount}
          itemLabel="tarif"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </section>

      {/* =====================================================================
          KARTU 2: RIWAYAT PERUBAHAN TARIF (AUDIT TRAIL)
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.02)] overflow-hidden">
        {/* Header Riwayat + Filter */}
        <div className="px-5 pt-5 pb-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#e6f6f9] border border-[#bfe6ee]/80 text-[#008ba6] flex items-center justify-center shrink-0 mt-0.5">
              <History className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-[#0f3d56] tracking-tight">
                Riwayat Perubahan Tarif
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Catatan audit perubahan harga, penambahan tarif baru, dan status
                aktif/arsip obat.
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="relative min-w-[230px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Cari riwayat perubahan tarif"
                value={historySearch}
                onChange={(e) => {
                  setHistorySearch(e.target.value);
                  setHistoryPage(1);
                }}
                placeholder="Cari obat, penjamin, petugas..."
                className="w-full pl-8 pr-7 py-2 bg-white border border-slate-200/90 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
              {historySearch && (
                <button
                  type="button"
                  onClick={() => {
                    setHistorySearch('');
                    setHistoryPage(1);
                  }}
                  aria-label="Hapus pencarian riwayat"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="relative">
              <select
                aria-label="Filter jenis perubahan tarif"
                value={historyActionFilter}
                onChange={(e) => {
                  setHistoryActionFilter(
                    e.target.value as 'Semua' | TariffHistoryAction,
                  );
                  setHistoryPage(1);
                }}
                className="appearance-none bg-white border border-slate-200/90 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="Semua">Semua Aktivitas</option>
                <option value="Tarif Baru">Tarif Baru</option>
                <option value="Perubahan Tarif">Perubahan Tarif</option>
                <option value="Perubahan Status">Perubahan Status</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Tabel Riwayat Perubahan */}
        <div className="border-t border-slate-200/80 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="pl-5 pr-3 py-3">WAKTU &amp; PETUGAS</th>
                <th className="px-3 py-3">OBAT &amp; PENJAMIN</th>
                <th className="px-3 py-3">JENIS PERUBAHAN</th>
                <th className="px-3 py-3">PERUBAHAN TARIF</th>
                <th className="px-3 py-3">STATUS</th>
                <th className="pl-3 pr-5 py-3">KETERANGAN / SUMBER</th>
              </tr>
            </thead>

            <tbody aria-busy={riwayatList.refreshing} className={`divide-y divide-slate-200/75 text-xs${kelasMemuatUlang(riwayatList.refreshing)}`}>
              {riwayatList.loading || paginatedHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 px-6 text-center text-slate-400"
                  >
                    {riwayatList.loading
                      ? 'Memuat riwayat…'
                      : 'Belum ada riwayat perubahan tarif yang sesuai dengan filter.'}
                  </td>
                </tr>
              ) : (
                paginatedHistory.map((log) => (
                  <tr
                    key={log.id}
                    className="bg-white hover:bg-[#e6f6f9]/30 transition-colors"
                  >
                    {/* Waktu & Petugas */}
                    <td className="pl-5 pr-3 py-3.5 align-middle whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-bold text-slate-700 tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#008ba6] shrink-0" />
                        <span>{log.waktu}</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                        <User className="w-3 h-3 shrink-0" />
                        <span>{log.oleh}</span>
                      </div>
                    </td>

                    {/* Obat & Penjamin */}
                    <td className="px-3 py-3.5 align-middle">
                      <p className="font-extrabold text-[#0f3d56] leading-snug">
                        {log.namaObat}
                      </p>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                        <span className="font-mono">{log.kodeObat}</span>
                        <span>&middot;</span>
                        <span className="font-semibold text-[#008ba6]">
                          {log.penjamin}
                        </span>
                        <span>&middot;</span>
                        <span>{log.satuan}</span>
                      </div>
                    </td>

                    {/* Jenis Perubahan */}
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      {log.jenisPerubahan === 'Tarif Baru' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-[#e6f6f9] border border-[#bfe6ee]/80 text-[11px] font-bold text-[#008ba6]">
                          Tarif Baru
                        </span>
                      ) : log.jenisPerubahan === 'Perubahan Tarif' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-sky-50 border border-sky-200/80 text-[11px] font-bold text-sky-700">
                          Perubahan Tarif
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-[11px] font-bold text-amber-700">
                          Perubahan Status
                        </span>
                      )}
                    </td>

                    {/* Perubahan Tarif (Lama -> Baru) */}
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap tabular-nums">
                      {log.tarifLama !== null &&
                      log.tarifLama !== log.tarifBaru ? (
                        <div className="inline-flex items-center gap-1.5">
                          <span className="text-slate-400 line-through">
                            {formatRupiah(log.tarifLama)}
                          </span>
                          <ArrowRight className="w-3 h-3 text-[#008ba6]" />
                          <span className="font-extrabold text-[#0f3d56]">
                            {formatRupiah(log.tarifBaru)}
                          </span>
                        </div>
                      ) : (
                        <span className="font-extrabold text-[#0f3d56]">
                          {formatRupiah(log.tarifBaru)}
                        </span>
                      )}
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {log.masaBerlaku}
                      </p>
                    </td>

                    {/* Status */}
                    <td className="px-3 py-3.5 align-middle whitespace-nowrap">
                      <StatusBadge status={log.statusBaru} />
                    </td>

                    {/* Keterangan / Sumber */}
                    <td className="pl-3 pr-5 py-3.5 align-middle text-slate-600 max-w-[260px]">
                      <p className="truncate" title={log.keterangan}>
                        {log.keterangan || '-'}
                      </p>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination Riwayat */}
        <TablePagination
          id="riwayat-tarif"
          page={safeHistoryPage}
          pageSize={historyPageSize}
          totalItems={historyTotalCount}
          itemLabel="riwayat"
          onPageChange={setHistoryPage}
          onPageSizeChange={(size) => {
            setHistoryPageSize(size);
            setHistoryPage(1);
          }}
        />
      </section>

      {/* =====================================================================
          MODAL TENGAH: TAMBAH TARIF OBAT & EDIT TARIF OBAT (TEMA CYAN)
         ===================================================================== */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        eyebrow={<>Tarif internal &middot; per penjamin</>}
        title={editingTariff ? 'Edit Tarif Obat' : 'Tambah Tarif Obat'}
        description="Tarif berlaku sesuai penjamin, satuan, dan masa berlakunya."
        widthClassName="max-w-xl"
      >
        <form
              onSubmit={handleSaveForm}
              className="flex-1 flex flex-col min-h-0 text-xs"
            >
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
                {/* SECTION 1: PRODUK */}
                <div className="space-y-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                    PRODUK
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="tarif-field-1" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Cari Produk Obat
                      </label>
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input id="tarif-field-1"
                          type="text"
                          value={productSearch}
                          onChange={(e) => setProductSearch(e.target.value)}
                          placeholder="Cari Kode atau Nama Produk"
                          className="w-full border border-slate-200 rounded-lg pl-8 pr-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="tarif-field-2" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Produk Master
                      </label>
                      <div className="relative">
                        <select id="tarif-field-2"
                          value={selectedProductCode}
                          onChange={(e) =>
                            handleSelectMasterProduct(e.target.value)
                          }
                          className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#009bb8]"
                        >
                          {filteredMasterProducts.length === 0 && (
                            <option value="">Belum ada produk aktif</option>
                          )}
                          {filteredMasterProducts.map((prod) => (
                            <option key={prod.id} value={prod.id}>
                              {prod.kode} &middot; {prod.nama}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION 2: PENJAMIN, SATUAN & HARGA */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                    PENJAMIN, SATUAN &amp; HARGA
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="tarif-field-3" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Penjamin
                      </label>
                      <div className="relative">
                        <select id="tarif-field-3"
                          value={formPenjamin}
                          onChange={(e) => setFormPenjamin(e.target.value)}
                          className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#009bb8]"
                        >
                          {PENJAMIN_OPTIONS.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="tarif-field-4" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Satuan Jual Produk
                      </label>
                      <div className="relative">
                        <select id="tarif-field-4"
                          value={formSatuan}
                          onChange={(e) => setFormSatuan(e.target.value)}
                          className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#009bb8]"
                        >
                          {satuanJualOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="tarif-field-5" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                      Harga Jual per Satuan (IDR){' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input id="tarif-field-5"
                      type="number"
                      min={1}
                      required
                      value={formHargaJual}
                      onChange={(e) => setFormHargaJual(e.target.value)}
                      placeholder="Masukkan Harga Jual"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-800 tabular-nums placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                    />
                  </div>
                </div>

                {/* SECTION 3: DISKON & PAJAK */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                    DISKON &amp; PAJAK
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="tarif-field-6" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Diskon (%)
                      </label>
                      <input id="tarif-field-6"
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={formDiskon}
                        onChange={(e) => setFormDiskon(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 tabular-nums focus:outline-none focus:border-[#009bb8]"
                      />
                    </div>

                    <div>
                      <label htmlFor="tarif-field-7" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Pajak (%)
                      </label>
                      <input id="tarif-field-7"
                        type="number"
                        min={0}
                        max={100}
                        step="any"
                        value={formPajak}
                        onChange={(e) => setFormPajak(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 tabular-nums focus:outline-none focus:border-[#009bb8]"
                      />
                    </div>

                    <div>
                      <label htmlFor="tarif-field-8" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Jenis Pajak
                      </label>
                      <div className="relative">
                        <select id="tarif-field-8"
                          value={formJenisPajak}
                          onChange={(e) => setFormJenisPajak(e.target.value)}
                          className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#009bb8]"
                        >
                          {JENIS_PAJAK_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="tarif-field-9" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                      Perlakuan pada Pendapatan
                    </label>
                    <div className="relative">
                      <select id="tarif-field-9"
                        value={formPerlakuanPendapatan}
                        onChange={(e) =>
                          setFormPerlakuanPendapatan(
                            e.target.value as TaxBehavior,
                          )
                        }
                        className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#009bb8]"
                      >
                        <option value="Pajak di Luar Pendapatan">
                          Pajak di Luar Pendapatan
                        </option>
                        <option value="Pajak Termasuk di Harga">
                          Pajak Termasuk di Harga
                        </option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* SECTION 4: MASA BERLAKU & STATUS */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                    MASA BERLAKU &amp; STATUS
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="tarif-field-10" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Berlaku Mulai
                      </label>
                      <input id="tarif-field-10"
                        type="date"
                        value={formBerlakuMulai}
                        onChange={(e) => setFormBerlakuMulai(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 tabular-nums focus:outline-none focus:border-[#009bb8]"
                      />
                    </div>

                    <div>
                      <label htmlFor="tarif-field-11" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                        Berlaku Sampai
                      </label>
                      <input id="tarif-field-11"
                        type="date"
                        value={formBerlakuSampai}
                        onChange={(e) => setFormBerlakuSampai(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 tabular-nums focus:outline-none focus:border-[#009bb8]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="tarif-field-12" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                      Status Tarif
                    </label>
                    <div className="relative">
                      <select id="tarif-field-12"
                        value={formStatus}
                        onChange={(e) =>
                          setFormStatus(e.target.value as TariffStatus)
                        }
                        className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-slate-700 bg-white focus:outline-none focus:border-[#009bb8]"
                      >
                        <option value="Aktif">Aktif</option>
                        <option value="Nonaktif">Nonaktif</option>
                        <option value="Diarsipkan">Diarsipkan</option>
                      </select>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>
                </div>

                {/* SECTION 5: SUMBER TARIF & CATATAN */}
                <div className="pt-4 border-t border-slate-100 space-y-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                    SUMBER TARIF &amp; CATATAN
                  </p>

                  <div>
                    <label htmlFor="tarif-field-13" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                      Sumber Tarif
                    </label>
                    <input id="tarif-field-13"
                      type="text"
                      value={formSumberTarif}
                      onChange={(e) => setFormSumberTarif(e.target.value)}
                      placeholder="Masukkan Sumber Tarif"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8]"
                    />
                  </div>

                  <div>
                    <label htmlFor="tarif-field-14" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                      Catatan
                    </label>
                    <textarea id="tarif-field-14"
                      rows={2}
                      value={formCatatan}
                      onChange={(e) => setFormCatatan(e.target.value)}
                      placeholder="Masukkan Catatan"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] resize-y"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Modal Form */}
              <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50/50 flex flex-wrap items-center justify-between gap-2">
                {!editingTariff ? (
                  <button
                    type="button"
                    onClick={resetFormFields}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                    <span>Bersihkan Form</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Batal</span>
                  </button>

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-bold shadow-[0_1px_2px_rgba(8,145,178,0.2)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {editingTariff ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{saving ? 'Menyimpan…' : 'Simpan Perubahan'}</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>{saving ? 'Menyimpan…' : 'Simpan'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </form>
      </Modal>
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
