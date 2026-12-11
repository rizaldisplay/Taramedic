'use client';

import React, { useCallback, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  Factory,
  Globe,
  Link2,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  SquarePen,
  X,
} from 'lucide-react';
import { Modal } from '../../components/Modal';
import { Notice, type NoticeState } from '../../components/Notice';
import { kelasMemuatUlang, useDebouncedValue, useServerList } from '../../components/useServerList';
import { fetchProdusen, pesanError, simpanProdusen } from '../../services/farmasiApi';
import type { Produsen } from '@/types/domain/farmasi';
import { StatusBadge } from '../../components/StatusBadge';
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
} from '../../components/TablePagination';

export type ProdusenStatus = 'Aktif' | 'Nonaktif';

export interface ProdusenFarmasiItem {
  id: string;
  kode: string;
  nama: string;
  perusahaanTerkaitKode: string;
  perusahaanTerkaitNama: string;
  negaraAsal: string;
  nomorTelepon: string;
  email: string;
  alamat: string;
  keterangan: string;
  status: ProdusenStatus;
}

/** Bentuk respons API -> bentuk baris tampilan. */
function dariApi(p: Produsen): ProdusenFarmasiItem {
  return {
    id: String(p.id),
    kode: p.kode,
    nama: p.nama,
    perusahaanTerkaitKode: p.pemasokKode ?? '',
    perusahaanTerkaitNama: p.pemasokNama ?? '',
    negaraAsal: p.negaraAsal ?? '',
    nomorTelepon: p.telepon ?? '',
    email: p.email ?? '',
    alamat: p.alamat ?? '',
    keterangan: p.keterangan ?? '',
    status: p.status,
  };
}

// Pemasok dikelola di modul Pembelian (belum ada API); sementara daftar tetap.
const PEMASOK_OPTIONS = [
  { value: '', label: 'Tidak ditautkan' },
  {
    value: 'SUP-000033',
    label: 'SUP-000033 · PT. Alkesindo Farma Tara',
    companyName: 'PT. Alkesindo Farma Tara',
  },
  {
    value: 'SUP-000034',
    label: 'SUP-000034 · PT. Kimia Farma Trading',
    companyName: 'PT. Kimia Farma Trading',
  },
  {
    value: 'SUP-000035',
    label: 'SUP-000035 · PT. Anugrah Argon Medica',
    companyName: 'PT. Anugrah Argon Medica',
  },
];

