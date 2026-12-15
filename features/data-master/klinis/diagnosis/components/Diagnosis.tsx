'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import type {
  HasilImporDiagnosis,
  Icd10DiagnosisItem,
  Icd10MappingStatusKey,
  Icd10SortFieldKey,
  Icd10StatusKey,
  Icd10Terminologi,
} from '@/types/domain/diagnosis';
import {
  MAKS_BARIS_IMPOR,
  errorField,
  eksporDiagnosis,
  fetchDiagnosis,
  imporDiagnosis,
  pesanError,
  tambahDiagnosis,
  ubahDiagnosis,
  ubahMappingDiagnosis,
  ubahStatusDiagnosis,
} from '../services/diagnosisApi';
import { bacaCsvDiagnosis, unduhBlob } from '../services/csvDiagnosis';

export type {
  Icd10DiagnosisItem,
  Icd10MappingStatusKey,
  Icd10SortFieldKey,
  Icd10StatusKey,
} from '@/types/domain/diagnosis';
import { isPengelola } from '@/types/role';

const TEMPLATE_CSV =
  'kode,terminologi,versi,diagnosis,definisi,status\n' +
  'A00,ICD-10-WHO,ICD10_2010,Cholera,Infeksi saluran cerna akut oleh Vibrio cholerae,aktif\n';

type Notice = {
  type: 'success' | 'error' | 'info';
  text: string;
  detail?: string[];
} | null;

function formatNumberId(value: number): string {
  return value.toLocaleString('id-ID');
}

function formatTanggal(iso: string | null): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function buildPaginationPages(
  currentPage: number,
  totalPages: number,
): Array<number | 'ellipsis'> {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  if (currentPage <= 2) {
    return [1, 2, 'ellipsis', totalPages];
  }

  if (currentPage >= totalPages - 1) {
    return [1, 'ellipsis', totalPages - 1, totalPages];
  }

  return [1, 'ellipsis', currentPage, 'ellipsis', totalPages];
}

function ringkasImpor(h: HasilImporDiagnosis): string {
  return `${formatNumberId(h.dibuat)} kode baru, ${formatNumberId(
    h.diperbarui,
  )} diperbarui, ${formatNumberId(h.tidakBerubah)} tidak berubah, ${formatNumberId(
    h.gagal.length,
  )} baris gagal`;
}

