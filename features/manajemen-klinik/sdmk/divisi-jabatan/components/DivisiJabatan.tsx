'use client';

// Manajemen Klinik > SDMK > Divisi & Jabatan. Desain mockup dipertahankan (salinan di
// ../_backup/divisi-jabatan-mockup-2026-12-13/); data dari /api/divisi-jabatan/{divisi|jabatan}.
// Jabatan aktif menjadi pilihan "Jabatan" pada Penempatan di formulir SDMK.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Briefcase,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Info,
  Pencil,
  Save,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useDebouncedValue, useServerList } from '@/features/data-master/farmasi/components/useServerList';
import type {
  JenisMasterOrg,
  MasterDivisiItem,
  MasterJabatanItem,
  RingkasanMasterOrg,
  StatusMasterOrg,
} from '@/types/domain/divisiJabatan';
import {
  KOLOM_IMPOR,
  bacaCsv,
  errorField,
  eksporMasterOrg,
  fetchDivisi,
  fetchJabatan,
  imporBertahap,
  imporMasterOrg,
  pesanError,
  simpanMasterOrg,
  ubahStatusMasterOrg,
  unduhBlob,
} from '../services/divisiJabatanApi';

export type { MasterDivisiItem, MasterJabatanItem };
export type MasterOrgTabKey = JenisMasterOrg;
export type OrgRecordStatusKey = StatusMasterOrg;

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

function GalatIsian({ pesan }: { pesan?: string }) {
  return pesan ? <p className="text-[11px] text-rose-600 mt-1">{pesan}</p> : null;
}

const csvSel = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

const TEMPLATE: Record<JenisMasterOrg, string[]> = {
  divisi: ['TI', 'Teknologi Informasi', 'Pengelolaan sistem informasi klinik', 'aktif'],
  jabatan: ['STAF-IT', 'TI', 'Teknologi Informasi', 'Staf IT', 'Dukungan teknis perangkat klinik', 'aktif'],
};

const RINGKASAN_KOSONG: RingkasanMasterOrg = { divisi: { aktif: 0, total: 0 }, jabatan: { aktif: 0, total: 0 } };

