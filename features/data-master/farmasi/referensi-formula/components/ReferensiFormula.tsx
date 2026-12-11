'use client';

import React, { useCallback, useMemo, useState } from 'react';
import {
  Box,
  ClipboardList,
  Eye,
  EyeOff,
  FlaskConical,
  Layers,
  Pencil,
  Pill,
  Plus,
  Route,
  Ruler,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Modal } from '../../components/Modal';
import { Notice, type NoticeState } from '../../components/Notice';
import { RowActionMenu } from '../../components/RowActionMenu';
import { kelasMemuatUlang, useDebouncedValue, useRingkasanFarmasi, useServerList } from '../../components/useServerList';
import { fetchReferensi, hapusReferensi, pesanError, simpanReferensi, ubahStatusReferensi } from '../../services/farmasiApi';
import type { ReferensiFarmasi as ReferensiFarmasiApi } from '@/types/domain/farmasi';
import { StatusBadge } from '../../components/StatusBadge';
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
} from '../../components/TablePagination';

export type ReferensiFarmasiCategoryKey =
  | 'bahan_aktif'
  | 'bentuk_sediaan'
  | 'signa'
  | 'rute_pemberian'
  | 'satuan'
  | 'golongan_obat'
  | 'kategori_produk'
  | 'subkategori_produk';

export type ReferensiStatusKey = 'aktif' | 'nonaktif';

export interface ReferensiFarmasiItem {
  id: string;
  category: ReferensiFarmasiCategoryKey;
  kode: string;
  nama: string;
  sumberKeterangan: string;
  status: ReferensiStatusKey;
}

interface CategoryMeta {
  key: ReferensiFarmasiCategoryKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBoxClass: string;
  badgeClass: string;
}

const PHARMACY_CATEGORIES: CategoryMeta[] = [
  {
    key: 'bahan_aktif',
    label: 'Bahan Aktif',
    icon: FlaskConical,
    iconBoxClass: 'bg-blue-100/80 text-blue-600',
    badgeClass: 'bg-blue-100/90 text-blue-700',
  },
  {
    key: 'bentuk_sediaan',
    label: 'Bentuk Sediaan',
    icon: Pill,
    iconBoxClass: 'bg-purple-50 text-purple-600',
    badgeClass: 'bg-purple-50 text-purple-700',
  },
  {
    key: 'signa',
    label: 'Signa',
    icon: ClipboardList,
    iconBoxClass: 'bg-sky-50 text-sky-600',
    badgeClass: 'bg-sky-50 text-sky-700',
  },
  {
    key: 'rute_pemberian',
    label: 'Rute Pemberian',
    icon: Route,
    iconBoxClass: 'bg-emerald-50 text-emerald-600',
    badgeClass: 'bg-emerald-50 text-emerald-700',
  },
  {
    key: 'satuan',
    label: 'Satuan',
    icon: Ruler,
    iconBoxClass: 'bg-amber-50 text-amber-600',
    badgeClass: 'bg-amber-50 text-amber-700',
  },
  {
    key: 'golongan_obat',
    label: 'Golongan Obat',
    icon: ShieldCheck,
    iconBoxClass: 'bg-rose-50 text-rose-600',
    badgeClass: 'bg-rose-50 text-rose-700',
  },
  {
    key: 'kategori_produk',
    label: 'Kategori Produk',
    icon: Box,
    iconBoxClass: 'bg-teal-50 text-teal-600',
    badgeClass: 'bg-teal-50 text-teal-700',
  },
  {
    key: 'subkategori_produk',
    label: 'Subkategori Produk',
    icon: Layers,
    iconBoxClass: 'bg-indigo-50 text-indigo-600',
    badgeClass: 'bg-indigo-50 text-indigo-700',
  },
];

function dariApi(r: ReferensiFarmasiApi): ReferensiFarmasiItem {
  return {
    id: String(r.id),
    category: r.jenis as ReferensiFarmasiCategoryKey,
    kode: r.kode,
    nama: r.nama,
    sumberKeterangan: r.keterangan ?? '',
    status: r.status,
  };
}

function formatNumberId(num: number): string {
  return num.toLocaleString('id-ID');
}


