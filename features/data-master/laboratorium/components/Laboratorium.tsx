'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Ruler,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import type {
  HasilImporLab,
  JenisHasilLab,
  LabStatusKey,
  OpsiLab,
  PemeriksaanLab,
  RentangRujukanLab,
  RingkasanLab,
  SimpanPemeriksaanLabPayload,
} from '@/types/domain/laboratorium';
import {
  MAKS_BARIS_IMPOR,
  eksporPemeriksaanLab,
  errorField,
  fetchOpsiLab,
  fetchPemeriksaanLab,
  fetchRingkasanLab,
  imporPemeriksaanLab,
  pesanError,
  simpanRujukanLab,
  tambahPemeriksaanLab,
  ubahPemeriksaanLab,
  ubahStatusPemeriksaanLab,
} from '../services/laboratoriumApi';
import { TEMPLATE_CSV_LAB, bacaCsvLab, unduhBlob } from '../services/csvLaboratorium';
import TabLoincLab from './TabLoincLab';
import TabReferensiLab from './TabReferensiLab';
import {
  ErrorField,
  ModalLab,
  NoticeBar,
  PaginasiLab,
  StatusBadge,
  TombolSimpan,
  inputClass,
  selectClass,
  theadClass,
  tombolClass,
  tombolUtamaClass,
  type Notice,
} from './tampilanLab';
import { isPengelola } from '@/types/role';

export type LabMasterTabKey = 'item' | 'paket' | 'kategori' | 'spesimen' | 'loinc';
export type { LabStatusKey, PemeriksaanLab } from '@/types/domain/laboratorium';

/** State form item (angka sebagai teks agar boleh kosong saat mengetik). */
interface FormItem {
  kode: string;
  nama: string;
  deskripsi: string;
  kategoriId: string;
  spesimenId: string;
  jenisHasil: JenisHasilLab;
  metode: string;
  waktuMenit: string;
  tampilPermintaan: boolean;
  satuan: string;
  loincCode: string;
  loincDisplay: string;
}

const FORM_KOSONG: FormItem = {
  kode: '',
  nama: '',
  deskripsi: '',
  kategoriId: '',
  spesimenId: '',
  jenisHasil: 'numerik',
  metode: 'Automated Analyzer',
  waktuMenit: '60',
  tampilPermintaan: true,
  satuan: '',
  loincCode: '',
  loincDisplay: '',
};

const RUJUKAN_KOSONG = {
  kelompok: 'Dewasa',
  nilaiNormal: '',
  batasBawah: '',
  batasAtas: '',
  satuan: '',
  nilaiKritis: '',
};

const kosong = (s: string) => s.trim() || null;

function formDari(item: PemeriksaanLab): FormItem {
  return {
    kode: item.kode,
    nama: item.nama,
    deskripsi: item.deskripsi ?? '',
    kategoriId: item.kategori ? String(item.kategori.id) : '',
    spesimenId: item.spesimen ? String(item.spesimen.id) : '',
    jenisHasil: item.jenisHasil,
    metode: item.metode ?? '',
    waktuMenit: String(item.waktuMenit),
    tampilPermintaan: item.tampilPermintaan,
    satuan: item.satuan ?? '',
    loincCode: item.loinc.code ?? '',
    loincDisplay: item.loinc.display ?? '',
  };
}

function payloadDari(f: FormItem): SimpanPemeriksaanLabPayload {
  return {
    kode: f.kode,
    nama: f.nama.trim(),
    deskripsi: kosong(f.deskripsi),
    kategoriId: Number(f.kategoriId),
    spesimenId: Number(f.spesimenId),
    jenisHasil: f.jenisHasil,
    metode: kosong(f.metode),
    waktuMenit: Math.max(0, Number(f.waktuMenit) || 0),
    tampilPermintaan: f.tampilPermintaan,
    satuan: kosong(f.satuan),
    loincCode: kosong(f.loincCode),
    loincDisplay: kosong(f.loincDisplay),
  };
}

function ringkasImpor(h: HasilImporLab): string {
  return `${h.dibuat} baru, ${h.diperbarui} diperbarui, ${h.tidakBerubah} tidak berubah, ${h.gagal.length} baris gagal`;
}

