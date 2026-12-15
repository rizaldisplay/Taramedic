'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  AlignLeft,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  CircleDollarSign,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Info,
  ListFilter,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import type {
  HasilImporLayanan,
  LayananSortFieldKey,
  LayananStatusKey,
  MasterLayananItem,
  PenjaminLayanan,
  RiwayatLayanan,
  SimpanLayananPayload,
} from '@/types/domain/layanan';
import {
  MAKS_BARIS_IMPOR,
  eksporLayanan,
  errorField,
  fetchLayanan,
  fetchRiwayatLayanan,
  imporLayanan,
  pesanError,
  tambahLayanan,
  ubahLayanan,
  ubahStatusLayanan,
} from '../services/layananApi';
import {
  TEMPLATE_CSV_LAYANAN,
  bacaCsvLayanan,
  unduhBlob,
} from '../services/csvLayanan';

export type {
  LayananSortFieldKey,
  LayananStatusKey,
  MasterLayananItem,
} from '@/types/domain/layanan';
import { isPengelola } from '@/types/role';
export type LayananDetailTabKey = 'ringkasan' | 'tarif' | 'riwayat';

/** Atribut tetap layanan operasional (sama untuk semua baris). */
const KATEGORI_LAYANAN = 'Layanan';
const REFERENSI_LAYANAN = 'Organisasi';
const DOMAIN_LAYANAN = 'Organization';

const LABEL_PENJAMIN: Record<PenjaminLayanan, string> = {
  umum: 'Umum',
  bpjs: 'BPJS Internal',
  asuransi: 'Asuransi Internal',
};

type Notice = {
  type: 'success' | 'error' | 'info';
  text: string;
  detail?: string[];
} | null;

/** State form tambah/ubah (tarif sebagai teks agar boleh kosong = belum diatur). */
interface FormState {
  kode: string;
  nama: string;
  deskripsi: string;
  status: LayananStatusKey;
  tarifUmum: string;
  tarifBpjs: string;
  tarifAsuransi: string;
}

const FORM_KOSONG: FormState = {
  kode: '',
  nama: '',
  deskripsi: '',
  status: 'aktif',
  tarifUmum: '0',
  tarifBpjs: '',
  tarifAsuransi: '',
};

function formDariItem(item: MasterLayananItem): FormState {
  const teks = (n: number | null) => (n === null ? '' : String(n));
  return {
    kode: item.kode,
    nama: item.nama,
    deskripsi: item.deskripsi ?? '',
    status: item.status,
    tarifUmum: teks(item.tarifUmum) || '0',
    tarifBpjs: teks(item.tarifBpjs),
    tarifAsuransi: teks(item.tarifAsuransi),
  };
}