export default function ReferensiFarmasi() {
  const [activeCategory, setActiveCategory] =
    useState<ReferensiFarmasiCategoryKey>('bahan_aktif');

  // Search & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Modal Tambah/Edit & Konfirmasi Hapus
  const [pendingDelete, setPendingDelete] =
    useState<ReferensiFarmasiItem | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReferensiFarmasiItem | null>(
    null,
  );

  // Form Modal State
  const [formCategory, setFormCategory] =
    useState<ReferensiFarmasiCategoryKey>('bahan_aktif');
  const [formKode, setFormKode] = useState('');
  const [formNama, setFormNama] = useState('');
  const [formSumber, setFormSumber] = useState('');


  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const [saving, setSaving] = useState(false);
  const q = useDebouncedValue(searchQuery);
  const {
    items: paginatedItems,
    meta,
    loading,
    refreshing,
    version,
    reload,
  } = useServerList<ReferensiFarmasiItem>(
    async () => {
      const res = await fetchReferensi(activeCategory, { q, page: currentPage, limit: pageSize });
      return { ...res, data: res.data.map(dariApi) };
    },
    `${activeCategory}|${q}|${currentPage}|${pageSize}`,
    (text) => setNotice({ type: 'error', text }),
  );
  const ringkasan = useRingkasanFarmasi(version);

  // Jumlah nyata per kategori (dari server) untuk badge 8 kartu kategori
  const categoryCounts = useMemo(() => {
    const map = {} as Record<ReferensiFarmasiCategoryKey, number>;
    for (const cat of PHARMACY_CATEGORIES) {
      map[cat.key] = ringkasan?.referensi[cat.key]?.total ?? 0;
    }
    return map;
  }, [ringkasan]);

  const currentCategoryMeta = useMemo(
    () =>
      PHARMACY_CATEGORIES.find((c) => c.key === activeCategory) ??
      PHARMACY_CATEGORIES[0],
    [activeCategory],
  );

  const effectiveTotalCount = meta.totalData;
  const safePage = Math.min(currentPage, Math.max(1, meta.lastPage));

  const handleSelectCategory = (key: ReferensiFarmasiCategoryKey) => {
    setActiveCategory(key);
    setSearchQuery('');
    setCurrentPage(1);
  };

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setFormCategory(activeCategory);
    setFormKode('');
    setFormNama('');
    setFormSumber('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: ReferensiFarmasiItem) => {
    setEditingItem(item);
    setFormCategory(item.category);
    setFormKode(item.kode);
    setFormNama(item.nama);
    setFormSumber(item.sumberKeterangan);
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (target: ReferensiFarmasiItem) => {
    try {
      const res = await ubahStatusReferensi(Number(target.id), target.status !== 'aktif');
      setNotice({ type: 'success', text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal mengubah status.') });
    }
  };

  const handleDeleteItem = async (target: ReferensiFarmasiItem) => {
    try {
      const res = await hapusReferensi(Number(target.id));
      setNotice({ type: 'success', text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal menghapus data.') });
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formKode.trim() || !formNama.trim() || saving) return;

    const label =
      PHARMACY_CATEGORIES.find((c) => c.key === formCategory)?.label ?? 'Farmasi';
    setSaving(true);
    try {
      const res = await simpanReferensi(editingItem ? Number(editingItem.id) : null, {
        jenis: formCategory,
        kode: formKode.trim(),
        nama: formNama.trim(),
        keterangan: formSumber.trim() || `Referensi ${label} lokal fasilitas.`,
      });
      setNotice({ type: 'success', text: res.message });
      setIsModalOpen(false);
      if (!editingItem && formCategory !== activeCategory) {
        setActiveCategory(formCategory);
        setSearchQuery('');
      }
      if (!editingItem) setCurrentPage(1);
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal menyimpan referensi.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          1. KARTU HEADER & 8 KARTU KATEGORI REFERENSI KANONIS
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Judul & Deskripsi */}
        <div className="px-5 py-4 border-b border-slate-200/80">
          <p className="text-xs font-semibold text-slate-500">
            Referensi Kanonis
          </p>
          <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56] mt-0.5">
            Kategori Referensi
          </h2>
        </div>

        {/* Grid 4x2 Kartu Kategori */}
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PHARMACY_CATEGORIES.map((cat) => {
            const IconComponent = cat.icon;
            const isActive = activeCategory === cat.key;
            const count = categoryCounts[cat.key] ?? 0;

            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => handleSelectCategory(cat.key)}
                className={`w-full rounded-xl border px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-all cursor-pointer ${
                  isActive
                    ? 'bg-[#edf7fc] border-[#009bb8] shadow-[0_1px_2px_rgba(0,155,184,0.08)]'
                    : 'bg-white border-slate-200/90 hover:bg-slate-50/80 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${cat.iconBoxClass}`}
                  >
                    <IconComponent className="w-4 h-4" />
                  </div>

                  <span
                    className={`text-xs sm:text-[13px] truncate ${
                      isActive
                        ? 'font-extrabold text-[#008ba6]'
                        : 'font-bold text-[#0f3d56]'
                    }`}
                  >
                    {cat.label}
                  </span>
                </div>

                <span
                  className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0 ${cat.badgeClass}`}
                >
                  {formatNumberId(count)}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* =====================================================================
          2. KARTU TABEL DAFTAR REFERENSI KATEGORI AKTIF
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Toolbar Header Kategori Aktif & Search */}
        <div className="px-5 pt-4 pb-3.5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
                {currentCategoryMeta.label}
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                {formatNumberId(effectiveTotalCount)} hasil
              </span>
            </div>

            <button
              type="button"
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label={`Cari ${currentCategoryMeta.label}`}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={`Cari ${currentCategoryMeta.label}...`}
              className="w-full pl-10 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
          </div>
        </div>

        {/* Tabel Referensi dengan Garis Pemisah Kolom */}
        <div className="px-5 pb-4">
          <div className="overflow-x-auto rounded-lg border border-slate-200/80">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="px-4 py-3.5 w-[15%]">Kode</th>
                  <th className="px-4 py-3.5 w-[24%]">Nama Referensi</th>
                  <th className="px-4 py-3.5">Sumber / Keterangan</th>
                  <th className="px-4 py-3.5 w-[105px]">Status</th>
                  <th className="px-4 py-3.5 w-[76px] text-center">Aksi</th>
                </tr>
              </thead>

              <tbody aria-busy={refreshing} className={`divide-y divide-slate-200/70 text-xs${kelasMemuatUlang(refreshing)}`}>
                {loading || paginatedItems.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-12 px-4 text-center text-slate-400"
                    >
                      {loading ? (
                        'Memuat data referensi…'
                      ) : (
                        <>
                          Belum ada data referensi pada kategori{' '}
                          <strong className="text-slate-600">
                            {currentCategoryMeta.label}
                          </strong>
                          .
                        </>
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => {

                    return (
                      <tr
                        key={item.id}
                        className="bg-white hover:bg-slate-50/80 transition-colors"
                      >
                        {/* Kode */}
                        <td className="px-4 py-4 align-middle font-mono text-xs text-slate-500 whitespace-nowrap">
                          {item.kode}
                        </td>

                        {/* Nama Referensi */}
                        <td className="px-4 py-4 align-middle font-bold text-[#0f3d56] leading-relaxed break-words">
                          {item.nama}
                        </td>

                        {/* Sumber / Keterangan */}
                        <td className="px-4 py-4 align-middle text-[#0f3d56]/90 leading-relaxed">
                          {item.sumberKeterangan}
                        </td>

                        {/* Status */}
                        <td className="px-4 py-4 align-middle whitespace-nowrap">
                          <StatusBadge status={item.status} />
                        </td>

                        {/* Aksi */}
                        <td className="px-4 py-4 align-middle text-center whitespace-nowrap">
                          <RowActionMenu
                            label={item.nama}
                            actions={[
                              {
                                label: 'Edit',
                                icon: Pencil,
                                onSelect: () => handleOpenEditModal(item),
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
        </div>

        {/* Footer Pagination */}
        <TablePagination
          id="referensi-farmasi"
          page={safePage}
          pageSize={pageSize}
          totalItems={effectiveTotalCount}
          itemLabel="referensi"
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      </section>

      {/* =====================================================================
          3. MODAL TAMBAH / EDIT REFERENSI FARMASI
         ===================================================================== */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        eyebrow="Referensi kanonis farmasi"
        title={editingItem ? 'Edit Referensi' : 'Tambah Referensi'}
      >
        <form
              onSubmit={handleSaveModal}
              className="p-5 space-y-3.5 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ref-farmasi-kategori" className="block font-bold text-[#0f3d56] mb-1.5">
                    Kategori Referensi
                  </label>
                  <select
                    id="ref-farmasi-kategori"
                    value={formCategory}
                    disabled={editingItem !== null}
                    title={editingItem ? 'Kategori tidak dapat diubah setelah disimpan' : undefined}
                    onChange={(e) =>
                      setFormCategory(
                        e.target.value as ReferensiFarmasiCategoryKey,
                      )
                    }
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                  >
                    {PHARMACY_CATEGORIES.map((cat) => (
                      <option key={cat.key} value={cat.key}>
                        {cat.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ref-farmasi-kode" className="block font-bold text-[#0f3d56] mb-1.5">
                    Kode Referensi / KFA <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="ref-farmasi-kode"
                    data-autofocus
                    type="text"
                    required
                    value={formKode}
                    onChange={(e) => setFormKode(e.target.value)}
                    placeholder="Contoh: 91001500"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs font-mono text-slate-700 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ref-farmasi-nama" className="block font-bold text-[#0f3d56] mb-1.5">
                  Nama Referensi <span className="text-rose-500">*</span>
                </label>
                <input
                  id="ref-farmasi-nama"
                  type="text"
                  required
                  value={formNama}
                  onChange={(e) => setFormNama(e.target.value)}
                  placeholder="Nama bahan aktif, bentuk sediaan, signa, atau satuan..."
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
              </div>

              <div>
                <label htmlFor="ref-farmasi-sumber" className="block font-bold text-[#0f3d56] mb-1.5">
                  Sumber / Keterangan
                </label>
                <textarea
                  id="ref-farmasi-sumber"
                  rows={2}
                  value={formSumber}
                  onChange={(e) => setFormSumber(e.target.value)}
                  placeholder="Sumber: KFA Browser SATUSEHAT atau keterangan internal..."
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {saving ? 'Menyimpan…' : editingItem ? 'Simpan Perubahan' : 'Simpan'}
                </button>
              </div>
            </form>
      </Modal>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Hapus referensi?"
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