export default function MasterPemeriksaanLaboratorium() {
  // Tombol ubah hanya untuk admin; backend tetap menegakkan izin.
  const bisaKelola = useAppSelector((s) => isPengelola(s.auth.user?.roles));

  const [activeTab, setActiveTab] = useState<LabMasterTabKey>('item');
  const [ringkasan, setRingkasan] = useState<RingkasanLab | null>(null);
  const [opsi, setOpsi] = useState<OpsiLab | null>(null);
  const [notice, setNotice] = useState<Notice>(null);

  // Daftar item (server-side)
  const [items, setItems] = useState<PemeriksaanLab[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedItem, setSelectedItem] = useState<PemeriksaanLab | null>(null);
  const pilihAwal = useRef(true);

  // Filter, Pencarian & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | LabStatusKey>('ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [pageSize, setPageSize] = useState<number>(10);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modal item & rentang rujukan
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PemeriksaanLab | null>(null);
  const [form, setForm] = useState<FormItem>(FORM_KOSONG);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [busy, setBusy] = useState(false);

  const [refRangeItem, setRefRangeItem] = useState<PemeriksaanLab | null>(null);
  const [rangeForm, setRangeForm] = useState(RUJUKAN_KOSONG);
  const [rangeError, setRangeError] = useState<string | null>(null);
  const [rangeSaving, setRangeSaving] = useState(false);

  const [importProgress, setImportProgress] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const filterApi = () => ({
    q,
    status: statusFilter === 'ALL' ? ('' as const) : statusFilter,
    kategori: categoryFilter === 'ALL' ? ('' as const) : Number(categoryFilter),
    loinc: '' as const,
  });

  // KPI & opsi (kategori, spesimen, item untuk paket); dimuat ulang setelah perubahan.
  const muatRingkasan = useCallback(() => {
    fetchRingkasanLab().then(setRingkasan).catch(() => undefined);
    fetchOpsiLab().then(setOpsi).catch(() => undefined);
  }, []);

  useEffect(() => {
    const t = setTimeout(muatRingkasan, 0);
    return () => clearTimeout(t);
  }, [muatRingkasan]);

  // Kata kunci dikirim setelah pengguna berhenti mengetik.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(searchQuery.trim());
      setCurrentPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [searchQuery]);

  // Muat daftar item dari server.
  useEffect(() => {
    if (activeTab !== 'item') return;
    let batal = false;
    const t = setTimeout(() => {
      setLoading(true);
      fetchPemeriksaanLab({
        q,
        status: statusFilter === 'ALL' ? '' : statusFilter,
        kategori: categoryFilter === 'ALL' ? '' : Number(categoryFilter),
        loinc: '',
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
            prev ? (res.data.find((d) => d.id === prev.id) ?? prev) : awal ? (res.data[0] ?? null) : null,
          );
          if (currentPage > res.meta.lastPage && res.meta.lastPage >= 1) {
            setCurrentPage(res.meta.lastPage);
          }
        })
        .catch((e) => !batal && setLoadError(pesanError(e, 'Gagal memuat item pemeriksaan.')))
        .finally(() => !batal && setLoading(false));
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [activeTab, q, statusFilter, categoryFilter, currentPage, pageSize, reloadKey]);

  const muatUlang = () => setReloadKey((k) => k + 1);
  const safePage = Math.min(currentPage, totalPages);

  const terapkan = (item: PemeriksaanLab) => {
    setItems((prev) => prev.map((d) => (d.id === item.id ? item : d)));
    setSelectedItem((prev) => (prev?.id === item.id ? item : prev));
    setRefRangeItem((prev) => (prev?.id === item.id ? item : prev));
  };

  const handleToggleItemStatus = async (target: PemeriksaanLab) => {
    if (busy) return;
    setBusy(true);
    try {
      const res = await ubahStatusPemeriksaanLab(target.id, target.status !== 'aktif');
      terapkan(res.data);
      setNotice({ type: 'success', text: res.message });
      muatRingkasan();
      if (statusFilter !== 'ALL') muatUlang();
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e) });
    } finally {
      setBusy(false);
    }
  };

  const handleOpenAddModal = () => {
    const kat = opsi?.kategori.find((k) => k.aktif);
    const spc = opsi?.spesimen.find((s) => s.aktif);
    setForm({
      ...FORM_KOSONG,
      kategoriId: kat ? String(kat.id) : '',
      spesimenId: spc ? String(spc.id) : '',
    });
    setFormErrors({});
    setFormMessage(null);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (item: PemeriksaanLab) => {
    setForm(formDari(item));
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
    if (saving) return;
    setSaving(true);
    setFormErrors({});
    setFormMessage(null);
    try {
      const payload = payloadDari(form);
      if (editingItem) {
        const { kode: _kode, ...ubah } = payload;
        void _kode;
        const res = await ubahPemeriksaanLab(editingItem.id, ubah);
        terapkan(res.data);
        setEditingItem(null);
        setNotice({ type: 'success', text: res.message });
      } else {
        const res = await tambahPemeriksaanLab(payload);
        setSelectedItem(res.data);
        setIsAddModalOpen(false);
        setNotice({ type: 'success', text: res.message });
        setCurrentPage(1);
        muatUlang();
      }
      muatRingkasan();
    } catch (err) {
      setFormErrors(errorField(err));
      setFormMessage(pesanError(err, 'Gagal menyimpan item pemeriksaan.'));
    } finally {
      setSaving(false);
    }
  };

  // Rentang rujukan disimpan utuh (daftar diganti) setiap kali baris ditambah/dihapus.
  const simpanRujukan = async (item: PemeriksaanLab, rujukan: RentangRujukanLab[]) => {
    setRangeSaving(true);
    setRangeError(null);
    try {
      const res = await simpanRujukanLab(item.id, rujukan);
      terapkan(res.data);
      return true;
    } catch (err) {
      const f = errorField(err);
      setRangeError(f.rujukan ?? pesanError(err, 'Gagal menyimpan rentang rujukan.'));
      return false;
    } finally {
      setRangeSaving(false);
    }
  };

  const tambahRujukan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refRangeItem || rangeSaving || !rangeForm.nilaiNormal.trim()) return;
    const angka = (v: string) => (v.trim() === '' ? null : Number(v));
    const ok = await simpanRujukan(refRangeItem, [
      ...refRangeItem.rujukan,
      {
        kelompok: rangeForm.kelompok.trim() || 'Dewasa',
        nilaiNormal: rangeForm.nilaiNormal.trim(),
        batasBawah: angka(rangeForm.batasBawah),
        batasAtas: angka(rangeForm.batasAtas),
        satuan: kosong(rangeForm.satuan),
        nilaiKritis: kosong(rangeForm.nilaiKritis),
      },
    ]);
    if (ok) setRangeForm({ ...RUJUKAN_KOSONG, kelompok: rangeForm.kelompok });
  };

  const hapusRujukan = (idx: number) => {
    if (!refRangeItem || rangeSaving) return;
    void simpanRujukan(
      refRangeItem,
      refRangeItem.rujukan.filter((_, i) => i !== idx),
    );
  };

  // CSV Template & Ekspor Item (ekspor dibuat server, mengikuti filter aktif)
  const handleDownloadCsv = async (onlyTemplate: boolean) => {
    if (onlyTemplate) {
      unduhBlob(
        'template-item-laboratorium.csv',
        new Blob(['﻿' + TEMPLATE_CSV_LAB], { type: 'text/csv;charset=utf-8;' }),
      );
      return;
    }
    if (exporting) return;
    setExporting(true);
    try {
      unduhBlob('katalog-pemeriksaan-laboratorium.csv', await eksporPemeriksaanLab(filterApi()));
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e, 'Gagal mengekspor data.') });
    } finally {
      setExporting(false);
    }
  };

  // CSV Impor Item: upsert per kode, dikirim bertahap (maks. 500 baris per permintaan).
  const handleImportCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || importProgress) return;

    const { rows, headerValid } = bacaCsvLab(await file.text());
    if (!headerValid || rows.length === 0) {
      setNotice({
        type: 'error',
        text: 'File tidak dapat dibaca. Gunakan header sesuai template (kode_internal, nama_pemeriksaan, kategori, spesimen, ...).',
      });
      return;
    }

    const total: HasilImporLab = { dibuat: 0, diperbarui: 0, tidakBerubah: 0, gagal: [] };
    let terkirim = 0;
    try {
      for (let i = 0; i < rows.length; i += MAKS_BARIS_IMPOR) {
        setImportProgress(`Mengimpor ${terkirim} / ${rows.length} baris…`);
        const batch = rows.slice(i, i + MAKS_BARIS_IMPOR);
        const h = await imporPemeriksaanLab(batch);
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
      muatRingkasan();
    }
  };

  const setField = <K extends keyof FormItem>(key: K, value: FormItem[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  // Opsi select: yang aktif + yang sedang terpasang (meski nonaktif).
  const opsiRef = (daftar: OpsiLab['kategori'] | undefined, terpasang: string) =>
    (daftar ?? []).filter((r) => r.aktif || String(r.id) === terpasang);

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      <NoticeBar notice={notice} progress={importProgress} onClose={() => setNotice(null)} />

      {/* =====================================================================
          KARTU UTAMA MASTER PEMERIKSAAN LABORATORIUM
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* 1. HEADER, 3 KARTU KPI RINGKAS & 5 TAB NAVIGASI */}
        <div className="px-6 pt-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                MASTER DATA LABORATORIUM
              </p>
              <h1 className="text-lg sm:text-xl font-extrabold text-[#0f3d56] mt-0.5">
                Master Pemeriksaan Laboratorium
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Kelola katalog unit, paket, kategori, spesimen, dan pemetaan lokal secara terlacak.
              </p>
            </div>

            <span className="inline-flex items-center px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
              Laboratorium
            </span>
          </div>

          {/* 3 Kartu KPI Horizontal */}
          <div className="flex flex-wrap items-center gap-3">
            {(
              [
                ['Pemeriksaan aktif', ringkasan?.pemeriksaanAktif, 'min-w-[175px]'],
                ['Paket pemeriksaan', ringkasan?.paketPemeriksaan, 'min-w-[175px]'],
                ['Pemetaan perlu ditinjau', ringkasan?.pemetaanPerluDitinjau, 'min-w-[205px]'],
              ] as const
            ).map(([label, nilai, lebar]) => (
              <div
                key={label}
                className={`${lebar} rounded-lg border border-slate-200/90 bg-slate-50/40 px-4 py-2.5 flex items-center justify-between gap-4`}
              >
                <span className="text-xs text-slate-500">{label}</span>
                <span className="text-base font-extrabold text-[#0f3d56] tabular-nums">
                  {nilai ?? '–'}
                </span>
              </div>
            ))}
          </div>

          {/* 5 Tab Navigasi */}
          <nav
            aria-label="Submenu Master Laboratorium"
            className="flex items-center gap-6 overflow-x-auto border-b border-slate-200/80 pt-1"
          >
            {(
              [
                { key: 'item', label: 'Item pemeriksaan' },
                { key: 'paket', label: 'Paket pemeriksaan' },
                { key: 'kategori', label: 'Kategori' },
                { key: 'spesimen', label: 'Spesimen' },
                { key: 'loinc', label: 'Pemetaan LOINC' },
              ] as const
            ).map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    if (tab.key === activeTab) return;
                    setActiveTab(tab.key);
                    if (tab.key === 'item') muatUlang();
                  }}
                  className={`pb-3 text-xs sm:text-[13px] whitespace-nowrap border-b-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'border-[#008ba6] text-[#008ba6] font-bold'
                      : 'border-transparent text-slate-500 font-semibold hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        {/* 2. KONTEN TAB AKTIF */}
        {activeTab === 'item' && (
          <>
            {/* Toolbar Aksi & Bar Pencarian / Filter */}
            <div className="px-6 py-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-end gap-2 text-xs">
                <button type="button" onClick={() => handleDownloadCsv(true)} className={`${tombolClass} px-3.5`}>
                  <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                  <span>Template</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadCsv(false)}
                  disabled={exporting}
                  className={`${tombolClass} px-3.5`}
                >
                  {exporting ? (
                    <Loader2 className="w-3.5 h-3.5 text-slate-500 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-slate-500" />
                  )}
                  <span>Ekspor Item</span>
                </button>

                {bisaKelola && (
                  <>
                    <input
                      ref={importInputRef}
                      type="file"
                      accept=".csv,text/csv"
                      onChange={handleImportCsv}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => importInputRef.current?.click()}
                      disabled={!!importProgress}
                      className={`${tombolClass} px-3.5`}
                    >
                      <Upload className="w-3.5 h-3.5 text-slate-500" />
                      <span>Impor Item</span>
                    </button>

                    <button type="button" onClick={handleOpenAddModal} className={tombolUtamaClass}>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah item</span>
                    </button>
                  </>
                )}
              </div>

              {/* Baris Search + Filter Status + Filter Kategori */}
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <div className="relative flex-1 min-w-[260px]">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    maxLength={100}
                    placeholder="Cari nama atau kode pemeriksaan"
                    className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="filter-lab-status" className="text-xs font-semibold text-slate-500">
                    Status
                  </label>
                  <div className="relative">
                    <select
                      id="filter-lab-status"
                      value={statusFilter}
                      onChange={(e) => {
                        setStatusFilter(e.target.value as 'ALL' | LabStatusKey);
                        setCurrentPage(1);
                      }}
                      className="appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                    >
                      <option value="ALL">Semua status</option>
                      <option value="aktif">Aktif</option>
                      <option value="nonaktif">Nonaktif</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <label htmlFor="filter-lab-kategori" className="text-xs font-semibold text-slate-500">
                    Kategori
                  </label>
                  <div className="relative">
                    <select
                      id="filter-lab-kategori"
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value);
                        setCurrentPage(1);
                      }}
                      className="appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                    >
                      <option value="ALL">Semua kategori</option>
                      {(opsi?.kategori ?? []).map((cat) => (
                        <option key={cat.id} value={String(cat.id)}>
                          {cat.nama}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {(searchQuery || statusFilter !== 'ALL' || categoryFilter !== 'ALL') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setQ('');
                      setStatusFilter('ALL');
                      setCategoryFilter('ALL');
                      setCurrentPage(1);
                    }}
                    className={tombolClass}
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>

            {/* Split Grid: Tabel Item (Kiri) + Detail Item (Kanan) */}
            <div className="border-t border-slate-200/80 grid grid-cols-1 xl:grid-cols-[1fr_365px]">
              {/* KOLOM KIRI: TABEL ITEM PEMERIKSAAN */}
              <div className="flex flex-col justify-between min-w-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[740px]">
                    <thead className={theadClass}>
                      <tr>
                        <th className="pl-6 pr-3 py-3.5">Kode internal</th>
                        <th className="px-3 py-3.5">Nama pemeriksaan</th>
                        <th className="px-3 py-3.5">Kategori</th>
                        <th className="px-3 py-3.5">Spesimen</th>
                        <th className="px-3 py-3.5">Permintaan Dokter</th>
                        <th className="pl-3 pr-5 py-3.5">Status</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-200/70 text-xs">
                      {loadError ? (
                        <tr>
                          <td colSpan={6} className="py-12 px-6 text-center">
                            <p className="text-rose-600 font-semibold">{loadError}</p>
                            <button type="button" onClick={muatUlang} className={`${tombolClass} mt-2`}>
                              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                              <span>Coba lagi</span>
                            </button>
                          </td>
                        </tr>
                      ) : items.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-12 px-6 text-center text-slate-400">
                            {loading
                              ? 'Memuat item pemeriksaan…'
                              : 'Tidak ada item pemeriksaan laboratorium yang sesuai filter.'}
                          </td>
                        </tr>
                      ) : (
                        items.map((item) => {
                          const isSelected = selectedItem?.id === item.id;
                          return (
                            <tr
                              key={item.id}
                              onClick={() => setSelectedItem(item)}
                              className={`transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#edf7fc] border-l-[3px] border-l-[#008ba6]'
                                  : 'hover:bg-slate-50/80 bg-white'
                              }`}
                            >
                              <td className="pl-6 pr-3 py-4 align-middle font-mono text-xs font-extrabold text-[#008ba6] whitespace-nowrap">
                                {item.kode}
                              </td>
                              <td className="px-3 py-4 align-middle font-bold text-[#0f3d56]">{item.nama}</td>
                              <td className="px-3 py-4 align-middle text-slate-600 whitespace-nowrap">
                                {item.kategori?.nama ?? '-'}
                              </td>
                              <td className="px-3 py-4 align-middle text-slate-600 whitespace-nowrap">
                                {item.spesimen?.nama ?? '-'}
                              </td>
                              <td className="px-3 py-4 align-middle whitespace-nowrap">
                                {item.tampilPermintaan ? (
                                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/70 text-[11px] font-semibold text-emerald-700">
                                    Tampil
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                                    Sembunyi
                                  </span>
                                )}
                              </td>
                              <td className="pl-3 pr-5 py-4 align-middle whitespace-nowrap">
                                <StatusBadge status={item.status} />
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>

                <PaginasiLab
                  id="per-halaman-lab"
                  page={safePage}
                  totalPages={totalPages}
                  pageSize={pageSize}
                  total={totalItems}
                  onPage={setCurrentPage}
                  onPageSize={(n) => {
                    setPageSize(n);
                    setCurrentPage(1);
                  }}
                />
              </div>

              {/* KOLOM KANAN: PANEL DETAIL ITEM */}
              <aside className="border-t xl:border-t-0 xl:border-l border-slate-200/80 p-5 flex flex-col justify-between bg-white">
                {!selectedItem ? (
                  <div className="py-16 text-center text-xs text-slate-400">
                    Pilih item pemeriksaan pada tabel untuk melihat detail.
                  </div>
                ) : (
                  <>
                    <div>
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        DETAIL ITEM
                      </p>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56] mt-1.5 leading-snug">
                        {selectedItem.nama}
                      </h2>
                      <p className="font-mono text-xs font-extrabold text-[#008ba6] mt-1">
                        {selectedItem.kode}
                      </p>
                      <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                        {selectedItem.deskripsi || 'Belum ada deskripsi.'}
                      </p>

                      {/* Daftar Atribut Key-Value Terpisah Garis Tipis */}
                      <dl className="mt-4 divide-y divide-slate-200/70 border-t border-b border-slate-200/70 text-xs">
                        {(
                          [
                            ['Kategori', selectedItem.kategori?.nama ?? '-'],
                            ['Spesimen', selectedItem.spesimen?.nama ?? '-'],
                            ['Jenis hasil', selectedItem.jenisHasilLabel],
                            ['Satuan (UCUM)', selectedItem.satuan || '-'],
                            ['Metode', selectedItem.metode || '-'],
                            ['Waktu penyelesaian', `${selectedItem.waktuMenit} menit`],
                            [
                              'Kode LOINC',
                              selectedItem.loinc.code
                                ? `${selectedItem.loinc.code} · ${selectedItem.loinc.display ?? ''}`
                                : 'Belum diisi',
                            ],
                            ['Permintaan Dokter', selectedItem.tampilPermintaan ? 'Ditampilkan' : 'Disembunyikan'],
                          ] as const
                        ).map(([label, nilai]) => (
                          <div key={label} className="py-3">
                            <dt className="text-[11px] text-slate-400">{label}</dt>
                            <dd className="font-bold text-[#0f3d56] mt-0.5 break-words">{nilai}</dd>
                          </div>
                        ))}
                      </dl>

                      {/* Kesiapan SATUSEHAT (ServiceRequest/Specimen/Observation) */}
                      <div className="mt-4 rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2 text-xs">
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

                    {/* Tombol Aksi Bawah: Rentang rujukan, Ubah item, Nonaktifkan */}
                    <div className="pt-5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRangeForm({ ...RUJUKAN_KOSONG, satuan: selectedItem.satuan ?? '' });
                          setRangeError(null);
                          setRefRangeItem(selectedItem);
                        }}
                        className={tombolClass}
                      >
                        <span>Rentang rujukan ({selectedItem.rujukan.length})</span>
                      </button>

                      {bisaKelola && (
                        <>
                          <button type="button" onClick={() => handleOpenEdit(selectedItem)} className={tombolClass}>
                            <Pencil className="w-3.5 h-3.5 text-slate-500" />
                            <span>Ubah item</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleToggleItemStatus(selectedItem)}
                            disabled={busy}
                            className={tombolClass}
                          >
                            {busy ? (
                              <Loader2 className="w-3.5 h-3.5 text-slate-500 animate-spin" />
                            ) : selectedItem.status === 'aktif' ? (
                              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                            ) : (
                              <Eye className="w-3.5 h-3.5 text-[#008ba6]" />
                            )}
                            <span>{selectedItem.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}</span>
                          </button>
                        </>
                      )}
                    </div>
                  </>
                )}
              </aside>
            </div>
          </>
        )}

        {(activeTab === 'paket' || activeTab === 'kategori' || activeTab === 'spesimen') && (
          <TabReferensiLab
            key={activeTab}
            jenis={activeTab}
            bisaKelola={bisaKelola}
            opsi={opsi}
            onNotice={setNotice}
            onBerubah={muatRingkasan}
          />
        )}

        {activeTab === 'loinc' && (
          <TabLoincLab bisaKelola={bisaKelola} onNotice={setNotice} onBerubah={muatRingkasan} />
        )}
      </section>

      {/* =====================================================================
          3. MODAL RENTANG RUJUKAN PEMERIKSAAN
         ===================================================================== */}
      {refRangeItem && (
        <ModalLab
          label={refRangeItem.kode}
          judul={`Rentang Rujukan · ${refRangeItem.nama}`}
          lebar="max-w-2xl"
          ikon={
            <div className="w-9 h-9 rounded-xl bg-[#e6f6f9] text-[#008ba6] flex items-center justify-center">
              <Ruler className="w-4 h-4" />
            </div>
          }
          onClose={() => !rangeSaving && setRefRangeItem(null)}
        >
          <div className="p-5 space-y-4 text-xs">
            {refRangeItem.rujukan.length === 0 ? (
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 text-center text-slate-400">
                Belum ada nilai rentang rujukan yang dikonfigurasi.
              </div>
            ) : (
              <div className="border border-slate-200/80 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-bold text-slate-500">
                    <tr>
                      <th className="px-3.5 py-2.5">Kelompok</th>
                      <th className="px-3.5 py-2.5">Nilai Rujukan</th>
                      <th className="px-3.5 py-2.5">Satuan</th>
                      <th className="px-3.5 py-2.5">Nilai Kritis</th>
                      {bisaKelola && <th className="px-3.5 py-2.5" aria-label="Aksi" />}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70">
                    {refRangeItem.rujukan.map((rr, idx) => (
                      <tr key={rr.id ?? idx}>
                        <td className="px-3.5 py-2.5 font-bold text-[#0f3d56]">{rr.kelompok}</td>
                        <td className="px-3.5 py-2.5 text-slate-700">
                          {rr.nilaiNormal}
                          {(rr.batasBawah !== null || rr.batasAtas !== null) && (
                            <span className="block text-[11px] text-slate-400 tabular-nums">
                              batas: {rr.batasBawah ?? '–'} s.d. {rr.batasAtas ?? '–'}
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-2.5 text-slate-500">{rr.satuan || refRangeItem.satuan || '-'}</td>
                        <td className="px-3.5 py-2.5 text-rose-600 font-medium">{rr.nilaiKritis || '-'}</td>
                        {bisaKelola && (
                          <td className="px-3.5 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => hapusRujukan(idx)}
                              disabled={rangeSaving}
                              aria-label={`Hapus rujukan ${rr.kelompok}`}
                              className="w-7 h-7 rounded-lg hover:bg-rose-50 disabled:opacity-50 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {rangeError && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {rangeError}
              </div>
            )}

            {/* Form Tambah Baris Rentang Rujukan */}
            {bisaKelola ? (
              <form onSubmit={tambahRujukan} className="pt-3 border-t border-slate-100 space-y-3">
                <p className="font-bold text-[#0f3d56]">Tambah Baris Rentang Rujukan</p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    maxLength={100}
                    value={rangeForm.kelompok}
                    onChange={(e) => setRangeForm({ ...rangeForm, kelompok: e.target.value })}
                    placeholder="Kelompok (Dewasa)"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    required
                    maxLength={255}
                    value={rangeForm.nilaiNormal}
                    onChange={(e) => setRangeForm({ ...rangeForm, nilaiNormal: e.target.value })}
                    placeholder="Nilai normal"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    maxLength={30}
                    value={rangeForm.satuan}
                    onChange={(e) => setRangeForm({ ...rangeForm, satuan: e.target.value })}
                    placeholder="Satuan (g/dL)"
                    className={inputClass}
                  />
                  <input
                    type="text"
                    maxLength={100}
                    value={rangeForm.nilaiKritis}
                    onChange={(e) => setRangeForm({ ...rangeForm, nilaiKritis: e.target.value })}
                    placeholder="Kritis (opsional)"
                    className={inputClass}
                  />
                </div>
                {refRangeItem.jenisHasil === 'numerik' && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-center">
                    <input
                      type="number"
                      step="any"
                      value={rangeForm.batasBawah}
                      onChange={(e) => setRangeForm({ ...rangeForm, batasBawah: e.target.value })}
                      placeholder="Batas bawah (angka)"
                      className={`${inputClass} tabular-nums`}
                    />
                    <input
                      type="number"
                      step="any"
                      value={rangeForm.batasAtas}
                      onChange={(e) => setRangeForm({ ...rangeForm, batasAtas: e.target.value })}
                      placeholder="Batas atas (angka)"
                      className={`${inputClass} tabular-nums`}
                    />
                    <p className="col-span-2 text-[11px] text-slate-400">
                      Batas angka dipakai untuk interpretasi H/L dan referenceRange SATUSEHAT.
                    </p>
                  </div>
                )}

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setRefRangeItem(null)}
                    disabled={rangeSaving}
                    className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 font-semibold text-slate-600 cursor-pointer"
                  >
                    Tutup
                  </button>
                  <TombolSimpan saving={rangeSaving}>Tambah Rujukan</TombolSimpan>
                </div>
              </form>
            ) : (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setRefRangeItem(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            )}
          </div>
        </ModalLab>
      )}

      {/* =====================================================================
          4/5. MODAL TAMBAH / UBAH ITEM PEMERIKSAAN
         ===================================================================== */}
      {(isAddModalOpen || editingItem) && (
        <ModalLab
          label={editingItem ? editingItem.kode : 'MASTER DATA LABORATORIUM'}
          judul={editingItem ? 'Ubah Item Pemeriksaan' : 'Tambah Item Pemeriksaan'}
          lebar="max-w-xl"
          onClose={tutupModal}
        >
          <form onSubmit={handleSubmit} className="p-5 space-y-3.5 text-xs">
            {formMessage && Object.keys(formErrors).length === 0 && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {formMessage}
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              {!editingItem && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Kode Internal <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={form.kode}
                    onChange={(e) => setField('kode', e.target.value)}
                    placeholder="KIM-CRP"
                    className={`${inputClass} font-mono uppercase`}
                  />
                  <ErrorField pesan={formErrors.kode} />
                </div>
              )}
              <div className={editingItem ? 'col-span-3' : 'col-span-2'}>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama Pemeriksaan <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  value={form.nama}
                  onChange={(e) => setField('nama', e.target.value)}
                  placeholder="Contoh: C-Reactive Protein (CRP) Kuantitatif"
                  className={inputClass}
                />
                <ErrorField pesan={formErrors.nama} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Kategori <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={form.kategoriId}
                  onChange={(e) => setField('kategoriId', e.target.value)}
                  className={selectClass}
                >
                  <option value="" disabled>
                    Pilih kategori
                  </option>
                  {opsiRef(opsi?.kategori, editingItem?.kategori ? String(editingItem.kategori.id) : '').map((k) => (
                    <option key={k.id} value={String(k.id)}>
                      {k.nama}
                      {k.aktif ? '' : ' (nonaktif)'}
                    </option>
                  ))}
                </select>
                <ErrorField pesan={formErrors.kategoriId} />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Spesimen <span className="text-rose-500">*</span>
                </label>
                <select
                  required
                  value={form.spesimenId}
                  onChange={(e) => setField('spesimenId', e.target.value)}
                  className={selectClass}
                >
                  <option value="" disabled>
                    Pilih spesimen
                  </option>
                  {opsiRef(opsi?.spesimen, editingItem?.spesimen ? String(editingItem.spesimen.id) : '').map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.nama}
                      {s.aktif ? '' : ' (nonaktif)'}
                    </option>
                  ))}
                </select>
                <ErrorField pesan={formErrors.spesimenId} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Jenis Hasil</label>
                <select
                  value={form.jenisHasil}
                  onChange={(e) => setField('jenisHasil', e.target.value as JenisHasilLab)}
                  className={selectClass}
                >
                  {(opsi?.jenisHasil ?? [
                    { value: 'numerik', label: 'Numerik · Kuantitatif' },
                    { value: 'teks', label: 'Teks · Deskriptif' },
                    { value: 'kualitatif', label: 'Kualitatif · Reaktif/Non-reaktif' },
                  ]).map((j) => (
                    <option key={j.value} value={j.value}>
                      {j.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Metode</label>
                <input
                  type="text"
                  maxLength={150}
                  value={form.metode}
                  onChange={(e) => setField('metode', e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Waktu (Menit)</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={10080}
                  value={form.waktuMenit}
                  onChange={(e) => setField('waktuMenit', e.target.value)}
                  className={`${inputClass} font-semibold tabular-nums`}
                />
                <ErrorField pesan={formErrors.waktuMenit} />
              </div>
            </div>

            {/* Pemetaan SATUSEHAT */}
            <div className="grid grid-cols-4 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Kode LOINC</label>
                <input
                  type="text"
                  maxLength={10}
                  value={form.loincCode}
                  onChange={(e) => setField('loincCode', e.target.value)}
                  placeholder="718-7"
                  className={`${inputClass} font-mono`}
                />
                <ErrorField pesan={formErrors.loincCode} />
              </div>
              <div className="col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Terminologi LOINC</label>
                <input
                  type="text"
                  maxLength={255}
                  value={form.loincDisplay}
                  onChange={(e) => setField('loincDisplay', e.target.value)}
                  placeholder="Hemoglobin [Mass/volume] in Blood"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Satuan (UCUM){form.jenisHasil === 'numerik' && <span className="text-rose-500"> *</span>}
                </label>
                <input
                  type="text"
                  maxLength={30}
                  value={form.satuan}
                  onChange={(e) => setField('satuan', e.target.value)}
                  placeholder="g/dL"
                  className={`${inputClass} font-mono`}
                />
                <ErrorField pesan={formErrors.satuan} />
              </div>
            </div>
            {editingItem && editingItem.loinc.status === 'terpetakan_lokal' && (
              <p className="text-[11px] text-amber-700">
                Mengubah kode atau terminologi LOINC akan mengembalikan status pemetaan ke &quot;Perlu ditinjau&quot;.
              </p>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">Deskripsi Pemeriksaan</label>
              <textarea
                rows={2}
                maxLength={2000}
                value={form.deskripsi}
                onChange={(e) => setField('deskripsi', e.target.value)}
                placeholder="Deskripsi singkat parameter pemeriksaan..."
                className={inputClass}
              />
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#0f3d56] cursor-pointer">
              <input
                type="checkbox"
                checked={form.tampilPermintaan}
                onChange={(e) => setField('tampilPermintaan', e.target.checked)}
                className="rounded border-slate-300 text-[#009bb8] focus:ring-[#009bb8]"
              />
              <span>Tampilkan pada formulir Permintaan Dokter</span>
            </label>

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={tutupModal}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 font-semibold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <TombolSimpan saving={saving}>{editingItem ? 'Simpan Perubahan' : 'Simpan Item'}</TombolSimpan>
            </div>
          </form>
        </ModalLab>
      )}
    </div>
  );
}
