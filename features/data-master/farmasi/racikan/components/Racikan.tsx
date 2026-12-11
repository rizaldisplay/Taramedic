'use client';

import React, { useCallback, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  Eraser,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Notice, type NoticeState } from '../../components/Notice';
import { RowActionMenu } from '../../components/RowActionMenu';
import { kelasMemuatUlang, useDebouncedValue, useRingkasanFarmasi, useServerList } from '../../components/useServerList';
import { fetchReferensi, hapusReferensi, pesanError, simpanReferensi, ubahStatusReferensi } from '../../services/farmasiApi';
import type { ReferensiFarmasi } from '@/types/domain/farmasi';
import { StatusBadge } from '../../components/StatusBadge';
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
} from '../../components/TablePagination';

export type RacikanStatusKey = 'aktif' | 'nonaktif';

export interface RacikanReferensiItem {
  id: string;
  kategori: string;
  kode: string;
  nama: string;
  deskripsi: string;
  dosageForm: string;
  ingredientSummary: string;
  status: RacikanStatusKey;
}

function dariApi(r: ReferensiFarmasi): RacikanReferensiItem {
  return {
    id: String(r.id),
    kategori: r.kategori ?? 'Template Racikan',
    kode: r.kode,
    nama: r.nama,
    deskripsi: r.keterangan ?? '',
    dosageForm: r.bentukSediaan ?? '-',
    ingredientSummary: r.ringkasanBahan ?? '-',
    status: r.status,
  };
}

const KATEGORI_RACIKAN_OPTIONS = [
  'Template Racikan',
  'Formularium & Restriksi',
  'Golongan Obat',
  'Aturan Pakai',
];