function payloadDariForm(f: FormState): SimpanLayananPayload {
  const angka = (v: string) => (v.trim() === '' ? null : Math.max(0, Number(v) || 0));
  return {
    kode: f.kode.trim().toUpperCase().replace(/\s+/g, '-'),
    nama: f.nama.trim(),
    deskripsi: f.deskripsi.trim() || null,
    tarifUmum: angka(f.tarifUmum) ?? 0,
    tarifBpjs: angka(f.tarifBpjs),
    tarifAsuransi: angka(f.tarifAsuransi),
    status: f.status,
  };
}

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString('id-ID')}`;
}

function formatTanggal(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function buildPaginationPages(
  currentPage: number,
  totalPages: number,
): Array<number | 'ellipsis'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }
  if (currentPage <= 3) return [1, 2, 3, 4, 'ellipsis', totalPages];
  if (currentPage >= totalPages - 2) {
    return [1, 'ellipsis', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }
  return [1, 'ellipsis', currentPage - 1, currentPage, currentPage + 1, 'ellipsis', totalPages];
}

function ringkasImpor(h: HasilImporLayanan): string {
  return `${h.dibuat} baru, ${h.diperbarui} diperbarui, ${h.tidakBerubah} tidak berubah, ${h.gagal.length} baris gagal`;
}

function NilaiTarif({
  nominal,
  className = 'font-bold text-[#0f3d56] tabular-nums',
}: {
  nominal: number | null;
  className?: string;
}) {
  return nominal === null ? (
    <span className="font-medium text-amber-600">Belum diatur</span>
  ) : (
    <span className={className}>{formatRupiah(nominal)}</span>
  );
}

const inputClass =
  'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]';

export default function DaftarLayananMaster() {
  // Tombol ubah hanya untuk admin; backend tetap menegakkan izin.
  const bisaKelola = useAppSelector(
    (s) => isPengelola(s.auth.user?.roles),
  );

  const [items, setItems] = useState<MasterLayananItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [notice, setNotice] = useState<Notice>(null);

  const [selectedItem, setSelectedItem] = useState<MasterLayananItem | null>(
    null,
  );
  const [detailTab, setDetailTab] = useState<LayananDetailTabKey>('ringkasan');
  const [riwayat, setRiwayat] = useState<RiwayatLayanan | null>(null);
  const [riwayatLoading, setRiwayatLoading] = useState(false);

  // Filter, Pencarian & Urutkan
  const [searchQuery, setSearchQuery] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | LayananStatusKey>(
    'ALL',
  );
  const [sortField, setSortField] = useState<LayananSortFieldKey>('kode');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Pagination
  const [pageSize, setPageSize] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modal Tambah & Edit Layanan
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterLayananItem | null>(
    null,
  );
  const [form, setForm] = useState<FormState>(FORM_KOSONG);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [importProgress, setImportProgress] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const importFileInputRef = useRef<HTMLInputElement | null>(null);
  // Panel detail dibuka untuk baris pertama hanya saat pemuatan pertama (seperti mockup).
  const pilihAwal = useRef(true);

  const filterApi = () => ({
    q,
    status: statusFilter === 'ALL' ? ('' as const) : statusFilter,
    urut: sortField,
    arah: sortDirection,
  });

  // Kata kunci dikirim setelah pengguna berhenti mengetik.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(searchQuery.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Muat daftar dari server (pencarian, filter, urutan, paginasi di backend).
  useEffect(() => {
    let batal = false;
    const t = setTimeout(() => {
      setLoading(true);
      fetchLayanan({
        q,
        status: statusFilter === 'ALL' ? '' : statusFilter,
        urut: sortField,
        arah: sortDirection,
        page: currentPage,
        limit: pageSize,
      })
        .then((res) => {
          if (batal) return;
          setItems(res.data);
          setTotalItems(res.meta.totalData);
          setTotalPages(Math.max(1, res.meta.lastPage));
          setLoadError(null);
          const awal = pilihAwal.current;
          pilihAwal.current = false;
          setSelectedItem((prev) =>
            prev
              ? (res.data.find((d) => d.id === prev.id) ?? prev)
              : awal
                ? (res.data[0] ?? null)
                : null,
          );
          if (currentPage > res.meta.lastPage && res.meta.lastPage >= 1) {
            setCurrentPage(res.meta.lastPage);
          }
        })
        .catch((e) => {
          if (!batal) setLoadError(pesanError(e, 'Gagal memuat master layanan.'));
        })
        .finally(() => {
          if (!batal) setLoading(false);
        });
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [q, statusFilter, sortField, sortDirection, currentPage, pageSize, reloadKey]);

  // Riwayat & riwayat tarif dimuat saat tab Tarif/Riwayat dibuka.
  const selectedId = selectedItem?.id ?? null;
  const selectedUpdated = selectedItem?.diperbaruiPada ?? null;
  useEffect(() => {
    if (!selectedId || detailTab === 'ringkasan') return;
    let batal = false;
    const t = setTimeout(() => {
      setRiwayatLoading(true);
      fetchRiwayatLayanan(selectedId)
        .then((r) => !batal && setRiwayat(r))
        .catch(() => !batal && setRiwayat(null))
        .finally(() => !batal && setRiwayatLoading(false));
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [selectedId, selectedUpdated, detailTab]);

  const muatUlang = () => setReloadKey((k) => k + 1);

  const safePage = Math.min(currentPage, totalPages);
  const startNumber = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endNumber = Math.min(safePage * pageSize, totalItems);

  const pilihItem = (item: MasterLayananItem | null) => {
    if (item?.id !== selectedItem?.id) setRiwayat(null);
    setSelectedItem(item);
  };

  const terapkan = (item: MasterLayananItem) => {
    setItems((prev) => prev.map((d) => (d.id === item.id ? item : d)));
    setSelectedItem((prev) => (prev?.id === item.id ? item : prev));
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setQ('');
    setStatusFilter('ALL');
    setSortField('kode');
    setSortDirection('asc');
    setCurrentPage(1);
  };

  const handleToggleItemStatus = async (target: MasterLayananItem) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await ubahStatusLayanan(target.id, target.status !== 'aktif');
      terapkan(res.data);
      setNotice({ type: 'success', text: res.message });
      if (statusFilter !== 'ALL') muatUlang();
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e) });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenAddModal = () => {
    setForm(FORM_KOSONG);
    setFormErrors({});
    setFormMessage(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (item: MasterLayananItem) => {
    setForm(formDariItem(item));
    setFormErrors({});
    setFormMessage(null);
    setEditingItem(item);
  };

  const tutupModal = () => {
    if (saving) return;
    setIsAddModalOpen(false);
    setEditingItem(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !form.nama.trim() || (!editingItem && !form.kode.trim())) return;
    setSaving(true);
    setFormErrors({});
    setFormMessage(null);
    try {
      const payload = payloadDariForm(form);
      if (editingItem) {
        const { kode: _kode, ...ubah } = payload;
        void _kode;
        const res = await ubahLayanan(editingItem.id, ubah);
        terapkan(res.data);
        setEditingItem(null);
        setNotice({ type: 'success', text: res.message });
        if (statusFilter !== 'ALL' || sortField !== 'kode') muatUlang();
      } else {
        const { status: _status, ...baru } = payload;
        void _status;
        const res = await tambahLayanan(baru);
        pilihItem(res.data);
        setDetailTab('ringkasan');
        setIsAddModalOpen(false);
        setNotice({ type: 'success', text: res.message });
        muatUlang();
      }
    } catch (err) {
      setFormErrors(errorField(err));
      setFormMessage(pesanError(err, 'Gagal menyimpan layanan.'));
    } finally {
      setSaving(false);
    }
  };

  // CSV Template & Ekspor Data (ekspor dibuat server, mengikuti filter aktif)
  const handleDownloadCsv = async (onlyTemplate: boolean) => {
    if (onlyTemplate) {
      unduhBlob(
        'template-daftar-layanan.csv',
        new Blob(['﻿' + TEMPLATE_CSV_LAYANAN], {
          type: 'text/csv;charset=utf-8;',
        }),
      );
      return;
    }
    if (exporting) return;
    setExporting(true);
    try {
      unduhBlob('data-daftar-layanan.csv', await eksporLayanan(filterApi()));
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e, 'Gagal mengekspor data.') });
    } finally {
      setExporting(false);
    }
  };

  // CSV Impor: upsert per kode, dikirim bertahap (maks. 500 baris per permintaan).
  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || importProgress) return;

    const { rows, headerValid } = bacaCsvLayanan(await file.text());
    if (!headerValid || rows.length === 0) {
      setNotice({
        type: 'error',
        text: 'File tidak dapat dibaca. Gunakan header sesuai template (kode, nama_layanan, deskripsi, tarif_umum, ...).',
      });
      return;
    }

    const total: HasilImporLayanan = { dibuat: 0, diperbarui: 0, tidakBerubah: 0, gagal: [] };
    let terkirim = 0;
    try {
      for (let i = 0; i < rows.length; i += MAKS_BARIS_IMPOR) {
        setImportProgress(`Mengimpor ${terkirim} / ${rows.length} baris…`);
        const batch = rows.slice(i, i + MAKS_BARIS_IMPOR);
        const h = await imporLayanan(batch);
        total.dibuat += h.dibuat;
        total.diperbarui += h.diperbarui;
        total.tidakBerubah += h.tidakBerubah;
        total.gagal.push(...h.gagal);
        terkirim += batch.length;
      }
      setNotice({
        type: total.gagal.length ? 'info' : 'success',
        text: `Impor selesai: ${ringkasImpor(total)}.`,
        detail: total.gagal
          .slice(0, 5)
          .map((g) => `Baris ${g.baris}${g.kode ? ` (${g.kode})` : ''}: ${g.pesan}`),
      });
    } catch (err) {
      setNotice({
        type: 'error',
        text: `Impor berhenti setelah ${terkirim} dari ${rows.length} baris: ${pesanError(err)}`,
        detail: terkirim ? [`Sudah tersimpan: ${ringkasImpor(total)}.`] : undefined,
      });
    } finally {
      setImportProgress(null);
      setCurrentPage(1);
      muatUlang();
    }
  };

  const fieldError = (key: string) =>
    formErrors[key] ? (
      <p className="mt-1 text-[11px] font-medium text-rose-600">
        {formErrors[key]}
      </p>
    ) : null;

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          1. BANNER INFORMASI TARIF LAYANAN ATAS
         ===================================================================== */}
      <div className="rounded-xl border border-sky-200/80 bg-[#f0f8fc] px-4 py-3 flex items-center gap-2.5 text-xs text-[#0f3d56]">
        <Info className="w-4 h-4 text-[#008ba6] shrink-0" />
        <p>
          Tarif layanan Umum, BPJS internal, dan Asuransi internal adalah tarif
          klinik, bukan klaim atau tarif resmi penjamin.
        </p>
      </div>

      {/* Notifikasi hasil aksi / progres impor */}
      {(importProgress || notice) && (
        <div
          role={notice?.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-3 text-xs flex items-start gap-2 ${
            importProgress || notice?.type === 'info'
              ? 'border-sky-200/80 bg-[#f0f8fc] text-[#0f3d56]'
              : notice?.type === 'error'
                ? 'border-rose-200 bg-rose-50 text-rose-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
          }`}
        >
          {importProgress ? (
            <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#008ba6]" />
          ) : notice?.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          )}
          <div className="flex-1 space-y-1">
            <p className="font-semibold">{importProgress ?? notice?.text}</p>
            {!importProgress && notice?.detail?.map((d) => <p key={d}>{d}</p>)}
          </div>
          {!importProgress && (
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Tutup notifikasi"
              className="w-6 h-6 rounded-md hover:bg-black/5 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* =====================================================================
          2. GRID UTAMA 2 KOLOM: DAFTAR LAYANAN (KIRI) & DETAIL LAYANAN (KANAN)
         ===================================================================== */}
      <div
        className={`grid grid-cols-1 ${
          selectedItem ? 'xl:grid-cols-[1.65fr_1fr]' : 'grid-cols-1'
        } gap-4 items-start`}
      >
        {/* ===================================================================
            KOLOM KIRI: DAFTAR LAYANAN
           =================================================================== */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          {/* Header Kartu Kiri */}
          <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
                Daftar Layanan
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Referensi organisasi untuk alur operasional klinik.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleDownloadCsv(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                <span>Template</span>
              </button>

              <button
                type="button"
                onClick={() => handleDownloadCsv(false)}
                disabled={exporting}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
              >
                {exporting ? (
                  <Loader2 className="w-3.5 h-3.5 text-slate-500 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                )}
                <span>Ekspor Data</span>
              </button>

              {bisaKelola && (
                <>
                  <input
                    ref={importFileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleImportCsv}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => importFileInputRef.current?.click()}
                    disabled={!!importProgress}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-slate-500" />
                    <span>Impor</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleOpenAddModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Tambah layanan</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Search Input & Filter Status */}
          <div className="px-5 pb-4 space-y-3 text-xs">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                maxLength={100}
                placeholder="Cari kode, nama, deskripsi layanan..."
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            {/* Kartu Filter Status */}
            <div className="rounded-xl border border-slate-200/90 bg-white p-3">
              <label
                htmlFor="filter-layanan-status"
                className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56] mb-1.5"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-[#008ba6]" />
                <span>Status</span>
              </label>
              <div className="relative">
                <select
                  id="filter-layanan-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(
                      e.target.value as 'ALL' | LayananStatusKey,
                    );
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="ALL">Semua status</option>
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Sub-bar Jumlah Data + Urutkan + Reset Filter */}
            <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                {loading ? (
                  <Loader2 className="w-3.5 h-3.5 text-slate-400 animate-spin" />
                ) : (
                  <ListFilter className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span>
                  Menampilkan{' '}
                  <strong className="font-bold text-[#0f3d56]">
                    {totalItems}
                  </strong>{' '}
                  data
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Urutkan</span>

                <div className="relative w-32">
                  <select
                    aria-label="Urutkan Daftar Layanan"
                    value={sortField}
                    onChange={(e) => {
                      setSortField(e.target.value as LayananSortFieldKey);
                      setCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-7 py-1.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="kode">Kode</option>
                    <option value="nama">Layanan</option>
                    <option value="tarifUmum">Tarif Umum</option>
                    <option value="status">Status</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSortDirection((prev) =>
                      prev === 'asc' ? 'desc' : 'asc',
                    );
                    setCurrentPage(1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
                >
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                      sortDirection === 'desc' ? 'rotate-180' : ''
                    }`}
                  />
                  <span>{sortDirection === 'asc' ? 'Naik' : 'Turun'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                  <span>Reset Filter</span>
                </button>
              </div>
            </div>
          </div>

          {/* Tabel Daftar Layanan */}
          <div className="overflow-x-auto border-t border-slate-200/80">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="pl-5 pr-3 py-3.5">KODE</th>
                  <th className="px-3 py-3.5">LAYANAN</th>
                  <th className="px-3 py-3.5">UMUM</th>
                  <th className="px-3 py-3.5">BPJS INTERNAL</th>
                  <th className="px-3 py-3.5">ASURANSI INTERNAL</th>
                  <th className="px-3 py-3.5">STATUS</th>
                  <th className="pl-3 pr-5 py-3.5">AKSI</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-200/70 text-xs">
                {loadError ? (
                  <tr>
                    <td colSpan={7} className="py-12 px-5 text-center">
                      <p className="text-rose-600 font-semibold">{loadError}</p>
                      <button
                        type="button"
                        onClick={muatUlang}
                        className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                        <span>Coba lagi</span>
                      </button>
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-12 px-5 text-center text-slate-400"
                    >
                      {loading
                        ? 'Memuat data layanan…'
                        : 'Tidak ada layanan yang sesuai filter pencarian.'}
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const isSelected = selectedItem?.id === item.id;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => pilihItem(item)}
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#edf7fc] border-l-[3px] border-l-[#008ba6]'
                            : 'hover:bg-slate-50/80 bg-white'
                        }`}
                      >
                        {/* KODE */}
                        <td className="pl-5 pr-3 py-4 align-middle font-mono text-xs font-extrabold text-[#008ba6] whitespace-nowrap">
                          {item.kode}
                        </td>

                        {/* LAYANAN */}
                        <td className="px-3 py-4 align-middle">
                          <p className="font-bold text-[#0f3d56]">
                            {item.nama}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {item.deskripsi || 'Tanpa deskripsi'}
                          </p>
                        </td>

                        {/* UMUM */}
                        <td className="px-3 py-4 align-middle whitespace-nowrap">
                          <NilaiTarif
                            nominal={item.tarifUmum}
                            className="font-bold text-emerald-700 tabular-nums"
                          />
                        </td>

                        {/* BPJS INTERNAL */}
                        <td className="px-3 py-4 align-middle whitespace-nowrap">
                          <NilaiTarif nominal={item.tarifBpjs} />
                        </td>

                        {/* ASURANSI INTERNAL */}
                        <td className="px-3 py-4 align-middle whitespace-nowrap">
                          <NilaiTarif nominal={item.tarifAsuransi} />
                        </td>

                        {/* STATUS */}
                        <td className="px-3 py-4 align-middle whitespace-nowrap">
                          {item.status === 'aktif' ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                              Aktif
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                              Nonaktif
                            </span>
                          )}
                        </td>

                        {/* AKSI */}
                        <td
                          className="pl-3 pr-5 py-4 align-middle whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {bisaKelola ? (
                            <button
                              type="button"
                              onClick={() => {
                                pilihItem(item);
                                handleOpenEdit(item);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-slate-500" />
                              <span>Edit</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => pilihItem(item)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              <span>Detail</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer Pagination */}
          <div className="px-5 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                <strong className="font-semibold text-slate-700">
                  {startNumber}–{endNumber}
                </strong>{' '}
                dari{' '}
                <strong className="font-semibold text-slate-700">
                  {totalItems}
                </strong>{' '}
                Hasil
              </span>

              <div className="flex items-center gap-2">
                <label htmlFor="per-halaman-layanan">Per Halaman</label>
                <div className="relative">
                  <select
                    id="per-halaman-layanan"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value={10}>10</option>
                    <option value={20}>20</option>
                    <option value={50}>50</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCurrentPage(1)}
                disabled={safePage <= 1}
                aria-label="Halaman pertama"
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <ChevronsLeft className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={safePage <= 1}
                aria-label="Halaman sebelumnya"
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>

              {buildPaginationPages(safePage, totalPages).map((page, idx) => {
                if (page === 'ellipsis') {
                  return (
                    <span
                      key={`ellipsis-${idx}`}
                      className="w-8 h-8 flex items-center justify-center text-slate-400"
                    >
                      …
                    </span>
                  );
                }
                const isCurrent = page === safePage;
                return (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`w-8 h-8 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-[#e6f6f9] border-[#009bb8] text-[#008ba6]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {page}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={safePage >= totalPages}
                aria-label="Halaman berikutnya"
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => setCurrentPage(totalPages)}
                disabled={safePage >= totalPages}
                aria-label="Halaman terakhir"
                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <ChevronsRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </section>

        {/* ===================================================================
            KOLOM KANAN: PANEL DETAIL LAYANAN
           =================================================================== */}
        {selectedItem && (
          <aside className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 space-y-4">
            {/* Header Detail */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#e6f6f9] text-[#008ba6] flex items-center justify-center shrink-0">
                  <AlignLeft className="w-5 h-5" />
                </div>

                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#0f3d56] leading-snug">
                    {selectedItem.nama}
                  </h2>
                  <p className="text-xs font-mono text-slate-400 mt-0.5 uppercase">
                    {selectedItem.kode}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => pilihItem(null)}
                aria-label="Tutup detail layanan"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-slate-600 shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Kartu Mini Metadata */}
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-slate-200/90 bg-white px-3 py-2.5">
                <p className="text-[11px] text-slate-400">Kategori</p>
                <p className="text-xs font-bold text-[#0f3d56] mt-0.5">
                  {KATEGORI_LAYANAN}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white px-3 py-2.5">
                <p className="text-[11px] text-slate-400">Status</p>
                <p className="text-xs font-bold text-[#0f3d56] mt-0.5">
                  {selectedItem.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200/90 bg-white px-3 py-2.5">
                <p className="text-[11px] text-slate-400">Referensi</p>
                <p className="text-xs font-bold text-[#0f3d56] mt-0.5">
                  {REFERENSI_LAYANAN}
                </p>
              </div>
            </div>

            {/* Ringkasan */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                RINGKASAN
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed whitespace-pre-line">
                {selectedItem.deskripsi ||
                  'Belum ada deskripsi untuk referensi ini.'}
              </p>
            </div>

            {/* Tab Switcher: Ringkasan | Tarif | Riwayat */}
            <div
              role="tablist"
              aria-label="Detail Layanan Tabs"
              className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200/80 bg-slate-50/70 p-1 text-xs"
            >
              {(
                [
                  { key: 'ringkasan', label: 'Ringkasan' },
                  { key: 'tarif', label: 'Tarif' },
                  { key: 'riwayat', label: 'Riwayat' },
                ] as const
              ).map((tab) => {
                const isActive = detailTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setDetailTab(tab.key)}
                    className={`py-2 rounded-lg text-center transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#e6f6f9] text-[#008ba6] font-bold'
                        : 'text-slate-600 font-semibold hover:text-slate-800'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Konten Tab Ringkasan */}
            {detailTab === 'ringkasan' && (
              <div className="space-y-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  REFERENSI OPERASIONAL
                </p>

                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Kode layanan</dt>
                    <dd className="font-mono font-bold text-[#0f3d56] text-right">
                      {selectedItem.kode}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Domain</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {DOMAIN_LAYANAN}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Status</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {selectedItem.status === 'aktif' ? 'Aktif' : 'Nonaktif'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Diperbarui</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {formatTanggal(selectedItem.diperbaruiPada)}
                      {selectedItem.diperbaruiOleh
                        ? ` · ${selectedItem.diperbaruiOleh}`
                        : ''}
                    </dd>
                  </div>
                </dl>

                {/* Kotak Catatan Tarif Layanan */}
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/60 p-3 flex items-center gap-2.5 text-[11px] text-amber-900/80">
                  <CircleDollarSign className="w-4 h-4 text-amber-600 shrink-0" />
                  <p className="leading-relaxed">
                    Tarif layanan dikelola terpisah berdasarkan penjamin dan
                    masa berlaku. Perubahan tarif tidak menimpa tarif lama.
                  </p>
                </div>

                {/* Tombol Nonaktifkan / Aktifkan Bawah Kanan */}
                {bisaKelola && (
                  <div className="pt-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleToggleItemStatus(selectedItem)}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
                    >
                      {busy ? (
                        <Loader2 className="w-3.5 h-3.5 text-slate-500 animate-spin" />
                      ) : selectedItem.status === 'aktif' ? (
                        <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                      ) : (
                        <Eye className="w-3.5 h-3.5 text-[#008ba6]" />
                      )}
                      <span>
                        {selectedItem.status === 'aktif'
                          ? 'Nonaktifkan'
                          : 'Aktifkan'}
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Konten Tab Tarif */}
            {detailTab === 'tarif' && (
              <div className="space-y-3 text-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  RINCIAN TARIF KLINIK
                </p>

                <div className="rounded-xl border border-slate-200/90 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Umum</span>
                    <NilaiTarif
                      nominal={selectedItem.tarifUmum}
                      className="font-extrabold text-emerald-700 tabular-nums"
                    />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">BPJS Internal</span>
                    <NilaiTarif nominal={selectedItem.tarifBpjs} />
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Asuransi Internal</span>
                    <NilaiTarif nominal={selectedItem.tarifAsuransi} />
                  </div>
                </div>

                {/* Riwayat masa berlaku tarif */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    MASA BERLAKU TARIF
                  </p>
                  {riwayatLoading && !riwayat ? (
                    <p className="text-slate-400 inline-flex items-center gap-1.5">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat…
                    </p>
                  ) : !riwayat || riwayat.tarif.length === 0 ? (
                    <p className="text-slate-400">Belum ada riwayat tarif.</p>
                  ) : (
                    <div className="rounded-xl border border-slate-200/90 divide-y divide-slate-100">
                      {riwayat.tarif.map((t) => (
                        <div
                          key={t.id}
                          className="px-3 py-2 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-semibold text-[#0f3d56]">
                              {LABEL_PENJAMIN[t.penjamin] ?? t.penjamin}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {formatTanggal(t.berlakuMulai)} –{' '}
                              {t.berlakuSampai
                                ? formatTanggal(t.berlakuSampai)
                                : 'sekarang'}
                            </p>
                          </div>
                          <span
                            className={`tabular-nums font-bold ${
                              t.berlakuSampai
                                ? 'text-slate-400 line-through'
                                : 'text-[#0f3d56]'
                            }`}
                          >
                            {formatRupiah(t.nominal)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {bisaKelola && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(selectedItem)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5 text-slate-500" />
                      <span>Atur Tarif Layanan</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Konten Tab Riwayat */}
            {detailTab === 'riwayat' && (
              <div className="space-y-2.5 text-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  RIWAYAT PERUBAHAN
                </p>

                {riwayatLoading && !riwayat ? (
                  <p className="text-slate-400 inline-flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Memuat…
                  </p>
                ) : !riwayat || riwayat.riwayat.length === 0 ? (
                  <p className="text-slate-400">Belum ada riwayat.</p>
                ) : (
                  <div className="space-y-2">
                    {riwayat.riwayat.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-slate-200/90 p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>{formatTanggal(entry.tanggal)}</span>
                          <span>{entry.oleh}</span>
                        </div>
                        <p className="text-xs text-[#0f3d56] leading-relaxed">
                          {entry.aktivitas}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      {/* =====================================================================
          3/4. MODAL TAMBAH LAYANAN BARU / EDIT LAYANAN & TARIF INTERNAL
         ===================================================================== */}
      {(isAddModalOpen || editingItem) &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                    {editingItem ? editingItem.kode : 'REFERENSI ORGANISASI'}
                  </p>
                  <h3 className="text-base font-extrabold text-[#0f3d56]">
                    {editingItem
                      ? 'Edit Layanan & Tarif Klinik'
                      : 'Tambah Layanan Baru'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={tutupModal}
                  aria-label="Tutup"
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleSubmit}
                className="p-5 space-y-3.5 text-xs overflow-y-auto"
              >
                {formMessage && Object.keys(formErrors).length === 0 && (
                  <div
                    role="alert"
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
                  >
                    {formMessage}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3">
                  {editingItem ? (
                    <div className="col-span-2">
                      <label className="block font-bold text-slate-700 mb-1">
                        Nama Layanan
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={150}
                        value={form.nama}
                        onChange={(e) => setField('nama', e.target.value)}
                        className={inputClass}
                      />
                      {fieldError('nama')}
                    </div>
                  ) : (
                    <>
                      <div>
                        <label className="block font-bold text-slate-700 mb-1">
                          Kode Layanan <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={40}
                          value={form.kode}
                          onChange={(e) => setField('kode', e.target.value)}
                          placeholder="Contoh: RJ-GIGI"
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase text-slate-700 focus:outline-none focus:border-[#009bb8]"
                        />
                        {fieldError('kode')}
                      </div>

                      <div className="col-span-2">
                        <label className="block font-bold text-slate-700 mb-1">
                          Nama Layanan <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={150}
                          value={form.nama}
                          onChange={(e) => setField('nama', e.target.value)}
                          placeholder="Contoh: Pemeriksaan Poli Gigi"
                          className={inputClass}
                        />
                        {fieldError('nama')}
                      </div>
                    </>
                  )}

                  {editingItem && (
                    <div>
                      <label className="block font-bold text-slate-700 mb-1">
                        Status
                      </label>
                      <select
                        value={form.status}
                        onChange={(e) =>
                          setField('status', e.target.value as LayananStatusKey)
                        }
                        className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]"
                      >
                        <option value="aktif">Aktif</option>
                        <option value="nonaktif">Nonaktif</option>
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Tarif Umum (Rp) <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="number"
                      required
                      min={0}
                      step={500}
                      value={form.tarifUmum}
                      onChange={(e) => setField('tarifUmum', e.target.value)}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 tabular-nums focus:outline-none focus:border-[#009bb8]"
                    />
                    {fieldError('tarifUmum')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      BPJS Internal (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={form.tarifBpjs}
                      onChange={(e) => setField('tarifBpjs', e.target.value)}
                      placeholder="Belum diatur"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 tabular-nums focus:outline-none focus:border-[#009bb8]"
                    />
                    {fieldError('tarifBpjs')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Asuransi Internal (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={form.tarifAsuransi}
                      onChange={(e) => setField('tarifAsuransi', e.target.value)}
                      placeholder="Belum diatur"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 tabular-nums focus:outline-none focus:border-[#009bb8]"
                    />
                    {fieldError('tarifAsuransi')}
                  </div>
                </div>

                {editingItem && (
                  <p className="text-[11px] text-slate-400">
                    Tarif yang diubah berlaku mulai hari ini; tarif lama tetap
                    tersimpan di riwayat.
                  </p>
                )}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    {editingItem
                      ? 'Deskripsi Layanan'
                      : 'Deskripsi Layanan (Opsional)'}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={form.deskripsi}
                    onChange={(e) => setField('deskripsi', e.target.value)}
                    placeholder={
                      editingItem
                        ? 'Tanpa deskripsi'
                        : 'Kosongkan jika tanpa deskripsi...'
                    }
                    className={inputClass}
                  />
                  {fieldError('deskripsi')}
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={tutupModal}
                    disabled={saving}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 font-semibold text-slate-600 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] disabled:opacity-60 text-white font-semibold cursor-pointer"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      {editingItem ? 'Simpan Perubahan' : 'Simpan Layanan'}
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