export default function MasterDivisiDanJabatan() {
  const [activeTab, setActiveTab] = useState<MasterOrgTabKey>('divisi');
  const [ringkasan, setRingkasan] = useState<RingkasanMasterOrg>(RINGKASAN_KOSONG);
  const [bisaKelola, setBisaKelola] = useState(false);
  const [umpanBalik, setUmpanBalik] = useState<{ pesan: string; galat: boolean } | null>(null);
  const [proses, setProses] = useState(false);
  const beriTahu = useCallback((pesan: string, galat = false) => setUmpanBalik({ pesan, galat }), []);

  // State Form Tambah Divisi
  const [newDivisiNama, setNewDivisiNama] = useState('');
  const [newDivisiKeterangan, setNewDivisiKeterangan] = useState('');
  const [galatDivisi, setGalatDivisi] = useState<Record<string, string>>({});

  // State Form Tambah Jabatan
  const [newJabatanDivisiId, setNewJabatanDivisiId] = useState('');
  const [newJabatanNama, setNewJabatanNama] = useState('');
  const [newJabatanKeterangan, setNewJabatanKeterangan] = useState('');
  const [galatJabatan, setGalatJabatan] = useState<Record<string, string>>({});

  // State Filter & Pagination Divisi
  const [divisiSearch, setDivisiSearch] = useState('');
  const cariDivisi = useDebouncedValue(divisiSearch.trim(), 350);
  const [divisiStatusFilter, setDivisiStatusFilter] = useState<
    'ALL' | OrgRecordStatusKey
  >('ALL');
  const [divisiPageSize, setDivisiPageSize] = useState<number>(5);
  const [divisiCurrentPage, setDivisiCurrentPage] = useState<number>(1);

  // State Filter & Pagination Jabatan
  const [jabatanSearch, setJabatanSearch] = useState('');
  const cariJabatan = useDebouncedValue(jabatanSearch.trim(), 350);
  const [jabatanStatusFilter, setJabatanStatusFilter] = useState<
    'ALL' | OrgRecordStatusKey
  >('ALL');
  const [jabatanPageSize, setJabatanPageSize] = useState<number>(5);
  const [jabatanCurrentPage, setJabatanCurrentPage] = useState<number>(1);

  // Modal Edit
  const [editingDivisi, setEditingDivisi] = useState<MasterDivisiItem | null>(
    null,
  );
  const [editingJabatan, setEditingJabatan] =
    useState<MasterJabatanItem | null>(null);
  const [galatEdit, setGalatEdit] = useState<Record<string, string>>({});

  const importFileInputRef = useRef<HTMLInputElement | null>(null);

  // ── Data dari server ──
  const filterDivisi = {
    search: cariDivisi,
    status: divisiStatusFilter === 'ALL' ? '' : divisiStatusFilter,
    page: divisiCurrentPage,
    perPage: divisiPageSize,
  } as const;
  const daftarDivisi = useServerList<MasterDivisiItem>(
    () =>
      fetchDivisi(filterDivisi).then((r) => {
        setRingkasan(r.ringkasan);
        setBisaKelola(r.bisaKelola);
        return r;
      }),
    JSON.stringify(filterDivisi),
    (p) => beriTahu(p, true),
  );

  const filterJabatan = {
    search: cariJabatan,
    status: jabatanStatusFilter === 'ALL' ? '' : jabatanStatusFilter,
    page: jabatanCurrentPage,
    perPage: jabatanPageSize,
  } as const;
  const daftarJabatan = useServerList<MasterJabatanItem>(
    () =>
      fetchJabatan(filterJabatan).then((r) => {
        setRingkasan(r.ringkasan);
        setBisaKelola(r.bisaKelola);
        return r;
      }),
    JSON.stringify(filterJabatan),
    (p) => beriTahu(p, true),
  );

  // Divisi aktif untuk dropdown jabatan (dimuat ulang setiap daftar divisi berubah).
  const [activeDivisiOptions, setActiveDivisiOptions] = useState<MasterDivisiItem[]>([]);
  useEffect(() => {
    let batal = false;
    fetchDivisi({ status: 'aktif', perPage: 100 })
      .then((r) => !batal && setActiveDivisiOptions(r.data))
      .catch(() => undefined); // daftar utama sudah menampilkan galat
    return () => {
      batal = true;
    };
  }, [daftarDivisi.version]);

  const muatUlang = () => {
    daftarDivisi.reload();
    daftarJabatan.reload();
  };

  // Hitungan statistik header
  const activeDivisiCount = ringkasan.divisi.aktif;
  const activeJabatanCount = ringkasan.jabatan.aktif;

  // Pagination (diproses server)
  const paginatedDivisi = daftarDivisi.items;
  const divisiTotal = daftarDivisi.meta.totalData;
  const safeDivisiPage = daftarDivisi.meta.currentPage;
  const divisiTotalPages = Math.max(1, daftarDivisi.meta.lastPage);
  const divisiStartNum = divisiTotal === 0 ? 0 : (safeDivisiPage - 1) * daftarDivisi.meta.perPage + 1;
  const divisiEndNum = Math.min(safeDivisiPage * daftarDivisi.meta.perPage, divisiTotal);

  const paginatedJabatan = daftarJabatan.items;
  const jabatanTotal = daftarJabatan.meta.totalData;
  const safeJabatanPage = daftarJabatan.meta.currentPage;
  const jabatanTotalPages = Math.max(1, daftarJabatan.meta.lastPage);
  const jabatanStartNum = jabatanTotal === 0 ? 0 : (safeJabatanPage - 1) * daftarJabatan.meta.perPage + 1;
  const jabatanEndNum = Math.min(safeJabatanPage * daftarJabatan.meta.perPage, jabatanTotal);

  // Pilihan divisi di modal edit jabatan: divisi aktif + divisi saat ini (walau nonaktif).
  const opsiDivisiEdit =
    editingJabatan && editingJabatan.divisiId && !activeDivisiOptions.some((d) => d.id === editingJabatan.divisiId)
      ? [
          ...activeDivisiOptions,
          { id: editingJabatan.divisiId, kode: '', nama: `${editingJabatan.namaDivisi} (nonaktif)`, keterangan: null, status: 'nonaktif' as const },
        ]
      : activeDivisiOptions;

  // Handlers Tambah Divisi
  const handleAddDivisiSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDivisiNama.trim() || proses) return;
    setProses(true);
    setGalatDivisi({});
    try {
      const created = await simpanMasterOrg<MasterDivisiItem>('divisi', null, {
        nama: newDivisiNama.trim(),
        keterangan: newDivisiKeterangan.trim(),
      });
      setNewDivisiNama('');
      setNewDivisiKeterangan('');
      setDivisiCurrentPage(1);
      daftarDivisi.reload();
      beriTahu(`Divisi ${created.nama} (${created.kode}) ditambahkan.`);
    } catch (err) {
      const f = errorField(err);
      if (Object.keys(f).length) setGalatDivisi(f);
      else beriTahu(pesanError(err, 'Gagal menambah divisi.'), true);
    } finally {
      setProses(false);
    }
  };

  // Handlers Tambah Jabatan
  const handleAddJabatanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newJabatanDivisiId || !newJabatanNama.trim() || proses) return;
    setProses(true);
    setGalatJabatan({});
    try {
      const created = await simpanMasterOrg<MasterJabatanItem>('jabatan', null, {
        divisiId: newJabatanDivisiId,
        nama: newJabatanNama.trim(),
        keterangan: newJabatanKeterangan.trim(),
      });
      setNewJabatanNama('');
      setNewJabatanKeterangan('');
      setJabatanCurrentPage(1);
      daftarJabatan.reload();
      beriTahu(`Jabatan ${created.nama} (${created.kode}) ditambahkan dan bisa dipilih pada penempatan SDMK.`);
    } catch (err) {
      const f = errorField(err);
      if (Object.keys(f).length) setGalatJabatan(f);
      else beriTahu(pesanError(err, 'Gagal menambah jabatan.'), true);
    } finally {
      setProses(false);
    }
  };

  // Toggle Status Divisi
  const handleToggleDivisiStatus = async (item: MasterDivisiItem) => {
    if (proses) return;
    const nextStatus: OrgRecordStatusKey =
      item.status === 'aktif' ? 'nonaktif' : 'aktif';
    setProses(true);
    try {
      await ubahStatusMasterOrg('divisi', item.id, nextStatus);
      if (nextStatus === 'nonaktif' && newJabatanDivisiId === item.id) {
        setNewJabatanDivisiId('');
      }
      muatUlang();
      beriTahu(`Divisi ${item.nama} ${nextStatus === 'aktif' ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } catch (err) {
      beriTahu(pesanError(err, 'Gagal mengubah status divisi.'), true);
    } finally {
      setProses(false);
    }
  };

  // Toggle Status Jabatan
  const handleToggleJabatanStatus = async (item: MasterJabatanItem) => {
    if (proses) return;
    const nextStatus: OrgRecordStatusKey =
      item.status === 'aktif' ? 'nonaktif' : 'aktif';
    setProses(true);
    try {
      const hasil = await ubahStatusMasterOrg('jabatan', item.id, nextStatus);
      daftarJabatan.reload();
      beriTahu(
        nextStatus === 'aktif'
          ? `Jabatan ${item.nama} diaktifkan.`
          : `Jabatan ${item.nama} dinonaktifkan.` +
              (hasil.jumlahPenempatan > 0 ? ` ${hasil.jumlahPenempatan} penempatan SDMK tetap menyimpan jabatan ini.` : ''),
      );
    } catch (err) {
      beriTahu(pesanError(err, 'Gagal mengubah status jabatan.'), true);
    } finally {
      setProses(false);
    }
  };

  // Simpan Edit
  const simpanEditDivisi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDivisi || proses) return;
    setProses(true);
    setGalatEdit({});
    try {
      await simpanMasterOrg('divisi', editingDivisi.id, {
        kode: editingDivisi.kode,
        nama: editingDivisi.nama,
        keterangan: editingDivisi.keterangan ?? '',
      });
      setEditingDivisi(null);
      muatUlang();
      beriTahu('Perubahan divisi disimpan.');
    } catch (err) {
      const f = errorField(err);
      setGalatEdit(Object.keys(f).length ? f : { umum: pesanError(err, 'Gagal menyimpan perubahan.') });
    } finally {
      setProses(false);
    }
  };

  const simpanEditJabatan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingJabatan || proses) return;
    setProses(true);
    setGalatEdit({});
    try {
      await simpanMasterOrg('jabatan', editingJabatan.id, {
        kode: editingJabatan.kode,
        divisiId: editingJabatan.divisiId,
        nama: editingJabatan.nama,
        keterangan: editingJabatan.keterangan ?? '',
      });
      setEditingJabatan(null);
      daftarJabatan.reload();
      beriTahu('Perubahan jabatan disimpan.');
    } catch (err) {
      const f = errorField(err);
      setGalatEdit(Object.keys(f).length ? f : { umum: pesanError(err, 'Gagal menyimpan perubahan.') });
    } finally {
      setProses(false);
    }
  };

  // CSV Template (lokal) & Ekspor Data (server, mengikuti filter)
  const handleDownloadCsv = async (onlyTemplate: boolean) => {
    if (onlyTemplate) {
      const isi = [KOLOM_IMPOR[activeTab].join(','), TEMPLATE[activeTab].map(csvSel).join(',')].join('\n');
      unduhBlob(`template-master-${activeTab}.csv`, new Blob(['﻿' + isi + '\n'], { type: 'text/csv;charset=utf-8' }));
      return;
    }
    try {
      const f = activeTab === 'divisi' ? filterDivisi : filterJabatan;
      unduhBlob(`data-master-${activeTab}.csv`, await eksporMasterOrg(activeTab, f));
    } catch (err) {
      beriTahu(pesanError(err, 'Gagal mengekspor data.'), true);
    }
  };

  // CSV Impor (upsert per kode di server)
  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const jenis = activeTab;

    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result !== 'string') return;
      const kunci = jenis === 'divisi' ? ['nama_divisi'] : ['nama_jabatan'];
      const { rows, headerValid } = bacaCsv(reader.result, KOLOM_IMPOR[jenis], kunci);
      if (!headerValid || rows.length === 0) {
        beriTahu(`Berkas tidak sesuai template ${jenis}. Unduh template lalu isi ulang.`, true);
        return;
      }
      if (rows.length > 500) {
        beriTahu('Maksimal 500 baris per impor.', true);
        return;
      }
      setProses(true);
      try {
        const h = await imporBertahap(rows, (batch) => imporMasterOrg(jenis, batch), () => undefined);
        muatUlang();
        const gagal = h.gagal.slice(0, 3).map((g) => `baris ${g.baris}: ${g.pesan}`).join('; ');
        beriTahu(
          `Impor ${jenis}: ${h.dibuat} baru, ${h.diperbarui} diperbarui, ${h.tidakBerubah} tanpa perubahan, ${h.gagal.length} gagal` +
            (gagal ? ` (${gagal}${h.gagal.length > 3 ? '; …' : ''}).` : '.'),
          h.gagal.length > 0,
        );
      } catch (err) {
        beriTahu(pesanError(err, 'Impor gagal.'), true);
      } finally {
        setProses(false);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-3.5">
      {/* 1. BANNER INFORMASI ATAS */}
      <div className="rounded-xl border border-sky-200/80 bg-[#f0f8fc] px-4 py-3 flex items-center gap-2.5 text-xs text-[#0f3d56]">
        <Info className="w-4 h-4 text-[#008ba6] shrink-0" />
        <p>
          Setiap jabatan terhubung ke satu divisi. Data yang dinonaktifkan tidak
          muncul pada pilihan pendaftaran baru, tetapi tetap tersimpan pada
          catatan SDMK lama.
        </p>
      </div>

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

      {/* 2. KARTU UTAMA MASTER DIVISI & MASTER JABATAN */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Baris Tab Navigasi */}
        <div
          role="tablist"
          aria-label="Navigasi Master Divisi dan Jabatan"
          className="px-5 border-b border-slate-200/80 flex items-center gap-6 overflow-x-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'divisi'}
            onClick={() => setActiveTab('divisi')}
            className={`relative py-3.5 inline-flex items-center gap-2 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'divisi'
                ? 'text-[#008ba6] font-bold'
                : 'text-slate-500 font-semibold hover:text-slate-700'
            }`}
          >
            <Building2
              className={`w-4 h-4 ${
                activeTab === 'divisi' ? 'text-[#008ba6]' : 'text-slate-400'
              }`}
            />
            <span>Master Divisi</span>
            {activeTab === 'divisi' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#009bb8] rounded-t-full" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'jabatan'}
            onClick={() => setActiveTab('jabatan')}
            className={`relative py-3.5 inline-flex items-center gap-2 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'jabatan'
                ? 'text-[#008ba6] font-bold'
                : 'text-slate-500 font-semibold hover:text-slate-700'
            }`}
          >
            <Briefcase
              className={`w-4 h-4 ${
                activeTab === 'jabatan' ? 'text-[#008ba6]' : 'text-slate-400'
              }`}
            />
            <span>Master Jabatan</span>
            {activeTab === 'jabatan' && (
              <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#009bb8] rounded-t-full" />
            )}
          </button>
        </div>

        {/* Header Judul + Tombol Template / Ekspor Data / Impor */}
        <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#e6f6f9] text-[#008ba6] flex items-center justify-center shrink-0">
              {activeTab === 'divisi' ? (
                <Building2 className="w-5 h-5" />
              ) : (
                <Briefcase className="w-5 h-5" />
              )}
            </div>

            <div>
              <h1 className="text-base sm:text-lg font-extrabold text-[#0f3d56] leading-snug">
                {activeTab === 'divisi' ? 'Master Divisi' : 'Master Jabatan'}
              </h1>
              <p className="text-xs text-slate-400">
                {activeTab === 'divisi'
                  ? `${activeDivisiCount} aktif · ${ringkasan.divisi.total} total`
                  : `${activeJabatanCount} aktif · ${ringkasan.jabatan.total} total`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadCsv(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
              <span>Template</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadCsv(false)}
              disabled={proses}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Ekspor Data</span>
            </button>

            <input
              ref={importFileInputRef}
              type="file"
              accept=".csv"
              onChange={handleImportCsv}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importFileInputRef.current?.click()}
              disabled={!bisaKelola || proses}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Upload className="w-3.5 h-3.5 text-slate-500" />
              <span>Impor</span>
            </button>
          </div>
        </div>

        {/* ===================================================================
            KONTEN TAB 1: MASTER DIVISI
           =================================================================== */}
        {activeTab === 'divisi' ? (
          <div>
            {/* Form Inline Tambah Divisi */}
            <form
              onSubmit={handleAddDivisiSubmit}
              className="px-5 pb-4 grid grid-cols-1 lg:grid-cols-[1.45fr_1fr_auto] gap-3 items-start text-xs"
            >
              <div>
                <label
                  htmlFor="input-nama-divisi"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Nama divisi <span className="text-rose-500">*</span>
                </label>
                <input
                  id="input-nama-divisi"
                  type="text"
                  required
                  value={newDivisiNama}
                  onChange={(e) => setNewDivisiNama(e.target.value)}
                  placeholder="Contoh: Teknologi Informasi"
                  className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Kode divisi akan dibuat otomatis setelah disimpan.
                </p>
                <GalatIsian pesan={galatDivisi.nama ?? galatDivisi.kode} />
              </div>

              <div>
                <label
                  htmlFor="input-ket-divisi"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Keterangan
                </label>
                <input
                  id="input-ket-divisi"
                  type="text"
                  value={newDivisiKeterangan}
                  onChange={(e) => setNewDivisiKeterangan(e.target.value)}
                  placeholder="Keterangan singkat (opsional)"
                  maxLength={255}
                  className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
                <GalatIsian pesan={galatDivisi.keterangan} />
              </div>

              <div className="lg:pt-[22px]">
                <button
                  type="submit"
                  disabled={!bisaKelola || proses}
                  className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0d7c94] hover:bg-[#0a687d] active:bg-[#085668] text-white text-xs sm:text-[13px] font-semibold shadow-2xs transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Tambah divisi</span>
                </button>
              </div>
            </form>

            {/* Bar Pencarian + Filter Status */}
            <div className="px-5 pb-4 grid grid-cols-1 md:grid-cols-[1fr_200px] gap-3 items-end text-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={divisiSearch}
                  onChange={(e) => {
                    setDivisiSearch(e.target.value);
                    setDivisiCurrentPage(1);
                  }}
                  placeholder="Cari Nama atau Kode Divisi"
                  className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-status-divisi"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Status
                </label>
                <div className="relative">
                  <select
                    id="filter-status-divisi"
                    value={divisiStatusFilter}
                    onChange={(e) => {
                      setDivisiStatusFilter(
                        e.target.value as 'ALL' | OrgRecordStatusKey,
                      );
                      setDivisiCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="ALL">Semua status</option>
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Daftar Kartu Divisi */}
            <div className={`px-5 pb-4 space-y-2.5${daftarDivisi.refreshing ? ' opacity-60 transition-opacity' : ' transition-opacity'}`}>
              {paginatedDivisi.length === 0 ? (
                <div className="rounded-xl border border-slate-200/80 py-10 px-4 text-center text-xs text-slate-400">
                  {daftarDivisi.loading
                    ? 'Memuat divisi…'
                    : divisiSearch || divisiStatusFilter !== 'ALL'
                      ? 'Tidak ada data divisi yang sesuai filter pencarian.'
                      : 'Belum ada divisi. Tambahkan divisi pertama di atas atau impor dari CSV.'}
                </div>
              ) : (
                paginatedDivisi.map((div) => (
                  <div
                    key={div.id}
                    className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300/90 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-[13px] font-bold text-[#0f3d56]">
                        {div.nama}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-mono font-bold text-[#0f3d56] uppercase">
                          {div.kode}
                        </span>
                        {div.keterangan && <span>{div.keterangan}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {div.status === 'aktif' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                          Nonaktif
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setGalatEdit({});
                          setEditingDivisi(div);
                        }}
                        disabled={!bisaKelola}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Pencil className="w-3.5 h-3.5 text-slate-500" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleDivisiStatus(div)}
                        disabled={!bisaKelola || proses}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {div.status === 'aktif' ? (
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
                  </div>
                ))
              )}
            </div>

            {/* Footer Pagination Divisi */}
            <div className="px-5 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  <strong className="font-semibold text-slate-700">
                    {divisiStartNum}–{divisiEndNum}
                  </strong>{' '}
                  dari{' '}
                  <strong className="font-semibold text-slate-700">
                    {divisiTotal}
                  </strong>{' '}
                  Divisi
                </span>

                <div className="flex items-center gap-2">
                  <label htmlFor="per-halaman-divisi">Per Halaman</label>
                  <div className="relative">
                    <select
                      id="per-halaman-divisi"
                      value={divisiPageSize}
                      onChange={(e) => {
                        setDivisiPageSize(Number(e.target.value));
                        setDivisiCurrentPage(1);
                      }}
                      className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDivisiCurrentPage(1)}
                  disabled={safeDivisiPage <= 1}
                  aria-label="Halaman pertama"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setDivisiCurrentPage((p) => Math.max(1, p - 1))
                  }
                  disabled={safeDivisiPage <= 1}
                  aria-label="Halaman sebelumnya"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                {buildPaginationPages(safeDivisiPage, divisiTotalPages).map(
                  (entry, idx) =>
                    entry === 'ellipsis' ? (
                      <span
                        key={`div-ellipsis-${idx}`}
                        className="px-1 text-slate-400 select-none"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={entry}
                        type="button"
                        onClick={() => setDivisiCurrentPage(entry)}
                        className={`w-8 h-8 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                          entry === safeDivisiPage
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
                    setDivisiCurrentPage((p) =>
                      Math.min(divisiTotalPages, p + 1),
                    )
                  }
                  disabled={safeDivisiPage >= divisiTotalPages}
                  aria-label="Halaman berikutnya"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setDivisiCurrentPage(divisiTotalPages)}
                  disabled={safeDivisiPage >= divisiTotalPages}
                  aria-label="Halaman terakhir"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ===================================================================
              KONTEN TAB 2: MASTER JABATAN
             =================================================================== */
          <div>
            {/* Form Inline Tambah Jabatan */}
            <form
              onSubmit={handleAddJabatanSubmit}
              className="px-5 pb-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[0.8fr_1.05fr_0.8fr_auto] gap-3 items-start text-xs"
            >
              <div>
                <label
                  htmlFor="select-divisi-jabatan"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Divisi <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <select
                    id="select-divisi-jabatan"
                    required
                    value={newJabatanDivisiId}
                    onChange={(e) => setNewJabatanDivisiId(e.target.value)}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-8 py-2.5 text-xs sm:text-[13px] font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15 cursor-pointer"
                  >
                    <option value="">Pilih divisi</option>
                    {activeDivisiOptions.map((div) => (
                      <option key={div.id} value={div.id}>
                        {div.nama} ({div.kode})
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
                <GalatIsian pesan={galatJabatan.divisiId} />
              </div>

              <div>
                <label
                  htmlFor="input-nama-jabatan"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Nama jabatan <span className="text-rose-500">*</span>
                </label>
                <input
                  id="input-nama-jabatan"
                  type="text"
                  required
                  value={newJabatanNama}
                  onChange={(e) => setNewJabatanNama(e.target.value)}
                  placeholder="Contoh: Staf IT"
                  className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Kode jabatan akan dibuat otomatis setelah disimpan.
                </p>
                <GalatIsian pesan={galatJabatan.nama ?? galatJabatan.kode} />
              </div>

              <div>
                <label
                  htmlFor="input-ket-jabatan"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Keterangan
                </label>
                <input
                  id="input-ket-jabatan"
                  type="text"
                  value={newJabatanKeterangan}
                  onChange={(e) => setNewJabatanKeterangan(e.target.value)}
                  placeholder="Keterangan singkat (opsional)"
                  maxLength={255}
                  className="w-full border border-slate-200 rounded-lg px-3.5 py-2.5 text-xs sm:text-[13px] text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
                <GalatIsian pesan={galatJabatan.keterangan} />
              </div>

              <div className="lg:pt-[22px]">
                <button
                  type="submit"
                  disabled={!bisaKelola || proses}
                  className="w-full lg:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0d7c94] hover:bg-[#0a687d] active:bg-[#085668] text-white text-xs sm:text-[13px] font-semibold shadow-2xs transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>Tambah jabatan</span>
                </button>
              </div>
            </form>

            {/* Bar Pencarian + Filter Status */}
            <div className="px-5 pb-4 grid grid-cols-1 md:grid-cols-[1fr_200px] gap-3 items-end text-xs">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={jabatanSearch}
                  onChange={(e) => {
                    setJabatanSearch(e.target.value);
                    setJabatanCurrentPage(1);
                  }}
                  placeholder="Cari Nama atau Kode Jabatan"
                  className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-status-jabatan"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Status
                </label>
                <div className="relative">
                  <select
                    id="filter-status-jabatan"
                    value={jabatanStatusFilter}
                    onChange={(e) => {
                      setJabatanStatusFilter(
                        e.target.value as 'ALL' | OrgRecordStatusKey,
                      );
                      setJabatanCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="ALL">Semua status</option>
                    <option value="aktif">Aktif</option>
                    <option value="nonaktif">Nonaktif</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>
              </div>
            </div>

            {/* Daftar Kartu Jabatan */}
            <div className={`px-5 pb-4 space-y-2.5${daftarJabatan.refreshing ? ' opacity-60 transition-opacity' : ' transition-opacity'}`}>
              {paginatedJabatan.length === 0 ? (
                <div className="rounded-xl border border-slate-200/80 py-10 px-4 text-center text-xs text-slate-400">
                  {daftarJabatan.loading
                    ? 'Memuat jabatan…'
                    : jabatanSearch || jabatanStatusFilter !== 'ALL'
                      ? 'Tidak ada data jabatan yang sesuai filter pencarian.'
                      : 'Belum ada jabatan. Tambahkan jabatan di atas setelah divisi tersedia.'}
                </div>
              ) : (
                paginatedJabatan.map((jab) => (
                  <div
                    key={jab.id}
                    className="rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300/90 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-[13px] font-bold text-[#0f3d56]">
                        {jab.nama}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                        <span className="font-mono font-bold text-[#0f3d56] uppercase">
                          {jab.kode}
                        </span>
                        <span>
                          {jab.namaDivisi || 'Belum terhubung ke divisi'}
                          {jab.keterangan ? ` · ${jab.keterangan}` : ''}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {jab.status === 'aktif' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                          Aktif
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                          Nonaktif
                        </span>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setGalatEdit({});
                          setEditingJabatan(jab);
                        }}
                        disabled={!bisaKelola}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <Pencil className="w-3.5 h-3.5 text-slate-500" />
                        <span>Edit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleJabatanStatus(jab)}
                        disabled={!bisaKelola || proses}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0f3d56] transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {jab.status === 'aktif' ? (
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
                  </div>
                ))
              )}
            </div>

            {/* Footer Pagination Jabatan */}
            <div className="px-5 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
              <div className="flex flex-wrap items-center gap-3">
                <span>
                  <strong className="font-semibold text-slate-700">
                    {jabatanStartNum}–{jabatanEndNum}
                  </strong>{' '}
                  dari{' '}
                  <strong className="font-semibold text-slate-700">
                    {jabatanTotal}
                  </strong>{' '}
                  Jabatan
                </span>

                <div className="flex items-center gap-2">
                  <label htmlFor="per-halaman-jabatan">Per Halaman</label>
                  <div className="relative">
                    <select
                      id="per-halaman-jabatan"
                      value={jabatanPageSize}
                      onChange={(e) => {
                        setJabatanPageSize(Number(e.target.value));
                        setJabatanCurrentPage(1);
                      }}
                      className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={25}>25</option>
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setJabatanCurrentPage(1)}
                  disabled={safeJabatanPage <= 1}
                  aria-label="Halaman pertama"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsLeft className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setJabatanCurrentPage((p) => Math.max(1, p - 1))
                  }
                  disabled={safeJabatanPage <= 1}
                  aria-label="Halaman sebelumnya"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>

                {buildPaginationPages(safeJabatanPage, jabatanTotalPages).map(
                  (entry, idx) =>
                    entry === 'ellipsis' ? (
                      <span
                        key={`jab-ellipsis-${idx}`}
                        className="px-1 text-slate-400 select-none"
                      >
                        ...
                      </span>
                    ) : (
                      <button
                        key={entry}
                        type="button"
                        onClick={() => setJabatanCurrentPage(entry)}
                        className={`w-8 h-8 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                          entry === safeJabatanPage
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
                    setJabatanCurrentPage((p) =>
                      Math.min(jabatanTotalPages, p + 1),
                    )
                  }
                  disabled={safeJabatanPage >= jabatanTotalPages}
                  aria-label="Halaman berikutnya"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setJabatanCurrentPage(jabatanTotalPages)}
                  disabled={safeJabatanPage >= jabatanTotalPages}
                  aria-label="Halaman terakhir"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:pointer-events-none flex items-center justify-center text-slate-500 cursor-pointer"
                >
                  <ChevronsRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* =====================================================================
          3. MODAL EDIT MASTER DIVISI
         ===================================================================== */}
      {editingDivisi && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  {editingDivisi.kode}
                </p>
                <h2 className="text-base font-extrabold text-[#0f3d56]">
                  Edit Master Divisi
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingDivisi(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={simpanEditDivisi}
              className="p-5 space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Kode Divisi
                </label>
                <input
                  type="text"
                  required
                  value={editingDivisi.kode}
                  onChange={(e) =>
                    setEditingDivisi({
                      ...editingDivisi,
                      kode: e.target.value.toUpperCase(),
                    })
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase text-slate-700 focus:outline-none focus:border-[#009bb8]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama Divisi
                </label>
                <input
                  type="text"
                  required
                  value={editingDivisi.nama}
                  onChange={(e) =>
                    setEditingDivisi({
                      ...editingDivisi,
                      nama: e.target.value,
                    })
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Keterangan
                </label>
                <textarea
                  rows={2}
                  value={editingDivisi.keterangan ?? ''}
                  onChange={(e) =>
                    setEditingDivisi({
                      ...editingDivisi,
                      keterangan: e.target.value || null,
                    })
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                />
              </div>

              {(galatEdit.umum || galatEdit.kode || galatEdit.nama || galatEdit.divisiId || galatEdit.keterangan) && (
                <p role="alert" className="text-[11px] text-rose-600">
                  {galatEdit.umum ?? galatEdit.kode ?? galatEdit.nama ?? galatEdit.divisiId ?? galatEdit.keterangan}
                </p>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingDivisi(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={proses}
                  className="px-4 py-2 rounded-lg bg-[#0d7c94] hover:bg-[#0a687d] text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {proses ? 'Menyimpan…' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          4. MODAL EDIT MASTER JABATAN
         ===================================================================== */}
      {editingJabatan && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  {editingJabatan.kode}
                </p>
                <h2 className="text-base font-extrabold text-[#0f3d56]">
                  Edit Master Jabatan
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingJabatan(null)}
                aria-label="Tutup"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={simpanEditJabatan}
              className="p-5 space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Divisi Terkait
                </label>
                <select
                  value={editingJabatan.divisiId}
                  onChange={(e) => {
                    const selected = opsiDivisiEdit.find(
                      (d) => d.id === e.target.value,
                    );
                    if (selected) {
                      setEditingJabatan({
                        ...editingJabatan,
                        divisiId: selected.id,
                        namaDivisi: selected.nama,
                      });
                    }
                  }}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]"
                >
                  {!editingJabatan.divisiId && <option value="">Pilih divisi</option>}
                  {opsiDivisiEdit.map((div) => (
                    <option key={div.id} value={div.id}>
                      {div.kode ? `${div.nama} (${div.kode})` : div.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama Jabatan
                </label>
                <input
                  type="text"
                  required
                  value={editingJabatan.nama}
                  onChange={(e) =>
                    setEditingJabatan({
                      ...editingJabatan,
                      nama: e.target.value,
                    })
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Keterangan
                </label>
                <textarea
                  rows={2}
                  value={editingJabatan.keterangan ?? ''}
                  onChange={(e) =>
                    setEditingJabatan({
                      ...editingJabatan,
                      keterangan: e.target.value || null,
                    })
                  }
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                />
              </div>

              {(galatEdit.umum || galatEdit.kode || galatEdit.nama || galatEdit.divisiId || galatEdit.keterangan) && (
                <p role="alert" className="text-[11px] text-rose-600">
                  {galatEdit.umum ?? galatEdit.kode ?? galatEdit.nama ?? galatEdit.divisiId ?? galatEdit.keterangan}
                </p>
              )}

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingJabatan(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={proses}
                  className="px-4 py-2 rounded-lg bg-[#0d7c94] hover:bg-[#0a687d] text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {proses ? 'Menyimpan…' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}