export default function MasterProdusenFarmasi() {
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Filter & Pagination State (server-side)
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | ProdusenStatus>(
    'Semua',
  );
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [currentPage, setCurrentPage] = useState(1);
  const q = useDebouncedValue(searchQuery);

  const statusApi =
    statusFilter === 'Semua' ? '' : statusFilter === 'Aktif' ? 'aktif' : 'nonaktif';
  const {
    items: produsenList,
    meta,
    loading,
    refreshing,
    reload,
  } = useServerList<ProdusenFarmasiItem>(
    async () => {
      const res = await fetchProdusen({ q, status: statusApi, page: currentPage, limit: pageSize });
      return { ...res, data: res.data.map(dariApi) };
    },
    `${q}|${statusApi}|${currentPage}|${pageSize}`,
    (text) => setNotice({ type: 'error', text }),
  );

  // Modal State (Tambah & Ubah Master Produsen)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProdusen, setEditingProdusen] =
    useState<ProdusenFarmasiItem | null>(null);
  const [saving, setSaving] = useState(false);

  // Form State
  const [formNama, setFormNama] = useState('');
  const [formNegaraAsal, setFormNegaraAsal] = useState('Indonesia');
  const [formNomorTelepon, setFormNomorTelepon] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formAlamat, setFormAlamat] = useState('');
  const [formSupplierCode, setFormSupplierCode] = useState('');
  const [formKeterangan, setFormKeterangan] = useState('');
  const [formStatusAktif, setFormStatusAktif] = useState(true);

  // Detail tetap tampil walau baris pindah halaman (disimpan terpisah dari daftar).
  const [selectedSnapshot, setSelectedSnapshot] =
    useState<ProdusenFarmasiItem | null>(null);
  const selectedProdusen = useMemo(
    () => produsenList.find((item) => item.id === selectedId) ?? (selectedSnapshot?.id === selectedId ? selectedSnapshot : null),
    [produsenList, selectedId, selectedSnapshot],
  );
  const pilih = (item: ProdusenFarmasiItem) => {
    setSelectedId(item.id);
    setSelectedSnapshot(item);
  };

  const totalCount = meta.totalData;
  const safePage = Math.min(currentPage, Math.max(1, meta.lastPage));
  const paginatedProdusen = produsenList;

  const openCreateModal = () => {
    setEditingProdusen(null);
    setFormNama('');
    setFormNegaraAsal('Indonesia');
    setFormNomorTelepon('');
    setFormEmail('');
    setFormAlamat('');
    setFormSupplierCode('');
    setFormKeterangan('');
    setFormStatusAktif(true);
    setIsModalOpen(true);
  };

  const openEditModal = (item: ProdusenFarmasiItem) => {
    setEditingProdusen(item);
    setFormNama(item.nama);
    setFormNegaraAsal(item.negaraAsal || 'Indonesia');
    setFormNomorTelepon(item.nomorTelepon);
    setFormEmail(item.email);
    setFormAlamat(item.alamat);
    setFormSupplierCode(item.perusahaanTerkaitKode);
    setFormKeterangan(item.keterangan);
    setFormStatusAktif(item.status === 'Aktif');
    setIsModalOpen(true);
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNama.trim() || saving) return;

    const matchedSupplier = PEMASOK_OPTIONS.find(
      (opt) => opt.value === formSupplierCode,
    );

    setSaving(true);
    try {
      const res = await simpanProdusen(editingProdusen ? Number(editingProdusen.id) : null, {
        nama: formNama.trim(),
        negaraAsal: formNegaraAsal.trim() || 'Indonesia',
        telepon: formNomorTelepon.trim() || null,
        email: formEmail.trim() || null,
        alamat: formAlamat.trim() || null,
        pemasokKode: formSupplierCode || null,
        pemasokNama: matchedSupplier?.companyName ?? null,
        keterangan: formKeterangan.trim() || null,
        ...(editingProdusen ? { aktif: formStatusAktif } : {}),
      });
      pilih(dariApi(res.data));
      setIsModalOpen(false);
      setNotice({ type: 'success', text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal menyimpan produsen.') });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          HEADER HALAMAN: MASTER PRODUSEN LOKAL
         ===================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200/90 px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.02)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#edf7fc] border border-[#bfe6ee] text-[10px] font-bold text-[#008ba6]">
            Master Produsen Lokal
          </span>
          <h2 className="text-base font-extrabold text-[#0f3d56] tracking-tight mt-1">
            Daftar Produsen
          </h2>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Produsen terhubung langsung ke produk; pemasok tetap dikelola
            terpisah di Pembelian.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Tombol Utama: + Tambah */}
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white text-xs font-bold shadow-[0_1px_2px_rgba(15,23,42,0.06)] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>

          {/* Filter Status Produsen Aktif */}
          <div className="relative">
            <select
              aria-label="Filter status produsen"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'Semua' | ProdusenStatus);
                setCurrentPage(1);
              }}
              className="appearance-none bg-white border border-slate-200/90 rounded-lg pl-3 pr-8 py-2 text-xs font-bold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
            >
              <option value="Semua">Semua status</option>
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Tombol Muat Ulang */}
          <button
            type="button"
            onClick={reload}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>Muat Ulang</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          SPLIT LAYOUT 2 KOLOM: TABEL PRODUSEN (KIRI) & PANEL DETAIL (KANAN)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* KOLOM KIRI (8/12): SEARCH + TABEL PRODUSEN + PAGINATION */}
        <section className="xl:col-span-8 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.02)] overflow-hidden">
          {/* Bar Pencarian */}
          <div className="p-4 border-b border-slate-100">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Cari produsen"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari Kode, Nama, atau Perusahaan Terkait"
                className="w-full pl-10 pr-8 py-2 bg-white border border-slate-200/90 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setCurrentPage(1);
                  }}
                  aria-label="Hapus pencarian produsen"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Tabel Daftar Produsen */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="pl-5 pr-3 py-3">PRODUSEN</th>
                  <th className="px-3 py-3">PERUSAHAAN TERKAIT</th>
                  <th className="px-3 py-3">ASAL</th>
                  <th className="pl-3 pr-5 py-3">STATUS</th>
                </tr>
              </thead>

              <tbody aria-busy={refreshing} className={`divide-y divide-slate-200/75 text-xs${kelasMemuatUlang(refreshing)}`}>
                {loading || paginatedProdusen.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-12 px-6 text-center text-slate-400"
                    >
                      {loading
                        ? 'Memuat data produsen…'
                        : 'Tidak ada produsen farmasi yang sesuai dengan kriteria pencarian.'}
                    </td>
                  </tr>
                ) : (
                  paginatedProdusen.map((item) => {
                    const isSelected = item.id === selectedId;
                    return (
                      <tr
                        key={item.id}
                        onClick={() => pilih(item)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            pilih(item);
                          }
                        }}
                        tabIndex={0}
                        aria-label={`Lihat detail ${item.nama}`}
                        className={`transition-colors cursor-pointer focus:outline-none focus-visible:bg-[#e6f6f9] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#009bb8]/60 ${
                          isSelected
                            ? 'bg-[#f2fafc]'
                            : 'bg-white hover:bg-slate-50/80'
                        }`}
                      >
                        {/* Produsen */}
                        <td className="pl-5 pr-3 py-3.5 align-middle">
                          <p className="font-extrabold text-[#0f3d56] leading-snug">
                            {item.nama}
                          </p>
                          <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                            {item.kode}
                          </p>
                        </td>

                        {/* Perusahaan Terkait */}
                        <td className="px-3 py-3.5 align-middle">
                          {item.perusahaanTerkaitNama ? (
                            <>
                              <p className="font-semibold text-slate-700 leading-snug">
                                {item.perusahaanTerkaitNama}
                              </p>
                              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                                {item.perusahaanTerkaitKode}
                              </p>
                            </>
                          ) : (
                            <span className="text-slate-400">
                              Tidak ditautkan
                            </span>
                          )}
                        </td>

                        {/* Asal */}
                        <td className="px-3 py-3.5 align-middle text-slate-600 whitespace-nowrap">
                          {item.negaraAsal || '-'}
                        </td>

                        {/* Status */}
                        <td className="pl-3 pr-5 py-3.5 align-middle whitespace-nowrap">
                          <StatusBadge status={item.status} />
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
            id="produsen"
            page={safePage}
            pageSize={pageSize}
            totalItems={totalCount}
            itemLabel="produsen"
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </section>

        {/* KOLOM KANAN (4/12): PANEL DETAIL PRODUSEN / EMPTY STATE */}
        <aside className="xl:col-span-4 bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.02)] p-5 min-h-[260px] flex flex-col justify-center">
          {!selectedProdusen ? (
            <div className="py-10 px-4 text-center flex flex-col items-center justify-center">
              <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-200/80 text-slate-400 flex items-center justify-center mb-3">
                <Factory className="w-5 h-5" />
              </div>
              <p className="text-xs font-extrabold text-[#0f3d56]">
                Pilih produsen
              </p>
              <p className="text-[11px] text-slate-400 mt-1 max-w-[230px] leading-relaxed">
                Detail perusahaan dan status akan tampil di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-4 text-xs">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[10px] font-mono font-bold text-[#008ba6]">
                    {selectedProdusen.kode}
                  </span>
                  <h2 className="text-base font-extrabold text-[#0f3d56] mt-0.5">
                    {selectedProdusen.nama}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={() => openEditModal(selectedProdusen)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0f3d56] cursor-pointer shrink-0"
                >
                  <SquarePen className="w-3.5 h-3.5 text-slate-500" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-2.5">
                  <Globe className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Negara Asal
                    </p>
                    <p className="font-bold text-[#0f3d56] mt-0.5">
                      {selectedProdusen.negaraAsal || '-'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Link2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Perusahaan yang Juga Pemasok
                    </p>
                    {selectedProdusen.perusahaanTerkaitNama ? (
                      <p className="font-bold text-[#0f3d56] mt-0.5">
                        {selectedProdusen.perusahaanTerkaitKode} &middot;{' '}
                        {selectedProdusen.perusahaanTerkaitNama}
                      </p>
                    ) : (
                      <p className="text-slate-400 mt-0.5">Tidak ditautkan</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Nomor Telepon
                    </p>
                    <p className="font-medium text-slate-700 mt-0.5">
                      {selectedProdusen.nomorTelepon || '-'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Email
                    </p>
                    <p className="font-medium text-slate-700 mt-0.5">
                      {selectedProdusen.email || '-'}
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Alamat
                    </p>
                    <p className="font-medium text-slate-700 mt-0.5 leading-relaxed">
                      {selectedProdusen.alamat || '-'}
                    </p>
                  </div>
                </div>

                {selectedProdusen.keterangan && (
                  <div className="rounded-lg bg-slate-50/80 border border-slate-200/70 p-3">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      Keterangan
                    </p>
                    <p className="text-slate-600 mt-1 leading-relaxed">
                      {selectedProdusen.keterangan}
                    </p>
                  </div>
                )}

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-400">
                    Status Master
                  </span>
                  <StatusBadge status={selectedProdusen.status} />
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* =====================================================================
          MODAL TENGAH: TAMBAH PRODUSEN & UBAH MASTER PRODUSEN
         ===================================================================== */}
      <Modal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        eyebrow="Master Produsen"
        title={editingProdusen ? 'Edit Produsen' : 'Tambah Produsen'}
      >
        <form
              onSubmit={handleSaveForm}
              className="flex-1 flex flex-col min-h-0 text-xs"
            >
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
                <div>
                  <label htmlFor="produsen-nama" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                    Nama produsen <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="produsen-nama"
                    data-autofocus
                    type="text"
                    required
                    value={formNama}
                    onChange={(e) => setFormNama(e.target.value)}
                    placeholder="Contoh: PT Kalbe Farma Tbk"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="produsen-negara" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                      Negara asal
                    </label>
                    <input
                      id="produsen-negara"
                      type="text"
                      value={formNegaraAsal}
                      onChange={(e) => setFormNegaraAsal(e.target.value)}
                      placeholder="Indonesia"
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                    />
                  </div>

                  <div>
                    <label htmlFor="produsen-telepon" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                      Nomor telepon
                    </label>
                    <input
                      id="produsen-telepon"
                      type="tel"
                      value={formNomorTelepon}
                      onChange={(e) => setFormNomorTelepon(e.target.value)}
                      placeholder="021-..."
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="produsen-email" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                    Email
                  </label>
                  <input
                    id="produsen-email"
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="kontak@produsen.co.id"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
                  />
                </div>

                <div>
                  <label htmlFor="produsen-alamat" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                    Alamat
                  </label>
                  <textarea
                    id="produsen-alamat"
                    rows={2}
                    value={formAlamat}
                    onChange={(e) => setFormAlamat(e.target.value)}
                    placeholder="Alamat pabrik atau kantor pusat"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15 resize-y"
                  />
                </div>

                <div>
                  <label htmlFor="produsen-pemasok" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                    Perusahaan yang juga menjadi pemasok
                  </label>
                  <div className="relative">
                    <select
                      id="produsen-pemasok"
                      value={formSupplierCode}
                      onChange={(e) => setFormSupplierCode(e.target.value)}
                      className="w-full appearance-none border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-medium text-[#0f3d56] bg-white focus:outline-none focus:border-[#009bb8]"
                    >
                      {PEMASOK_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label htmlFor="produsen-keterangan" className="block text-[11px] font-bold text-[#0f3d56] mb-1">
                    Keterangan
                  </label>
                  <textarea
                    id="produsen-keterangan"
                    rows={2}
                    value={formKeterangan}
                    onChange={(e) => setFormKeterangan(e.target.value)}
                    placeholder="Catatan hubungan produsen dengan klinik"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-[#0f3d56] placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15 resize-y"
                  />
                </div>

                {/* Checkbox Status Aktif saat mode Ubah Master Produsen */}
                {editingProdusen && (
                  <label className="inline-flex items-center gap-2 pt-1 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formStatusAktif}
                      onChange={(e) => setFormStatusAktif(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 accent-[#009bb8]"
                    />
                    <span className="text-xs font-bold text-[#0f3d56]">
                      Status aktif
                    </span>
                  </label>
                )}
              </div>

              {/* Footer Modal Form */}
              <div className="px-5 py-3.5 border-t border-slate-100 bg-white flex items-center justify-end gap-2">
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
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-bold shadow-[0_1px_2px_rgba(15,23,42,0.06)] cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{saving ? 'Menyimpan…' : editingProdusen ? 'Simpan Perubahan' : 'Simpan'}</span>
                </button>
              </div>
            </form>
      </Modal>
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}