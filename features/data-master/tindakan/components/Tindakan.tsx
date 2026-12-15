'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Code2,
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
  Stethoscope,
  Upload,
  X,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import type {
  HasilImporTindakan,
  KategoriTindakan,
  MasterTindakanItem,
  OpsiTindakan,
  RiwayatTindakan,
  SimpanTindakanPayload,
  TindakanMappingStatusKey,
  TindakanSortFieldKey,
  TindakanStatusKey,
} from '@/types/domain/tindakan';
import {
  MAKS_BARIS_IMPOR,
  errorField,
  eksporTindakan,
  fetchOpsiTindakan,
  fetchRiwayatTindakan,
  fetchTindakan,
  imporTindakan,
  pesanError,
  tambahTindakan,
  ubahStatusTindakan,
  ubahTindakan,
} from '../services/tindakanApi';
import {
  TEMPLATE_CSV_TINDAKAN,
  bacaCsvTindakan,
  unduhBlob,
} from '../services/csvTindakan';

export type {
  MasterTindakanItem,
  TindakanMappingStatusKey,
  TindakanSortFieldKey,
  TindakanStatusKey,
} from '@/types/domain/tindakan';
import { isPengelola } from '@/types/role';
export type TindakanDetailTabKey = 'ringkasan' | 'tarif' | 'riwayat';

type Notice = {
  type: 'success' | 'error' | 'info';
  text: string;
  detail?: string[];
} | null;

/** State form tambah/ubah (angka tarif sebagai teks agar boleh kosong = belum diatur). */
interface FormState {
  kode: string;
  nama: string;
  kategori: KategoriTindakan;
  poliId: string;
  profesi: string[];
  icd9cmCode: string;
  icd9cmDisplay: string;
  kptlCode: string;
  snomedCode: string;
  snomedDisplay: string;
  mappingStatus: TindakanMappingStatusKey;
  billable: boolean;
  butuhBmhp: boolean;
  tarifUmum: string;
  tarifBpjs: string;
  ringkasan: string;
}

const FORM_KOSONG: FormState = {
  kode: '',
  nama: '',
  kategori: 'konsultasi',
  poliId: '',
  profesi: [],
  icd9cmCode: '',
  icd9cmDisplay: '',
  kptlCode: '',
  snomedCode: '',
  snomedDisplay: '',
  mappingStatus: 'perlu_review',
  billable: true,
  butuhBmhp: false,
  tarifUmum: '',
  tarifBpjs: '',
  ringkasan: '',
};

function formDariItem(item: MasterTindakanItem): FormState {
  return {
    kode: item.kode,
    nama: item.nama,
    kategori: item.kategori,
    poliId: item.unit ? String(item.unit.id) : '',
    profesi: item.profesi.map((p) => p.value),
    icd9cmCode: item.icd9cm.code ?? '',
    icd9cmDisplay: item.icd9cm.display ?? '',
    kptlCode: item.kptlCode ?? '',
    snomedCode: item.snomed.code ?? '',
    snomedDisplay: item.snomed.display ?? '',
    mappingStatus: item.mappingStatus,
    billable: item.billable,
    butuhBmhp: item.butuhBmhp,
    tarifUmum: item.tarifUmum === null ? '' : String(item.tarifUmum),
    tarifBpjs: item.tarifBpjs === null ? '' : String(item.tarifBpjs),
    ringkasan: item.ringkasan ?? '',
  };
}