export default function MasterDiagnosisIcd10() {
  // Tombol ubah hanya untuk admin; backend tetap menegakkan izin.
  const bisaKelola = useAppSelector(
    (s) => isPengelola(s.auth.user?.roles),
  );

  const [diagnoses, setDiagnoses] = useState<Icd10DiagnosisItem[]>([]);
  const [totalResults, setTotalResults] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedDiagnosis, setSelectedDiagnosis] =
    useState<Icd10DiagnosisItem | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  // Filter & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | Icd10StatusKey>(
    'ALL',
  );
  const [terminologyFilter, setTerminologyFilter] = useState<string>(
    'ICD-10-WHO',
  );
  const [sortField, setSortField] = useState<Icd10SortFieldKey>('kode');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Pagination
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Menu & Modal State
  const [isMoreActionsOpen, setIsMoreActionsOpen] = useState(false);
  const [openRowMenuId, setOpenRowMenuId] = useState<number | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingDiagnosis, setEditingDiagnosis] =
    useState<Icd10DiagnosisItem | null>(null);
  const [saving, setSaving] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [importProgress, setImportProgress] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Form Tambah Diagnosis Baru
  const [newKode, setNewKode] = useState('');
  const [newTerminologi, setNewTerminologi] =
    useState<Icd10Terminologi>('ICD-10-WHO');
  const [newVersi, setNewVersi] = useState('ICD10_2010');
  const [newDiagnosisName, setNewDiagnosisName] = useState('');
  const [newDefinisi, setNewDefinisi] = useState('');
  const [newMappingStatus, setNewMappingStatus] =
    useState<Icd10MappingStatusKey>('belum_dipetakan');

  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  const filterApi = () => ({
    q,
    status: statusFilter === 'ALL' ? ('' as const) : statusFilter,
    terminologi:
      terminologyFilter === 'ALL'
        ? ('' as const)
        : (terminologyFilter as Icd10Terminologi),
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
      fetchDiagnosis({
        q,
        status: statusFilter === 'ALL' ? '' : statusFilter,
        terminologi:
          terminologyFilter === 'ALL'
            ? ''
            : (terminologyFilter as Icd10Terminologi),
        urut: sortField,
        arah: sortDirection,
        page: currentPage,
        limit: pageSize,
      })
        .then((res) => {
          if (batal) return;
          setDiagnoses(res.data);
          setTotalResults(res.meta.totalData);
          setTotalPages(Math.max(1, res.meta.lastPage));
          setLoadError(null);
          setSelectedDiagnosis(
            (prev) =>
              res.data.find((d) => d.id === prev?.id) ?? prev ?? res.data[0] ?? null,
          );
          if (currentPage > res.meta.lastPage && res.meta.lastPage >= 1) {
            setCurrentPage(res.meta.lastPage);
          }
        })
        .catch((e) => {
          if (!batal) {
            setLoadError(pesanError(e, 'Gagal memuat master diagnosis.'));
          }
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
    statusFilter,
    terminologyFilter,
    sortField,
    sortDirection,
    currentPage,
    pageSize,
    reloadKey,
  ]);

  const muatUlang = () => setReloadKey((k) => k + 1);

  const safePage = Math.min(currentPage, totalPages);
  const startNumber = totalResults === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endNumber = Math.min(safePage * pageSize, totalResults);

  const terapkan = (item: Icd10DiagnosisItem) => {
    setDiagnoses((prev) => prev.map((d) => (d.id === item.id ? item : d)));
    setSelectedDiagnosis((prev) => (prev?.id === item.id ? item : prev));
  };

  // Toggle status aktif / nonaktif (tidak ada hapus: kode dirujuk rekam medis)
  const handleToggleStatus = async (target: Icd10DiagnosisItem) => {
    setOpenRowMenuId(null);
    if (busyId) return;
    setBusyId(target.id);
    try {
      const res = await ubahStatusDiagnosis(
        target.id,
        target.status !== 'aktif',
      );
      terapkan(res.data);
      setNotice({ type: 'success', text: res.message });
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e) });
    } finally {
      setBusyId(null);
    }
  };

  // Toggle validasi mapping lokal
  const handleToggleLocalMapping = async (target: Icd10DiagnosisItem) => {
    setOpenRowMenuId(null);
    if (busyId) return;
    setBusyId(target.id);
    try {
      const res = await ubahMappingDiagnosis(
        target.id,
        target.mappingStatus === 'belum_dipetakan'
          ? 'tervalidasi_lokal'
          : 'belum_dipetakan',
      );
      terapkan(res.data);
      setNotice({ type: 'success', text: res.message });
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e) });
    } finally {
      setBusyId(null);
    }
  };

  const bukaTambah = () => {
    setFormErrors({});
    setFormMessage(null);
    setIsAddModalOpen(true);
  };

  const bukaEdit = (item: Icd10DiagnosisItem) => {
    setSelectedDiagnosis(item);
    setFormErrors({});
    setFormMessage(null);
    setEditingDiagnosis(item);
  };

  // Tambah Diagnosis Baru
  const handleCreateDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !newKode.trim() || !newDiagnosisName.trim()) return;
    setSaving(true);
    setFormErrors({});
    setFormMessage(null);
    try {
      const res = await tambahDiagnosis({
        kode: newKode.trim(),
        terminologi: newTerminologi,
        versi: newVersi.trim() || 'ICD10_2010',
        diagnosis: newDiagnosisName.trim(),
        definisi: newDefinisi.trim() || null,
        mappingStatus: newMappingStatus,
      });
      setSelectedDiagnosis(res.data);
      setNewKode('');
      setNewDiagnosisName('');
      setNewDefinisi('');
      setNewMappingStatus('belum_dipetakan');
      setIsAddModalOpen(false);
      setCurrentPage(1);
      muatUlang();
      setNotice({ type: 'success', text: res.message });
    } catch (err) {
      setFormErrors(errorField(err));
      setFormMessage(pesanError(err, 'Gagal menyimpan diagnosis.'));
    } finally {
      setSaving(false);
    }
  };

  // Simpan perubahan Edit Diagnosis
  const handleEditDiagnosis = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !editingDiagnosis) return;
    setSaving(true);
    setFormErrors({});
    setFormMessage(null);
    try {
      const res = await ubahDiagnosis(editingDiagnosis.id, {
        diagnosis: editingDiagnosis.diagnosis.trim(),
        definisi: editingDiagnosis.definisi?.trim() || null,
        status: editingDiagnosis.status,
        mappingStatus: editingDiagnosis.mappingStatus,
      });
      terapkan(res.data);
      setEditingDiagnosis(null);
      setNotice({ type: 'success', text: res.message });
    } catch (err) {
      setFormErrors(errorField(err));
      setFormMessage(pesanError(err, 'Gagal menyimpan perubahan.'));
    } finally {
      setSaving(false);
    }
  };

  // Ekspor (dibuat server, mengikuti filter aktif) & Template CSV
  const handleDownloadCsv = async (onlyTemplate: boolean) => {
    setIsMoreActionsOpen(false);
    if (onlyTemplate) {
      unduhBlob(
        'template-icd10-2010.csv',
        new Blob(['﻿' + TEMPLATE_CSV], { type: 'text/csv;charset=utf-8;' }),
      );
      return;
    }
    if (exporting) return;
    setExporting(true);
    try {
      unduhBlob(
        'master-diagnosis-icd10-2010.csv',
        await eksporDiagnosis(filterApi()),
      );
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e, 'Gagal mengekspor katalog.') });
    } finally {
      setExporting(false);
    }
  };

  // Impor CSV: dikirim bertahap (maks. 1.000 baris per permintaan), upsert per kode.
  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setIsMoreActionsOpen(false);
    if (!file || importProgress) return;

    const { rows, kolomKodeAda } = bacaCsvDiagnosis(await file.text());
    if (!kolomKodeAda || rows.length === 0) {
      setNotice({
        type: 'error',
        text: 'File tidak dapat dibaca. Pastikan baris pertama berisi header (kode, diagnosis, ...) sesuai template.',
      });
      return;
    }

    const total: HasilImporDiagnosis = {
      dibuat: 0,
      diperbarui: 0,
      tidakBerubah: 0,
      gagal: [],
    };
    let terkirim = 0;
    try {
      for (let i = 0; i < rows.length; i += MAKS_BARIS_IMPOR) {
        setImportProgress(
          `Mengimpor ${formatNumberId(terkirim)} / ${formatNumberId(rows.length)} baris…`,
        );
        const batch = rows.slice(i, i + MAKS_BARIS_IMPOR);
        const h = await imporDiagnosis(batch);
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
        text: `Impor berhenti setelah ${formatNumberId(terkirim)} dari ${formatNumberId(
          rows.length,
        )} baris: ${pesanError(err)}`,
        detail: terkirim ? [`Sudah tersimpan: ${ringkasImpor(total)}.`] : undefined,
      });
    } finally {
      setImportProgress(null);
      setCurrentPage(1);
      muatUlang();
    }
  };

  const tutupModal = () => {
    if (saving) return;
    setIsAddModalOpen(false);
    setEditingDiagnosis(null);
  };

  const fieldError = (key: string) =>
    formErrors[key] ? (
      <p className="mt-1 text-[11px] font-medium text-rose-600">
        {formErrors[key]}
      </p>
    ) : null;

  const pesanForm = formMessage && Object.keys(formErrors).length === 0 && (
    <div
      role="alert"
      className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
    >
      {formMessage}
    </div>
  );

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          1. BANNER STATUS VALIDASI LOKAL ATAS
         ===================================================================== */}
      <div className="rounded-xl border border-sky-200/80 bg-[#f0f8fc] px-4 py-3 text-xs text-[#0f3d56] space-y-1">
        <ShieldCheck className="w-4 h-4 text-[#008ba6]" />
        <p>
          Status mapping terminologi menunjukkan validasi lokal; belum ada klaim
          sinkronisasi SATUSEHAT.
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
            {!importProgress &&
              notice?.detail?.map((d) => <p key={d}>{d}</p>)}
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
          2. GRID UTAMA 2 KOLOM: TABEL KATALOG (KIRI) & DETAIL DIAGNOSIS (KANAN)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-4 items-start">
        {/* ===================================================================
            KOLOM KIRI: MASTER DIAGNOSIS ICD-10 2010
           =================================================================== */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          {/* Header Kartu Kiri */}
          <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
              Master Diagnosis ICD-10 2010
            </h1>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {formatNumberId(totalResults)} hasil
              </span>

              {/* Dropdown Aksi Lainnya */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsMoreActionsOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
                >
                  <MoreVertical className="w-3.5 h-3.5 text-slate-500" />
                  <span>Aksi Lainnya</span>
                </button>

                {isMoreActionsOpen && (
                  <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-30 text-xs">
                    <button
                      type="button"
                      onClick={() => handleDownloadCsv(true)}
                      className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium cursor-pointer"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400" />
                      <span>Unduh Template CSV</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadCsv(false)}
                      disabled={exporting}
                      className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      <span>{exporting ? 'Mengekspor…' : 'Ekspor Katalog CSV'}</span>
                    </button>
                    {bisaKelola && (
                      <button
                        type="button"
                        onClick={() => importFileInputRef.current?.click()}
                        disabled={!!importProgress}
                        className="w-full px-3.5 py-2 text-left hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-medium cursor-pointer disabled:opacity-50"
                      >
                        <Upload className="w-3.5 h-3.5 text-slate-400" />
                        <span>Impor Workbook CSV</span>
                      </button>
                    )}
                  </div>
                )}

                <input
                  ref={importFileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleImportCsv}
                  className="hidden"
                />
              </div>

              {/* Tombol + Tambah */}
              {bisaKelola && (
                <button
                  type="button"
                  onClick={bukaTambah}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah</span>
                </button>
              )}
            </div>
          </div>

          {/* Bar Pencarian, Filter Status/Terminologi, dan Urutkan */}
          <div className="px-5 pb-4 space-y-3 text-xs">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                maxLength={100}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Kode, Diagnosis, atau Definisi..."
                className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            {/* Filter Dropdown Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[190px_190px] gap-2.5">
              <div className="relative">
                <select
                  aria-label="Filter Status Diagnosis"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'ALL' | Icd10StatusKey);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="ALL">Semua Status</option>
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <div className="relative">
                <select
                  aria-label="Filter Terminologi ICD-10"
                  value={terminologyFilter}
                  onChange={(e) => {
                    setTerminologyFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="ICD-10-WHO">ICD-10-WHO</option>
                  <option value="ICD-10-IM">ICD-10-IM</option>
                  <option value="ALL">Semua Terminologi</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Urutkan Row */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-500 mr-1">
                Urutkan
              </span>

              <div className="relative w-44">
                <select
                  aria-label="Urutkan berdasarkan"
                  value={sortField}
                  onChange={(e) => {
                    setSortField(e.target.value as Icd10SortFieldKey);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="kode">Kode</option>
                  <option value="diagnosis">Diagnosis</option>
                  <option value="diperbarui">Diperbarui</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              <button
                type="button"
                onClick={() => {
                  setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
                  setCurrentPage(1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
              >
                {sortDirection === 'asc' ? (
                  <>
                    <ArrowUp className="w-3.5 h-3.5 text-slate-500" />
                    <span>Naik</span>
                  </>
                ) : (
                  <>
                    <ArrowDown className="w-3.5 h-3.5 text-slate-500" />
                    <span>Turun</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Tabel Master Diagnosis */}
          <div className="overflow-x-auto border-t border-slate-200/80">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="pl-5 pr-3 py-3 w-36">KODE / VERSI</th>
                  <th className="px-3 py-3">DIAGNOSIS</th>
                  <th className="px-3 py-3 w-28">STATUS</th>
                  <th className="pl-3 pr-5 py-3 w-28 text-left">AKSI</th>
                </tr>
              </thead>

              <tbody
                className={`divide-y divide-slate-200/70 text-xs transition-opacity ${
                  loading && diagnoses.length > 0 ? 'opacity-60' : ''
                }`}
              >
                {loadError ? (
                  <tr>
                    <td colSpan={4} className="py-12 px-5 text-center">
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
                ) : loading && diagnoses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-12 px-5 text-center text-slate-400"
                    >
                      <Loader2 className="w-4 h-4 animate-spin inline-block mr-2 align-[-3px]" />
                      Memuat data diagnosis…
                    </td>
                  </tr>
                ) : diagnoses.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-12 px-5 text-center text-slate-400"
                    >
                      {q || statusFilter !== 'ALL'
                        ? 'Tidak ada kode diagnosis yang sesuai filter pencarian.'
                        : 'Belum ada kode diagnosis. Impor workbook ICD-10 lewat Aksi Lainnya.'}
                    </td>
                  </tr>
                ) : (
                  diagnoses.map((item) => {
                    const isSelected = selectedDiagnosis?.id === item.id;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => setSelectedDiagnosis(item)}
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#edf7fc]'
                            : 'hover:bg-slate-50/80 bg-white'
                        }`}
                      >
                        {/* KODE / VERSI */}
                        <td className="pl-5 pr-3 py-4 align-top">
                          <p className="font-mono text-xs font-extrabold text-[#008ba6]">
                            {item.kode}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                            {item.terminologi} ·
                            <br />
                            {item.versi}
                          </p>
                        </td>

                        {/* DIAGNOSIS */}
                        <td className="px-3 py-4 align-top">
                          <p className="text-xs sm:text-[13px] font-bold text-[#0f3d56] leading-snug">
                            {item.diagnosis}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-1">
                            {item.definisi || 'Definisi belum diisi'}
                          </p>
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
                          <div className="relative inline-flex items-center gap-1.5">
                            {bisaKelola && (
                              <button
                                type="button"
                                onClick={() => bukaEdit(item)}
                                aria-label={`Edit ${item.kode}`}
                                className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() =>
                                setOpenRowMenuId((prev) =>
                                  prev === item.id ? null : item.id,
                                )
                              }
                              disabled={busyId === item.id}
                              aria-label={`Opsi lainnya untuk ${item.kode}`}
                              className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 flex items-center justify-center text-slate-600 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {busyId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <MoreVertical className="w-3.5 h-3.5" />
                              )}
                            </button>

                            {openRowMenuId === item.id && (
                              <div className="absolute right-0 top-9 w-48 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 z-30 text-xs">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedDiagnosis(item);
                                    setOpenRowMenuId(null);
                                  }}
                                  className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                                >
                                  Lihat Detail
                                </button>
                                {bisaKelola && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleLocalMapping(item)}
                                      className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                                    >
                                      {item.mappingStatus === 'belum_dipetakan'
                                        ? 'Validasi Mapping Lokal'
                                        : 'Tandai Belum Dipetakan'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleToggleStatus(item)}
                                      className="w-full px-3.5 py-2 text-left hover:bg-slate-50 text-slate-700 font-medium cursor-pointer"
                                    >
                                      {item.status === 'aktif'
                                        ? 'Nonaktifkan Kode'
                                        : 'Aktifkan Kode'}
                                    </button>
                                  </>
                                )}
                              </div>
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

          {/* Footer Pagination */}
          <div className="px-5 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex flex-wrap items-center gap-3">
              <span>
                <strong className="font-semibold text-slate-700">
                  {formatNumberId(startNumber)}–{formatNumberId(endNumber)}
                </strong>{' '}
                dari{' '}
                <strong className="font-semibold text-slate-700">
                  {formatNumberId(totalResults)}
                </strong>{' '}
                Hasil
              </span>

              <span className="text-slate-400">Katalog ICD-10 versi 2010</span>

              <div className="flex items-center gap-2">
                <label htmlFor="per-halaman-icd10">Per Halaman</label>
                <div className="relative">
                  <select
                    id="per-halaman-icd10"
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={25}>25</option>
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

              {buildPaginationPages(safePage, totalPages).map((entry, idx) =>
                entry === 'ellipsis' ? (
                  <span
                    key={`icd-ellipsis-${idx}`}
                    className="px-1 text-slate-400 select-none"
                  >
                    ...
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setCurrentPage(entry)}
                    className={`min-w-8 h-8 px-2 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                      entry === safePage
                        ? 'bg-[#e6f6f9] border-[#009bb8] text-[#008ba6]'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {entry}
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
            KOLOM KANAN: PANEL DETAIL DIAGNOSIS
           =================================================================== */}
        <aside className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 space-y-4">
          {/* Header Detail Diagnosis */}
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
              Detail Diagnosis
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              Master klinis
            </span>
          </div>

          {!selectedDiagnosis ? (
            <div className="py-14 text-center text-xs text-slate-400">
              Pilih kode diagnosis di tabel untuk melihat rinciannya.
            </div>
          ) : (
            <>
              {/* Identitas Kode, Nama Diagnosis & Badge Status */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-400">
                    {selectedDiagnosis.kode} · {selectedDiagnosis.terminologi} ·{' '}
                    {selectedDiagnosis.versi}
                  </p>
                  <h3 className="text-base font-extrabold text-[#0f3d56] mt-0.5 leading-snug">
                    {selectedDiagnosis.diagnosis}
                  </h3>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {selectedDiagnosis.status === 'aktif' ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                      Aktif
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                      Nonaktif
                    </span>
                  )}

                  {selectedDiagnosis.mappingStatus === 'belum_dipetakan' ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-700">
                      Belum dipetakan
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-sky-50 border border-sky-200/80 text-[11px] font-semibold text-[#0284c7]">
                      Tervalidasi lokal
                    </span>
                  )}
                </div>
              </div>

              {/* Metadata Sumber, Dibuat, Diperbarui */}
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 pt-1">
                <div>
                  <p className="text-xs font-bold text-slate-400">Sumber</p>
                  <p className="text-xs sm:text-[13px] text-[#0f3d56] mt-1 leading-relaxed">
                    {selectedDiagnosis.sumber || '-'}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-400">Dibuat</p>
                  <p className="text-xs sm:text-[13px] text-[#0f3d56] mt-1">
                    {formatTanggal(selectedDiagnosis.dibuatPada)}
                  </p>
                </div>

                <div className="col-span-2">
                  <p className="text-xs font-bold text-slate-400">Diperbarui</p>
                  <p className="text-xs sm:text-[13px] text-[#0f3d56] mt-1">
                    {formatTanggal(selectedDiagnosis.diperbaruiPada)}
                    {selectedDiagnosis.diperbaruiOleh &&
                      ` · ${selectedDiagnosis.diperbaruiOleh}`}
                  </p>
                </div>

                {selectedDiagnosis.mappingDivalidasiPada && (
                  <div className="col-span-2">
                    <p className="text-xs font-bold text-slate-400">
                      Validasi mapping
                    </p>
                    <p className="text-xs sm:text-[13px] text-[#0f3d56] mt-1">
                      {formatTanggal(selectedDiagnosis.mappingDivalidasiPada)}
                      {selectedDiagnosis.mappingDivalidasiOleh &&
                        ` · ${selectedDiagnosis.mappingDivalidasiOleh}`}
                    </p>
                  </div>
                )}
              </div>

              {/* Box Definisi */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5">
                <p className="text-xs font-bold text-slate-500">Definisi</p>
                <p className="text-xs sm:text-[13px] text-[#0f3d56] mt-1 leading-relaxed">
                  {selectedDiagnosis.definisi || 'Definisi belum diisi.'}
                </p>
              </div>

              {/* Box Kesiapan pemakaian di SATUSEHAT (Condition.code) */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-500">
                    Kesiapan SATUSEHAT
                  </p>
                  {selectedDiagnosis.satuSehat.status === 'siap' ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                      Siap dipakai
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-700">
                      Perlu dilengkapi
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  Coding untuk Condition.code &amp; Encounter.diagnosis
                </p>
                <dl className="font-mono text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-2 space-y-0.5 break-all">
                  <div>
                    <dt className="inline text-slate-400">system: </dt>
                    <dd className="inline">
                      {selectedDiagnosis.satuSehat.coding.system}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-slate-400">code: </dt>
                    <dd className="inline">
                      {selectedDiagnosis.satuSehat.coding.code}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline text-slate-400">display: </dt>
                    <dd className="inline">
                      {selectedDiagnosis.satuSehat.coding.display}
                    </dd>
                  </div>
                </dl>
                {selectedDiagnosis.satuSehat.kendala.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-rose-700">
                    {selectedDiagnosis.satuSehat.kendala.map((k) => (
                      <li key={k} className="flex gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                        <span>{k}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {selectedDiagnosis.satuSehat.peringatan.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-amber-700">
                    {selectedDiagnosis.satuSehat.peringatan.map((k) => (
                      <li key={k} className="flex gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                        <span>{k}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Callout Status Mapping Lokal */}
              <div className="rounded-xl border border-sky-200/80 bg-[#f0f8fc] p-3.5 text-xs text-[#0f3d56] space-y-1">
                <ShieldCheck className="w-4 h-4 text-[#008ba6]" />
                <p className="leading-relaxed">
                  Status mapping hanya menampilkan validasi lokal; bukan bukti
                  sinkronisasi SATUSEHAT.
                </p>
              </div>

              {/* Tombol Aksi Bawah */}
              {bisaKelola && (
                <div className="pt-1 flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleToggleStatus(selectedDiagnosis)}
                    disabled={busyId === selectedDiagnosis.id}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {selectedDiagnosis.status === 'aktif' ? (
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

                  <button
                    type="button"
                    onClick={() => bukaEdit(selectedDiagnosis)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit diagnosis</span>
                  </button>
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {/* =====================================================================
          3. MODAL TAMBAH DIAGNOSIS ICD-10
         ===================================================================== */}
      {isAddModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                    MASTER KLINIS · ICD-10
                  </p>
                  <h3 className="text-base font-extrabold text-[#0f3d56]">
                    Tambah Diagnosis Baru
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
                onSubmit={handleCreateDiagnosis}
                className="p-5 space-y-3.5 text-xs"
              >
                {pesanForm}

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Kode ICD-10 <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={12}
                      value={newKode}
                      onChange={(e) => setNewKode(e.target.value)}
                      placeholder="Contoh: A02.1"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase text-slate-700 focus:outline-none focus:border-[#009bb8]"
                    />
                    {fieldError('kode')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Terminologi
                    </label>
                    <select
                      value={newTerminologi}
                      onChange={(e) =>
                        setNewTerminologi(e.target.value as Icd10Terminologi)
                      }
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]"
                    >
                      <option value="ICD-10-WHO">ICD-10-WHO</option>
                      <option value="ICD-10-IM">ICD-10-IM</option>
                    </select>
                    {fieldError('terminologi')}
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Versi
                    </label>
                    <input
                      type="text"
                      maxLength={20}
                      value={newVersi}
                      onChange={(e) => setNewVersi(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-700 focus:outline-none focus:border-[#009bb8]"
                    />
                    {fieldError('versi')}
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Nama Diagnosis <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={255}
                    value={newDiagnosisName}
                    onChange={(e) => setNewDiagnosisName(e.target.value)}
                    placeholder="Contoh: Salmonella sepsis"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  />
                  <p className="mt-1 text-[11px] text-slate-400">
                    Gunakan nama resmi ICD-10 WHO (dikirim sebagai display ke
                    SATUSEHAT).
                  </p>
                  {fieldError('diagnosis')}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Status Mapping Lokal
                  </label>
                  <select
                    value={newMappingStatus}
                    onChange={(e) =>
                      setNewMappingStatus(
                        e.target.value as Icd10MappingStatusKey,
                      )
                    }
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  >
                    <option value="belum_dipetakan">Belum dipetakan</option>
                    <option value="tervalidasi_lokal">Tervalidasi lokal</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Definisi Klinis (Opsional)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={newDefinisi}
                    onChange={(e) => setNewDefinisi(e.target.value)}
                    placeholder="Isi definisi klinis atau catatan pengkodean..."
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  />
                  {fieldError('definisi')}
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
                    {saving ? 'Menyimpan…' : 'Simpan Diagnosis'}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* =====================================================================
          4. MODAL EDIT DIAGNOSIS ICD-10
         ===================================================================== */}
      {editingDiagnosis &&
        createPortal(
          <div className="fixed inset-0 z-[100] bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                    {editingDiagnosis.kode} · {editingDiagnosis.terminologi}
                  </p>
                  <h3 className="text-base font-extrabold text-[#0f3d56]">
                    Edit Diagnosis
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
                onSubmit={handleEditDiagnosis}
                className="p-5 space-y-3.5 text-xs"
              >
                {pesanForm}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Nama Diagnosis
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={255}
                    value={editingDiagnosis.diagnosis}
                    onChange={(e) =>
                      setEditingDiagnosis({
                        ...editingDiagnosis,
                        diagnosis: e.target.value,
                      })
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  />
                  {fieldError('diagnosis')}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Status Master
                    </label>
                    <select
                      value={editingDiagnosis.status}
                      onChange={(e) =>
                        setEditingDiagnosis({
                          ...editingDiagnosis,
                          status: e.target.value as Icd10StatusKey,
                        })
                      }
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]"
                    >
                      <option value="aktif">Aktif</option>
                      <option value="nonaktif">Nonaktif</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">
                      Validasi Mapping Lokal
                    </label>
                    <select
                      value={editingDiagnosis.mappingStatus}
                      onChange={(e) =>
                        setEditingDiagnosis({
                          ...editingDiagnosis,
                          mappingStatus: e.target.value as Icd10MappingStatusKey,
                        })
                      }
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]"
                    >
                      <option value="belum_dipetakan">Belum dipetakan</option>
                      <option value="tervalidasi_lokal">Tervalidasi lokal</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Definisi
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={editingDiagnosis.definisi ?? ''}
                    onChange={(e) =>
                      setEditingDiagnosis({
                        ...editingDiagnosis,
                        definisi: e.target.value || null,
                      })
                    }
                    placeholder="Definisi belum diisi."
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  />
                  {fieldError('definisi')}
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
                    {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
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