export default function MasterRacikan() {

  // Pencarian, Filter Status & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RacikanStatusKey>(
    'ALL',
  );
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Konfirmasi hapus
  const [pendingDelete, setPendingDelete] =
    useState<RacikanReferensiItem | null>(null);

  // State Form Panel Kanan (Tambah / Edit Referensi)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formKategori, setFormKategori] = useState<string>('Template Racikan');
  const [formKode, setFormKode] = useState<string>('');
  const [formNama, setFormNama] = useState<string>('');
  const [formDeskripsi, setFormDeskripsi] = useState<string>('');
  const [formDosageForm, setFormDosageForm] = useState<string>('');
  const [formIngredientSummary, setFormIngredientSummary] =
    useState<string>('');

  const kodeInputRef = useRef<HTMLInputElement | null>(null);

  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const [saving, setSaving] = useState(false);
  const q = useDebouncedValue(searchQuery);
  const statusApi = statusFilter === 'ALL' ? '' : statusFilter;
  const {
    items: paginatedItems,
    meta,
    loading,
    refreshing,
    version,
    reload,
  } = useServerList<RacikanReferensiItem>(
    async () => {
      const res = await fetchReferensi('template_racikan', { q, status: statusApi, page: currentPage, limit: pageSize });
      return { ...res, data: res.data.map(dariApi) };
    },
    `${q}|${statusApi}|${currentPage}|${pageSize}`,
    (text) => setNotice({ type: 'error', text }),
  );
  const ringkasan = useRingkasanFarmasi(version);
  const activeCount = ringkasan?.referensi.template_racikan?.aktif ?? 0;

  const totalItems = meta.totalData;
  const safePage = Math.min(currentPage, Math.max(1, meta.lastPage));

  const isFormValid = formKode.trim() !== '' && formNama.trim() !== '';

  const handleClearForm = () => {
    setEditingId(null);
    setFormKategori('Template Racikan');
    setFormKode('');
    setFormNama('');
    setFormDeskripsi('');
    setFormDosageForm('');
    setFormIngredientSummary('');
  };

  const handleFocusAddForm = () => {
    handleClearForm();
    setTimeout(() => {
      kodeInputRef.current?.focus();
    }, 30);
  };

  const handleStartEdit = (item: RacikanReferensiItem) => {
    setEditingId(item.id);
    setFormKategori(item.kategori);
    setFormKode(item.kode);
    setFormNama(item.nama);
    setFormDeskripsi(item.deskripsi);
    setFormDosageForm(item.dosageForm);
    setFormIngredientSummary(item.ingredientSummary);
    setTimeout(() => {
      kodeInputRef.current?.focus();
    }, 30);
  };

  const handleToggleStatus = async (target: RacikanReferensiItem) => {
    try {
      const res = await ubahStatusReferensi(Number(target.id), target.status !== 'aktif');
      setNotice({ type: 'success', text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal mengubah status.') });
    }
  };

  const handleDeleteItem = async (target: RacikanReferensiItem) => {
    try {
      const res = await hapusReferensi(Number(target.id));
      if (editingId === target.id) handleClearForm();
      setNotice({ type: 'success', text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal menghapus data.') });
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || saving) return;

    setSaving(true);
    try {
      const res = await simpanReferensi(editingId ? Number(editingId) : null, {
        jenis: 'template_racikan',
        kategori: formKategori,
        kode: formKode.trim().toUpperCase().replace(/\s+/g, '-'),
        nama: formNama.trim(),
        keterangan:
          formDeskripsi.trim() ||
          `Template racikan ${formNama.trim()} sesuai resep dokter.`,
        bentukSediaan: formDosageForm.trim() || null,
        ringkasanBahan: formIngredientSummary.trim() || null,
      });
      setNotice({ type: 'success', text: res.message });
      handleClearForm();
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal menyimpan data.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full h-full font-sans text-slate-700">
      {/* =====================================================================
          GRID UTAMA 2 KOLOM: DAFTAR RACIKAN (KIRI) & FORM REFERENSI (KANAN)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4 items-start">
        {/* ===================================================================
            KOLOM KIRI: RACIKAN
           =================================================================== */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          {/* Header Kartu Kiri */}
          <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
              Daftar Template Racikan
            </h2>

            <div className="flex items-center gap-3 text-xs">
              <span className="text-slate-500 tabular-nums">
                {activeCount} aktif &middot; {totalItems} hasil
              </span>

              <button
                type="button"
                onClick={handleFocusAddForm}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah</span>
              </button>
            </div>
          </div>

          {/* Bar Pencarian & Filter Status */}
          <div className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-[1fr_1.45fr] gap-4 items-end text-xs">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Cari template racikan"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari Kode, Nama, Deskripsi..."
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            {/* Dropdown Status */}
            <div>
              <label
                htmlFor="filter-racikan-status"
                className="block text-[11px] font-bold text-[#0f3d56] mb-1.5"
              >
                Status
              </label>
              <div className="relative">
                <select
                  id="filter-racikan-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(
                      e.target.value as 'ALL' | RacikanStatusKey,
                    );
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="ALL">Semua status</option>
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Tabel Template Racikan */}
          <div className="overflow-x-auto border-t border-slate-200/80">
            <table className="w-full text-left border-collapse min-w-[740px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="pl-5 pr-3 py-3.5">KODE</th>
                  <th className="px-3 py-3.5">NAMA</th>
                  <th className="px-3 py-3.5">DESKRIPSI / METADATA</th>
                  <th className="px-3 py-3.5">STATUS</th>
                  <th className="pl-3 pr-5 py-3.5 text-right">AKSI</th>
                </tr>
              </thead>

              <tbody aria-busy={refreshing} className={`divide-y divide-slate-200/70 text-xs${kelasMemuatUlang(refreshing)}`}>
                {loading || paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 px-5 text-center text-slate-400"
                    >
                      {loading ? 'Memuat data…' : 'Tidak ada template racikan yang sesuai filter.'}
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => {
                    const isBeingEdited = editingId === item.id;

                    return (
                      <tr
                        key={item.id}
                        className={`transition-colors ${
                          isBeingEdited
                            ? 'bg-[#edf7fc]'
                            : 'bg-white hover:bg-slate-50/80'
                        }`}
                      >
                        {/* KODE */}
                        <td className="pl-5 pr-3 py-4 align-middle font-mono text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                          {item.kode}
                        </td>

                        {/* NAMA */}
                        <td className="px-3 py-4 align-middle font-bold text-[#0f3d56] whitespace-nowrap">
                          {item.nama}
                        </td>

                        {/* DESKRIPSI / METADATA */}
                        <td className="px-3 py-4 align-middle">
                          <p className="text-slate-500 leading-snug">
                            {item.deskripsi}
                          </p>
                          <p className="text-[11px] text-slate-500 mt-1">
                            <span className="font-bold text-[#0f3d56]">
                              Bentuk sediaan:
                            </span>{' '}
                            <span>{item.dosageForm}</span>
                          </p>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            <span className="font-bold text-[#0f3d56]">
                              Ringkasan bahan:
                            </span>{' '}
                            <span>{item.ingredientSummary}</span>
                          </p>
                        </td>

                        {/* STATUS */}
                        <td className="px-3 py-4 align-middle whitespace-nowrap">
                          <StatusBadge status={item.status} />
                        </td>

                        {/* AKSI */}
                        <td className="pl-3 pr-5 py-4 align-middle text-right whitespace-nowrap">
                          <RowActionMenu
                            label={item.nama}
                            actions={[
                              {
                                label: 'Edit',
                                icon: Pencil,
                                onSelect: () => handleStartEdit(item),
                              },
                              {
                                label:
                                  item.status === 'aktif'
                                    ? 'Nonaktifkan'
                                    : 'Aktifkan',
                                icon: item.status === 'aktif' ? EyeOff : Eye,
                                onSelect: () => handleToggleStatus(item),
                              },
                              {
                                label: 'Hapus',
                                icon: Trash2,
                                tone: 'danger',
                                onSelect: () => setPendingDelete(item),
                              },
                            ]}
                          />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Footer Pagination */}
          <TablePagination
            id="template-racikan"
            page={safePage}
            pageSize={pageSize}
            totalItems={totalItems}
            itemLabel="template racikan"
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </section>

        {/* ===================================================================
            KOLOM KANAN: PANEL TAMBAH / EDIT REFERENSI RACIKAN
           =================================================================== */}
        <aside className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5">
          {/* Header Panel Kanan */}
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
            <h2 className="text-base font-extrabold text-[#0f3d56] leading-snug">
              {editingId ? 'Edit Referensi' : 'Tambah Referensi'}
            </h2>
            <span className="text-[11px] text-slate-400 text-right leading-tight">
              Data lokal · belum tersinkron
            </span>
          </div>

          {/* Form Tambah / Edit Referensi */}
          <form onSubmit={handleFormSubmit} className="pt-4 space-y-3.5 text-xs">
            {/* Kategori */}
            <div>
              <label
                htmlFor="racikan-kategori"
                className="block font-bold text-[#0f3d56] mb-1.5"
              >
                Kategori
              </label>
              <div className="relative">
                <select
                  id="racikan-kategori"
                  value={formKategori}
                  onChange={(e) => setFormKategori(e.target.value)}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  {KATEGORI_RACIKAN_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {/* Kode & Nama (2 Kolom) */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="racikan-kode"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Kode
                </label>
                <input
                  ref={kodeInputRef}
                  id="racikan-kode"
                  type="text"
                  value={formKode}
                  onChange={(e) => setFormKode(e.target.value)}
                  placeholder="KODE-001"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono uppercase text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="racikan-nama"
                  className="block font-bold text-[#0f3d56] mb-1.5"
                >
                  Nama
                </label>
                <input
                  id="racikan-nama"
                  type="text"
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="Nama referensi"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
              </div>
            </div>

            {/* Deskripsi */}
            <div>
              <label
                htmlFor="racikan-deskripsi"
                className="block font-bold text-[#0f3d56] mb-1.5"
              >
                Deskripsi
              </label>
              <textarea
                id="racikan-deskripsi"
                rows={3}
                value={formDeskripsi}
                onChange={(e) => setFormDeskripsi(e.target.value)}
                placeholder="Keterangan atau aturan penggunaan..."
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            {/* Bentuk sediaan */}
            <div>
              <label
                htmlFor="racikan-bentuk-sediaan"
                className="block font-bold text-[#0f3d56] mb-1.5"
              >
                Bentuk sediaan
              </label>
              <input
                id="racikan-bentuk-sediaan"
                type="text"
                value={formDosageForm}
                onChange={(e) => setFormDosageForm(e.target.value)}
                placeholder="Contoh: kapsul"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            {/* Ringkasan bahan */}
            <div>
              <label
                htmlFor="racikan-ringkasan-bahan"
                className="block font-bold text-[#0f3d56] mb-1.5"
              >
                Ringkasan bahan
              </label>
              <input
                id="racikan-ringkasan-bahan"
                type="text"
                value={formIngredientSummary}
                onChange={(e) => setFormIngredientSummary(e.target.value)}
                placeholder="Nama bahan utama"
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            {/* Tombol Bersihkan & Tambah / Simpan Referensi */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleClearForm}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
              >
                <Eraser className="w-3.5 h-3.5 text-slate-500" />
                <span>{editingId ? 'Batal' : 'Bersihkan'}</span>
              </button>

              <button
                type="submit"
                disabled={!isFormValid || saving}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-[#009bb8] hover:bg-[#00859e] disabled:bg-[#7cc6d6] disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                <span>
                  {saving ? 'Menyimpan…' : editingId ? 'Simpan Perubahan' : 'Simpan'}
                </span>
              </button>
            </div>
          </form>
        </aside>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus template racikan?"
        message={
          <>
            <strong className="text-[#0f3d56]">{pendingDelete?.nama}</strong>{' '}
            ({pendingDelete?.kode}) akan dihapus permanen. Bila hanya ingin
            berhenti dipakai, pilih <strong>Nonaktifkan</strong>.
          </>
        }
        confirmLabel="Hapus"
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) handleDeleteItem(pendingDelete);
          setPendingDelete(null);
        }}
      />
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