function payloadDariForm(f: FormState): SimpanTindakanPayload {
  const teks = (v: string) => v.trim() || null;
  const angka = (v: string) => (v.trim() === '' ? null : Math.max(0, Number(v) || 0));
  return {
    kode: teks(f.kode),
    nama: f.nama.trim(),
    kategori: f.kategori,
    ringkasan: teks(f.ringkasan),
    poliId: f.poliId ? Number(f.poliId) : null,
    profesi: f.profesi,
    icd9cmCode: teks(f.icd9cmCode),
    icd9cmDisplay: teks(f.icd9cmDisplay),
    kptlCode: teks(f.kptlCode),
    snomedCode: teks(f.snomedCode),
    snomedDisplay: teks(f.snomedDisplay),
    mappingStatus: f.mappingStatus,
    billable: f.billable,
    butuhBmhp: f.butuhBmhp,
    tarifUmum: angka(f.tarifUmum),
    tarifBpjs: angka(f.tarifBpjs),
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

function getMappingLabel(status: TindakanMappingStatusKey): string {
  switch (status) {
    case 'tervalidasi_lokal':
      return 'Tervalidasi lokal';
    case 'belum_dipetakan':
      return 'Belum dipetakan';
    case 'perlu_review':
    default:
      return 'Perlu review';
  }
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

function ringkasImpor(h: HasilImporTindakan): string {
  return `${h.dibuat} baru, ${h.diperbarui} diperbarui, ${h.tidakBerubah} tidak berubah, ${h.gagal.length} baris gagal`;
}

const inputClass =
  'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]';
const selectClass =
  'w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]';

export default function DaftarTindakanDanProsedur() {
  // Tombol ubah hanya untuk admin; backend tetap menegakkan izin.
  const bisaKelola = useAppSelector(
    (s) => isPengelola(s.auth.user?.roles),
  );

  const [items, setItems] = useState<MasterTindakanItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [opsi, setOpsi] = useState<OpsiTindakan | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  const [selectedItem, setSelectedItem] = useState<MasterTindakanItem | null>(
    null,
  );
  const [detailTab, setDetailTab] = useState<TindakanDetailTabKey>('ringkasan');
  const [riwayat, setRiwayat] = useState<RiwayatTindakan | null>(null);
  const [riwayatLoading, setRiwayatLoading] = useState(false);

  // State Pencarian, 4 Filter & Urutkan
  const [searchQuery, setSearchQuery] = useState('');
  const [q, setQ] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TindakanStatusKey>(
    'ALL',
  );
  const [mappingFilter, setMappingFilter] = useState<
    'ALL' | TindakanMappingStatusKey
  >('ALL');
  const [scopeFilter, setScopeFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<TindakanSortFieldKey>('kode');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Pagination
  const [pageSize, setPageSize] = useState<number>(20);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modal Tambah & Edit Tindakan
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MasterTindakanItem | null>(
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

  const filterApi = () => ({
    q,
    kategori:
      categoryFilter === 'ALL' ? ('' as const) : (categoryFilter as KategoriTindakan),
    status: statusFilter === 'ALL' ? ('' as const) : statusFilter,
    mapping: mappingFilter === 'ALL' ? ('' as const) : mappingFilter,
    scope: scopeFilter === 'ALL' ? '' : scopeFilter,
    urut: sortField,
    arah: sortDirection,
  });

  // Opsi kategori, unit/poli, profesi (sekali saat halaman dibuka)
  useEffect(() => {
    let batal = false;
    fetchOpsiTindakan()
      .then((o) => !batal && setOpsi(o))
      .catch(() => undefined);
    return () => {
      batal = true;
    };
  }, []);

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
      fetchTindakan({
        q,
        kategori:
          categoryFilter === 'ALL' ? '' : (categoryFilter as KategoriTindakan),
        status: statusFilter === 'ALL' ? '' : statusFilter,
        mapping: mappingFilter === 'ALL' ? '' : mappingFilter,
        scope: scopeFilter === 'ALL' ? '' : scopeFilter,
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
          setSelectedItem((prev) =>
            prev ? (res.data.find((d) => d.id === prev.id) ?? prev) : null,
          );
          if (currentPage > res.meta.lastPage && res.meta.lastPage >= 1) {
            setCurrentPage(res.meta.lastPage);
          }
        })
        .catch((e) => {
          if (!batal) setLoadError(pesanError(e, 'Gagal memuat master tindakan.'));
        })
        .finally(() => {
          if (!batal) setLoading(false);
        });
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [
    q,
    categoryFilter,
    statusFilter,
    mappingFilter,
    scopeFilter,
    sortField,
    sortDirection,
    currentPage,
    pageSize,
    reloadKey,
  ]);

  // Riwayat & riwayat tarif dimuat saat tab Tarif/Riwayat dibuka.
  const selectedId = selectedItem?.id ?? null;
  const selectedUpdated = selectedItem?.diperbaruiPada ?? null;
  useEffect(() => {
    if (!selectedId || detailTab === 'ringkasan') return;
    let batal = false;
    const t = setTimeout(() => {
      setRiwayatLoading(true);
      fetchRiwayatTindakan(selectedId)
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

  const pilihItem = (item: MasterTindakanItem | null) => {
    if (item?.id !== selectedItem?.id) setRiwayat(null);
    setSelectedItem(item);
  };

  const terapkan = (item: MasterTindakanItem) => {
    setItems((prev) => prev.map((d) => (d.id === item.id ? item : d)));
    setSelectedItem((prev) => (prev?.id === item.id ? item : prev));
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setQ('');
    setCategoryFilter('ALL');
    setStatusFilter('ALL');
    setMappingFilter('ALL');
    setScopeFilter('ALL');
    setSortField('kode');
    setSortDirection('asc');
    setCurrentPage(1);
  };

  const handleToggleItemStatus = async (target: MasterTindakanItem) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await ubahStatusTindakan(target.id, target.status !== 'aktif');
      terapkan(res.data);
      setNotice({ type: 'success', text: res.message });
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e) });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenAddModal = () => {
    setForm({
      ...FORM_KOSONG,
      kode: opsi?.kodeBerikutnya ?? '',
      kategori: opsi?.kategori[0]?.value ?? 'konsultasi',
    });
    setFormErrors({});
    setFormMessage(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (item: MasterTindakanItem) => {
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
    if (saving || !form.nama.trim()) return;
    setSaving(true);
    setFormErrors({});
    setFormMessage(null);
    try {
      const payload = payloadDariForm(form);
      if (editingItem) {
        const { kode: _kode, ...ubah } = payload;
        void _kode;
        const res = await ubahTindakan(editingItem.id, ubah);
        terapkan(res.data);
        setEditingItem(null);
        setNotice({ type: 'success', text: res.message });
      } else {
        const res = await tambahTindakan(payload);
        pilihItem(res.data);
        setDetailTab('ringkasan');
        setIsAddModalOpen(false);
        setNotice({ type: 'success', text: res.message });
        muatUlang();
        fetchOpsiTindakan()
          .then(setOpsi)
          .catch(() => undefined);
      }
    } catch (err) {
      setFormErrors(errorField(err));
      setFormMessage(pesanError(err, 'Gagal menyimpan tindakan.'));
    } finally {
      setSaving(false);
    }
  };

  // CSV Template & Ekspor Data (ekspor dibuat server, mengikuti filter aktif)
  const handleDownloadCsv = async (onlyTemplate: boolean) => {
    if (onlyTemplate) {
      unduhBlob(
        'template-master-tindakan.csv',
        new Blob(['﻿' + TEMPLATE_CSV_TINDAKAN], {
          type: 'text/csv;charset=utf-8;',
        }),
      );
      return;
    }
    if (exporting) return;
    setExporting(true);
    try {
      unduhBlob('data-master-tindakan-prosedur.csv', await eksporTindakan(filterApi()));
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

    const { rows, headerValid } = bacaCsvTindakan(await file.text());
    if (!headerValid || rows.length === 0) {
      setNotice({
        type: 'error',
        text: 'File tidak dapat dibaca. Gunakan header sesuai template (kode, nama_tindakan, kategori, ...).',
      });
      return;
    }

    const total: HasilImporTindakan = { dibuat: 0, diperbarui: 0, tidakBerubah: 0, gagal: [] };
    let terkirim = 0;
    try {
      for (let i = 0; i < rows.length; i += MAKS_BARIS_IMPOR) {
        setImportProgress(`Mengimpor ${terkirim} / ${rows.length} baris…`);
        const batch = rows.slice(i, i + MAKS_BARIS_IMPOR);
        const h = await imporTindakan(batch);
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
      fetchOpsiTindakan()
        .then(setOpsi)
        .catch(() => undefined);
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

  const kategoriOpsi = opsi?.kategori ?? [];
  const tarifUmumAktif = selectedItem?.tarifUmum;

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          1. BANNER INFORMASI ATAS
         ===================================================================== */}
      <div className="rounded-xl border border-sky-200/80 bg-[#f0f8fc] px-4 py-3 flex items-center gap-2.5 text-xs text-[#0f3d56]">
        <Info className="w-4 h-4 text-[#008ba6] shrink-0" />
        <p>
          Tarif tindakan disimpan terpisah dari tarif layanan dan dikaitkan ke
          ID master tindakan. Mapping KPTL dan SNOMED CT bersifat lokal.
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
          2. GRID UTAMA 2 KOLOM: DAFTAR TINDAKAN (KIRI) & DETAIL (KANAN)
         ===================================================================== */}
      <div
        className={`grid grid-cols-1 ${
          selectedItem ? 'xl:grid-cols-[1.65fr_1fr]' : 'grid-cols-1'
        } gap-4 items-start`}
      >
        {/* ===================================================================
            KOLOM KIRI: DAFTAR TINDAKAN & PROSEDUR
           =================================================================== */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          {/* Header Kartu Kiri */}
          <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
                Daftar Tindakan &amp; Prosedur
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                Terminologi klinis lokal dengan mapping kode yang terukur.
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
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>{exporting ? 'Mengekspor…' : 'Ekspor Data'}</span>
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
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:opacity-50"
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
                    <span>Tambah tindakan</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Search Bar & 4 Kartu Filter */}
          <div className="px-5 pb-4 space-y-3 text-xs">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                maxLength={100}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode, nama tindakan, ICD-9-CM, KPTL, SNOMED CT..."
                className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            {/* 4 Kartu Filter Dropdown */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {/* Filter 1: Kategori */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-2.5">
                <label
                  htmlFor="filter-tindakan-kategori"
                  className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56] mb-1.5"
                >
                  <ListFilter className="w-3.5 h-3.5 text-[#008ba6]" />
                  <span>Kategori</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-tindakan-kategori"
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="ALL">Semua kategori</option>
                    {kategoriOpsi.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Filter 2: Status */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-2.5">
                <label
                  htmlFor="filter-tindakan-status"
                  className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56] mb-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#008ba6]" />
                  <span>Status</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-tindakan-status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(
                        e.target.value as 'ALL' | TindakanStatusKey,
                      );
                      setCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="ALL">Semua status</option>
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Filter 3: Mapping */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-2.5">
                <label
                  htmlFor="filter-tindakan-mapping"
                  className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56] mb-1.5"
                >
                  <Code2 className="w-3.5 h-3.5 text-[#008ba6]" />
                  <span>Mapping</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-tindakan-mapping"
                    value={mappingFilter}
                    onChange={(e) => {
                      setMappingFilter(
                        e.target.value as 'ALL' | TindakanMappingStatusKey,
                      );
                      setCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="ALL">Semua mapping</option>
                    <option value="perlu_review">Perlu review</option>
                    <option value="tervalidasi_lokal">Tervalidasi lokal</option>
                    <option value="belum_dipetakan">Belum dipetakan</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>

              {/* Filter 4: Unit / Scope */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-2.5">
                <label
                  htmlFor="filter-tindakan-scope"
                  className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56] mb-1.5"
                >
                  <Building2 className="w-3.5 h-3.5 text-[#008ba6]" />
                  <span>Unit / Scope</span>
                </label>
                <div className="relative">
                  <select
                    id="filter-tindakan-scope"
                    value={scopeFilter}
                    onChange={(e) => {
                      setScopeFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="ALL">Semua scope</option>
                    <option value="semua">Semua unit</option>
                    {(opsi?.poli ?? []).map((scope) => (
                      <option key={scope.id} value={String(scope.id)}>
                        {scope.nama}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Sub-bar Jumlah Data + Urutkan + Reset Filter */}
            <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <ListFilter className="w-3.5 h-3.5 text-slate-400" />
                <span>
                  Menampilkan{' '}
                  <strong className="font-bold text-[#0f3d56]">
                    {totalItems.toLocaleString('id-ID')}
                  </strong>{' '}
                  data
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-500">Urutkan</span>

                <div className="relative w-32">
                  <select
                    aria-label="Urutkan Tindakan"
                    value={sortField}
                    onChange={(e) => {
                      setSortField(e.target.value as TindakanSortFieldKey);
                      setCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-7 py-1.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="kode">Kode</option>
                    <option value="nama">Nama</option>
                    <option value="kategori">Kategori</option>
                    <option value="tarifUmum">Tarif Umum</option>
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

          {/* Tabel Daftar Tindakan & Prosedur */}
          <div className="overflow-x-auto border-t border-slate-200/80">
            <table className="w-full text-left border-collapse min-w-[960px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="pl-5 pr-3 py-3.5 min-w-[230px]">
                    TINDAKAN / PROSEDUR
                  </th>
                  <th className="px-3 py-3.5">KATEGORI</th>
                  <th className="px-3 py-3.5">UNIT / SCOPE</th>
                  <th className="px-3 py-3.5">PROFESI</th>
                  <th className="px-3 py-3.5">ICD-9-CM</th>
                  <th className="px-3 py-3.5">PENAGIHAN</th>
                  <th className="px-3 py-3.5">BMHP</th>
                  <th className="px-3 py-3.5">UMUM</th>
                  <th className="px-3 py-3.5">BPJS</th>
                  <th className="pl-3 pr-5 py-3.5">STATUS</th>
                </tr>
              </thead>

              <tbody
                className={`divide-y divide-slate-200/70 text-xs transition-opacity ${
                  loading && items.length > 0 ? 'opacity-60' : ''
                }`}
              >
                {loadError ? (
                  <tr>
                    <td colSpan={10} className="py-12 px-5 text-center">
                      <p className="text-rose-600">{loadError}</p>
                      <button
                        type="button"
                        onClick={muatUlang}
                        className="mt-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-[#0f3d56] cursor-pointer"
                      >
                        Coba lagi
                      </button>
                    </td>
                  </tr>
                ) : loading && items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="py-12 px-5 text-center text-slate-400"
                    >
                      <Loader2 className="w-4 h-4 animate-spin inline-block mr-2 align-[-3px]" />
                      Memuat master tindakan…
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="py-12 px-5 text-center text-slate-400"
                    >
                      Tidak ada tindakan atau prosedur yang sesuai filter.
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
                            ? 'bg-[#edf7fc]'
                            : 'hover:bg-slate-50/80 bg-white'
                        }`}
                      >
                        {/* TINDAKAN / PROSEDUR */}
                        <td className="pl-5 pr-3 py-4 align-middle">
                          <p className="font-mono text-xs font-extrabold text-[#008ba6]">
                            {item.kode}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 leading-snug">
                            {item.nama}
                          </p>
                        </td>

                        {/* KATEGORI */}
                        <td className="px-3 py-4 align-middle text-[#0f3d56] whitespace-nowrap">
                          {item.kategoriLabel}
                        </td>

                        {/* UNIT / SCOPE */}
                        <td className="px-3 py-4 align-middle text-[#0f3d56] whitespace-nowrap">
                          {item.unit?.nama ?? 'Semua unit'}
                        </td>

                        {/* PROFESI */}
                        <td className="px-3 py-4 align-middle text-slate-500 whitespace-nowrap">
                          {item.profesi.length
                            ? item.profesi.map((p) => p.label).join(', ')
                            : 'Belum diatur'}
                        </td>

                        {/* ICD-9-CM */}
                        <td className="px-3 py-4 align-middle whitespace-nowrap">
                          {item.icd9cm.code ? (
                            <>
                              <span className="font-bold text-[#0f3d56]">
                                {item.icd9cm.code}
                              </span>{' '}
                              <span className="text-[11px] text-slate-400">
                                versi {item.icd9cm.versi}
                              </span>
                            </>
                          ) : (
                            <span className="font-medium text-amber-600">
                              Belum diatur
                            </span>
                          )}
                        </td>

                        {/* PENAGIHAN */}
                        <td className="px-3 py-4 align-middle text-[#0f3d56] whitespace-nowrap">
                          {item.billable ? 'Billable' : 'Non-billable'}
                        </td>

                        {/* BMHP */}
                        <td className="px-3 py-4 align-middle text-[#0f3d56] whitespace-nowrap">
                          {item.butuhBmhp ? 'Ya' : 'Tidak'}
                        </td>

                        {/* UMUM */}
                        <td className="px-3 py-4 align-middle font-bold text-emerald-700 tabular-nums whitespace-nowrap">
                          {item.tarifUmum !== null ? (
                            formatRupiah(item.tarifUmum)
                          ) : (
                            <span className="font-medium text-amber-600">
                              Belum diatur
                            </span>
                          )}
                        </td>

                        {/* BPJS */}
                        <td className="px-3 py-4 align-middle whitespace-nowrap">
                          {item.tarifBpjs !== null ? (
                            <span className="font-bold text-[#0f3d56] tabular-nums">
                              {formatRupiah(item.tarifBpjs)}
                            </span>
                          ) : (
                            <span className="font-medium text-amber-600">
                              Belum diatur
                            </span>
                          )}
                        </td>

                        {/* STATUS */}
                        <td className="pl-3 pr-5 py-4 align-middle whitespace-nowrap">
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
                  {totalItems.toLocaleString('id-ID')}
                </strong>{' '}
                Hasil
              </span>

              <div className="flex items-center gap-2">
                <label htmlFor="per-halaman-tindakan">Per Halaman</label>
                <div className="relative">
                  <select
                    id="per-halaman-tindakan"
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

              {buildPaginationPages(safePage, totalPages).map((page, idx) =>
                page === 'ellipsis' ? (
                  <span
                    key={`tnd-ellipsis-${idx}`}
                    className="px-1 text-slate-400 select-none"
                  >
                    ...
                  </span>
                ) : (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`min-w-8 h-8 px-1.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      page === safePage
                        ? 'bg-[#e6f6f9] border-[#009bb8] text-[#008ba6]'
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
            KOLOM KANAN: PANEL DETAIL TINDAKAN & PROSEDUR
           =================================================================== */}
        {selectedItem && (
          <aside className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 space-y-4">
            {/* Header Detail */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-[#e6f6f9] text-[#008ba6] flex items-center justify-center shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>

                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-extrabold text-[#0f3d56] leading-snug">
                    {selectedItem.nama}
                  </h2>
                  <p className="text-xs font-mono text-slate-400 mt-0.5">
                    {selectedItem.kode}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => pilihItem(null)}
                aria-label="Tutup panel detail"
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
                  {selectedItem.kategoriLabel}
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
                  Klinis
                </p>
              </div>
            </div>

            {/* Ringkasan */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                RINGKASAN
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {selectedItem.ringkasan || 'Ringkasan belum diisi.'}
              </p>
            </div>

            {/* Tab Switcher: Ringkasan | Tarif | Riwayat */}
            <div
              role="tablist"
              aria-label="Detail Tindakan Tabs"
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

            {/* Konten Tab Detail */}
            {detailTab === 'ringkasan' && (
              <div className="space-y-2.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  MAPPING LOKAL
                </p>

                <dl className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">ICD-9-CM</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {selectedItem.icd9cm.code
                        ? `${selectedItem.icd9cm.code} · ${selectedItem.icd9cm.versi}`
                        : 'Belum diatur'}
                    </dd>
                  </div>

                  {selectedItem.icd9cm.display && (
                    <div className="flex items-center justify-between gap-3">
                      <dt className="text-slate-500">Nama ICD-9-CM</dt>
                      <dd className="font-bold text-[#0f3d56] text-right">
                        {selectedItem.icd9cm.display}
                      </dd>
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">KPTL</dt>
                    <dd className="font-mono font-bold text-[#0f3d56] text-right">
                      {selectedItem.kptlCode || '-'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">SNOMED CT</dt>
                    <dd className="font-mono font-bold text-[#0f3d56] text-right">
                      {selectedItem.snomed.code || '-'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Status mapping lokal</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {getMappingLabel(selectedItem.mappingStatus)}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Scope unit / poli</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {selectedItem.unit
                        ? `${selectedItem.unit.kode ?? '-'} · ${selectedItem.unit.nama}`
                        : 'SEMUA-UNIT · Semua unit'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Profesi berwenang</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {selectedItem.profesi.length
                        ? selectedItem.profesi.map((p) => p.label).join(', ')
                        : 'Belum dikonfigurasi'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Penagihan</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {selectedItem.billable ? 'Billable' : 'Non-billable'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Kebutuhan BMHP</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {selectedItem.butuhBmhp
                        ? 'Memerlukan BMHP'
                        : 'Tidak memerlukan BMHP'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Sumber</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {selectedItem.sumber || '-'}
                    </dd>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-slate-500">Berlaku</dt>
                    <dd className="font-bold text-[#0f3d56] text-right">
                      {selectedItem.tarifBerlakuMulai
                        ? `${formatTanggal(selectedItem.tarifBerlakuMulai)} s.d. Tanpa batas akhir`
                        : 'Tarif belum diatur'}
                    </dd>
                  </div>
                </dl>

                {/* Kesiapan SATUSEHAT (Procedure) */}
                <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      KESIAPAN SATUSEHAT
                    </p>
                    {selectedItem.satuSehat.status === 'siap' ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                        Siap dipakai
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-700">
                        Perlu dilengkapi
                      </span>
                    )}
                  </div>
                  <dl className="font-mono text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-2 space-y-1 break-all">
                    <div>
                      <dt className="inline text-slate-400">category: </dt>
                      <dd className="inline">
                        {selectedItem.satuSehat.category.code} ·{' '}
                        {selectedItem.satuSehat.category.display}
                      </dd>
                    </div>
                    {selectedItem.satuSehat.coding.map((c) => (
                      <div key={c.system}>
                        <dt className="inline text-slate-400">code: </dt>
                        <dd className="inline">
                          {c.system} | {c.code} · {c.display}
                        </dd>
                      </div>
                    ))}
                  </dl>
                  {selectedItem.satuSehat.kendala.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-rose-700">
                      {selectedItem.satuSehat.kendala.map((k) => (
                        <li key={k} className="flex gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                          <span>{k}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {selectedItem.satuSehat.peringatan.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-amber-700">
                      {selectedItem.satuSehat.peringatan.map((k) => (
                        <li key={k} className="flex gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                          <span>{k}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {detailTab === 'tarif' && (
              <div className="space-y-3 text-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  TARIF TERKAIT MASTER TINDAKAN
                </p>

                <div className="rounded-xl border border-slate-200/90 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Tarif Umum</span>
                    <span className="font-extrabold text-emerald-700 tabular-nums">
                      {tarifUmumAktif !== null && tarifUmumAktif !== undefined
                        ? formatRupiah(tarifUmumAktif)
                        : 'Belum diatur'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Tarif BPJS / JKN</span>
                    <span className="font-bold text-amber-600">
                      {selectedItem.tarifBpjs !== null
                        ? formatRupiah(selectedItem.tarifBpjs)
                        : 'Belum diatur'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Mode Penagihan</span>
                    <span className="font-bold text-[#0f3d56]">
                      {selectedItem.billable ? 'Billable' : 'Non-billable'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Komponen BMHP</span>
                    <span className="font-bold text-[#0f3d56]">
                      {selectedItem.butuhBmhp
                        ? 'Termasuk / Terpisah BMHP'
                        : 'Tidak memerlukan BMHP'}
                    </span>
                  </div>
                </div>

                {/* Riwayat masa berlaku tarif */}
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  RIWAYAT TARIF
                </p>
                {riwayatLoading && !riwayat ? (
                  <p className="text-slate-400">Memuat riwayat tarif…</p>
                ) : !riwayat?.tarif.length ? (
                  <p className="text-slate-400">Belum ada riwayat tarif.</p>
                ) : (
                  <div className="space-y-2">
                    {riwayat.tarif.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-xl border border-slate-200/90 p-3 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="font-bold text-[#0f3d56]">
                            {t.penjamin === 'umum' ? 'Umum' : 'BPJS / JKN'}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatTanggal(t.berlakuMulai)} s.d.{' '}
                            {t.berlakuSampai
                              ? formatTanggal(t.berlakuSampai)
                              : 'Tanpa batas akhir'}
                          </p>
                        </div>
                        <span className="font-bold tabular-nums text-[#0f3d56]">
                          {formatRupiah(t.nominal)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {detailTab === 'riwayat' && (
              <div className="space-y-2.5 text-xs">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  RIWAYAT PERUBAHAN LOKAL
                </p>

                {riwayatLoading && !riwayat ? (
                  <p className="text-slate-400">Memuat riwayat…</p>
                ) : !riwayat?.riwayat.length ? (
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

            {/* Kotak Catatan Mapping Lokal */}
            <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 flex items-start gap-2.5 text-[11px] text-slate-500">
              <Info className="w-4 h-4 text-[#008ba6] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Mapping ini bersifat lokal dan tidak membuktikan bahwa data
                telah dikirim atau diterima SATUSEHAT.
              </p>
            </div>

            {/* Tombol Aksi Bawah Panel Detail */}
            {bisaKelola && (
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleOpenEdit(selectedItem)}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-slate-500" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleItemStatus(selectedItem)}
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer disabled:opacity-50"
                >
                  {selectedItem.status === 'aktif' ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                      <span>Nonaktifkan</span>
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5 text-[#008ba6]" />
                      <span>Aktifkan</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* =====================================================================
          3/4. MODAL TAMBAH / EDIT TINDAKAN & MAPPING LOKAL
         ===================================================================== */}
      {(isAddModalOpen || editingItem) &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                    {editingItem ? editingItem.kode : 'MASTER TINDAKAN & PROSEDUR'}
                  </p>
                  <h3 className="text-base font-extrabold text-[#0f3d56]">
                    {editingItem
                      ? 'Edit Tindakan & Mapping Lokal'
                      : 'Tambah Tindakan Baru'}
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
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Kode Tindakan {!editingItem && <span className="text-rose-500">*</span>}
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      disabled={!!editingItem}
                      value={form.kode}
                      onChange={(e) => setField('kode', e.target.value)}
                      placeholder="Otomatis bila kosong"
                      className={`${inputClass} font-mono uppercase disabled:bg-slate-50 disabled:text-slate-400`}
                    />
                    {fieldError('kode')}
                  </div>

                  <div className="col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">
                      Nama Tindakan / Prosedur{' '}
                      <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={255}
                      value={form.nama}
                      onChange={(e) => setField('nama', e.target.value)}
                      placeholder="Contoh: Nebulisasi saluran napas"
                      className={inputClass}
                    />
                    {fieldError('nama')}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Kategori
                    </label>
                    <select
                      value={form.kategori}
                      onChange={(e) =>
                        setField('kategori', e.target.value as KategoriTindakan)
                      }
                      className={selectClass}
                    >
                      {kategoriOpsi.map((k) => (
                        <option key={k.value} value={k.value}>
                          {k.label}
                        </option>
                      ))}
                    </select>
                    {fieldError('kategori')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Unit / Scope
                    </label>
                    <select
                      value={form.poliId}
                      onChange={(e) => setField('poliId', e.target.value)}
                      className={selectClass}
                    >
                      <option value="">Semua unit</option>
                      {(opsi?.poli ?? []).map((p) => (
                        <option key={p.id} value={String(p.id)}>
                          {p.nama}
                        </option>
                      ))}
                    </select>
                    {fieldError('poliId')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Status Mapping Lokal
                    </label>
                    <select
                      value={form.mappingStatus}
                      onChange={(e) =>
                        setField(
                          'mappingStatus',
                          e.target.value as TindakanMappingStatusKey,
                        )
                      }
                      className={selectClass}
                    >
                      <option value="perlu_review">Perlu review</option>
                      <option value="tervalidasi_lokal">Tervalidasi lokal</option>
                      <option value="belum_dipetakan">Belum dipetakan</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      ICD-9-CM
                    </label>
                    <input
                      type="text"
                      maxLength={10}
                      value={form.icd9cmCode}
                      onChange={(e) => setField('icd9cmCode', e.target.value)}
                      placeholder="Contoh: 93.94"
                      className={`${inputClass} font-mono`}
                    />
                    {fieldError('icd9cmCode')}
                  </div>

                  <div className="col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">
                      Nama ICD-9-CM (display SATUSEHAT)
                    </label>
                    <input
                      type="text"
                      maxLength={255}
                      value={form.icd9cmDisplay}
                      onChange={(e) => setField('icd9cmDisplay', e.target.value)}
                      placeholder="Contoh: Respiratory medication administered by nebulizer"
                      className={inputClass}
                    />
                    {fieldError('icd9cmDisplay')}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Kode KPTL
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={form.kptlCode}
                      onChange={(e) => setField('kptlCode', e.target.value)}
                      placeholder="KPTL.01.01.009"
                      className={`${inputClass} font-mono`}
                    />
                    {fieldError('kptlCode')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      SNOMED CT
                    </label>
                    <input
                      type="text"
                      maxLength={18}
                      value={form.snomedCode}
                      onChange={(e) => setField('snomedCode', e.target.value)}
                      placeholder="56251003"
                      className={`${inputClass} font-mono`}
                    />
                    {fieldError('snomedCode')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Display SNOMED CT
                    </label>
                    <input
                      type="text"
                      maxLength={255}
                      value={form.snomedDisplay}
                      onChange={(e) => setField('snomedDisplay', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Tarif Umum (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={form.tarifUmum}
                      onChange={(e) => setField('tarifUmum', e.target.value)}
                      placeholder="Belum diatur"
                      className={`${inputClass} font-semibold tabular-nums`}
                    />
                    {fieldError('tarifUmum')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Tarif BPJS (Rp)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      value={form.tarifBpjs}
                      onChange={(e) => setField('tarifBpjs', e.target.value)}
                      placeholder="Belum diatur"
                      className={`${inputClass} font-semibold tabular-nums`}
                    />
                    {fieldError('tarifBpjs')}
                  </div>

                  <div className="flex flex-col justify-end gap-1.5 pb-1">
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.billable}
                        onChange={(e) => setField('billable', e.target.checked)}
                        className="accent-[#009bb8]"
                      />
                      Ditagihkan (billable)
                    </label>
                    <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.butuhBmhp}
                        onChange={(e) => setField('butuhBmhp', e.target.checked)}
                        className="accent-[#009bb8]"
                      />
                      Memerlukan BMHP
                    </label>
                  </div>
                </div>

                <div>
                  <p className="block font-bold text-slate-700 mb-1">
                    Profesi Berwenang
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(opsi?.profesi ?? []).map((p) => {
                      const aktif = form.profesi.includes(p.value);
                      return (
                        <button
                          key={p.value}
                          type="button"
                          onClick={() =>
                            setField(
                              'profesi',
                              aktif
                                ? form.profesi.filter((v) => v !== p.value)
                                : [...form.profesi, p.value],
                            )
                          }
                          aria-pressed={aktif}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                            aktif
                              ? 'bg-[#e6f6f9] border-[#009bb8] text-[#008ba6]'
                              : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                    {!opsi?.profesi.length && (
                      <span className="text-slate-400">
                        Belum ada data profesi di Master SDMK.
                      </span>
                    )}
                  </div>
                  {fieldError('profesi')}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Ringkasan Klinis
                  </label>
                  <textarea
                    rows={2}
                    maxLength={2000}
                    value={form.ringkasan}
                    onChange={(e) => setField('ringkasan', e.target.value)}
                    placeholder="Deskripsi singkat tindakan klinis..."
                    className={inputClass}
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={tutupModal}
                    disabled={saving}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {saving
                      ? 'Menyimpan…'
                      : editingItem
                        ? 'Simpan Perubahan'
                        : 'Simpan Tindakan'}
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
