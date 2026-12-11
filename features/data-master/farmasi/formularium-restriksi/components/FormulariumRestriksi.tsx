'use client';

import React, { useCallback, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Eraser,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { Notice, type NoticeState } from '../../components/Notice';
import { RowActionMenu } from '../../components/RowActionMenu';
import { kelasMemuatUlang, useDebouncedValue, useRingkasanFarmasi, useServerList } from '../../components/useServerList';
import { fetchReferensi, pesanError, simpanReferensi, ubahStatusReferensi } from '../../services/farmasiApi';
import type { ReferensiFarmasi } from '@/types/domain/farmasi';
import { StatusBadge } from '../../components/StatusBadge';
import {
  DEFAULT_PAGE_SIZE,
  TablePagination,
} from '../../components/TablePagination';

export type FormulariumStatus = 'Aktif' | 'Nonaktif';

export interface FormulariumItem {
  id: string;
  code: string;
  name: string;
  description: string;
  status: FormulariumStatus;
  approvalRequired: boolean;
  scopeNote: string;
}

/** Rute menu Racikan (template racikan dikelola di sana, bukan di halaman ini). */
const RACIKAN_HREF = '/master-data-racikan';

function dariApi(r: ReferensiFarmasi): FormulariumItem {
  return {
    id: String(r.id),
    code: r.kode,
    name: r.nama,
    description: r.keterangan ?? '',
    status: r.status === 'aktif' ? 'Aktif' : 'Nonaktif',
    approvalRequired: r.approvalRequired,
    scopeNote: r.cakupan ?? '',
  };
}

const inputClass =
  'w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15';
const labelClass = 'block font-bold text-[#0f3d56] mb-1.5';

export default function MasterFormulariumRestriksi() {

  // Pencarian, Filter Status & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Semua' | FormulariumStatus>(
    'Semua',
  );
  const [pageSize, setPageSize] = useState<number>(DEFAULT_PAGE_SIZE);
  const [currentPage, setCurrentPage] = useState(1);

  // Form Panel Kanan (null = mode tambah)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formCode, setFormCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formStatus, setFormStatus] = useState<FormulariumStatus>('Aktif');
  const [formDescription, setFormDescription] = useState('');
  const [formApprovalRequired, setFormApprovalRequired] = useState(false);

  const kodeInputRef = useRef<HTMLInputElement | null>(null);

  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const [saving, setSaving] = useState(false);
  const q = useDebouncedValue(searchQuery);
  const statusApi = statusFilter === 'Semua' ? '' : statusFilter === 'Aktif' ? 'aktif' : 'nonaktif';
  const {
    items: paginatedItems,
    meta,
    loading,
    refreshing,
    version,
    reload,
  } = useServerList<FormulariumItem>(
    async () => {
      const res = await fetchReferensi('formularium', { q, status: statusApi, page: currentPage, limit: pageSize });
      return { ...res, data: res.data.map(dariApi) };
    },
    `${q}|${statusApi}|${currentPage}|${pageSize}`,
    (text) => setNotice({ type: 'error', text }),
  );
  const ringkasan = useRingkasanFarmasi(version);
  const activeCount = ringkasan?.referensi.formularium?.aktif ?? 0;

  const totalItems = meta.totalData;
  const safePage = Math.min(currentPage, Math.max(1, meta.lastPage));

  const isFormValid = formCode.trim() !== '' && formName.trim() !== '';

  const resetForm = () => {
    setEditingId(null);
    setFormCode('');
    setFormName('');
    setFormStatus('Aktif');
    setFormDescription('');
    setFormApprovalRequired(false);
  };

  const focusKode = () => {
    setTimeout(() => kodeInputRef.current?.focus(), 30);
  };

  const handleFocusAddForm = () => {
    resetForm();
    focusKode();
  };

  const handleStartEdit = (item: FormulariumItem) => {
    setEditingId(item.id);
    setFormCode(item.code);
    setFormName(item.name);
    setFormStatus(item.status);
    setFormDescription(item.description);
    setFormApprovalRequired(item.approvalRequired);
    focusKode();
  };

  const handleToggleStatus = async (target: FormulariumItem) => {
    try {
      const res = await ubahStatusReferensi(Number(target.id), target.status !== 'Aktif');
      setNotice({ type: 'success', text: res.message });
      reload();
    } catch (err) {
      setNotice({ type: 'error', text: pesanError(err, 'Gagal mengubah status.') });
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || saving) return;

    const isEdit = Boolean(editingId);
    setSaving(true);
    try {
      const res = await simpanReferensi(isEdit ? Number(editingId) : null, {
        jenis: 'formularium',
        kode: formCode.trim().toUpperCase().replace(/\s+/g, '-'),
        nama: formName.trim(),
        keterangan:
          formDescription.trim() || 'Aturan formularium atau restriksi obat klinik.',
        approvalRequired: formApprovalRequired,
        cakupan: formApprovalRequired
          ? 'Memerlukan persetujuan sebelum obat diproses'
          : 'Dapat diresepkan langsung sesuai kewenangan',
        aktif: formStatus === 'Aktif',
      });
      if (!isEdit) setCurrentPage(1);
      setNotice({ type: 'success', text: res.message });
      resetForm();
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
          GRID UTAMA 2 KOLOM: DAFTAR FORMULARIUM (KIRI) & FORM (KANAN)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4 items-start">
        {/* KOLOM KIRI: DAFTAR FORMULARIUM & RESTRIKSI */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          {/* Header Kartu Kiri */}
          <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
              Daftar Formularium &amp; Restriksi
            </h2>

            <div className="flex flex-wrap items-center gap-3 text-xs">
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

          {/* Info: Template racikan dikelola di menu Racikan */}
          <div className="px-5 py-2.5 border-b border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 bg-[#f2fafc]">
            <span>Template racikan dikelola terpisah di menu Racikan.</span>
            <Link
              href={RACIKAN_HREF}
              className="inline-flex items-center gap-1 font-bold text-[#008ba6] hover:text-[#007389] rounded"
            >
              <span>Kelola Template Racikan</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Bar Pencarian & Filter Status */}
          <div className="px-5 py-3.5 grid grid-cols-1 md:grid-cols-[1fr_1.45fr] gap-4 items-end text-xs">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                aria-label="Cari formularium"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari Kode, Nama, Deskripsi..."
                className="w-full pl-9 pr-3 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            <div>
              <label
                htmlFor="filter-formularium-status"
                className="block text-[11px] font-bold text-[#0f3d56] mb-1.5"
              >
                Status
              </label>
              <div className="relative">
                <select
                  id="filter-formularium-status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value as 'Semua' | FormulariumStatus);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-9 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="Semua">Semua status</option>
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Tabel Formularium */}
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
                    <td colSpan={5} className="py-12 px-5 text-center text-slate-400">
                      {loading ? 'Memuat data…' : 'Tidak ada formularium yang sesuai filter.'}
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => (
                    <tr
                      key={item.id}
                      className={`transition-colors ${
                        editingId === item.id
                          ? 'bg-[#edf7fc]'
                          : 'bg-white hover:bg-slate-50/80'
                      }`}
                    >
                      <td className="pl-5 pr-3 py-4 align-middle font-mono text-[11px] font-semibold text-slate-500 whitespace-nowrap">
                        {item.code}
                      </td>

                      <td className="px-3 py-4 align-middle font-bold text-[#0f3d56] whitespace-nowrap">
                        {item.name}
                      </td>

                      <td className="px-3 py-4 align-middle">
                        <p className="text-slate-500 leading-snug">
                          {item.description}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          <span className="font-bold text-[#0f3d56]">
                            Butuh persetujuan:
                          </span>{' '}
                          <span>{item.approvalRequired ? 'Ya' : 'Tidak'}</span>
                        </p>
                      </td>

                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        <StatusBadge status={item.status} />
                      </td>

                      <td className="pl-3 pr-5 py-4 align-middle text-right whitespace-nowrap">
                        <RowActionMenu
                          label={item.name}
                          actions={[
                            {
                              label: 'Edit',
                              icon: Pencil,
                              onSelect: () => handleStartEdit(item),
                            },
                            {
                              label:
                                item.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan',
                              icon: item.status === 'Aktif' ? EyeOff : Eye,
                              onSelect: () => handleToggleStatus(item),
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

          <TablePagination
            id="formularium"
            page={safePage}
            pageSize={pageSize}
            totalItems={totalItems}
            itemLabel="formularium"
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setCurrentPage(1);
            }}
          />
        </section>

        {/* KOLOM KANAN: PANEL TAMBAH / EDIT FORMULARIUM */}
        <aside className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200/70">
            <div>
              <h2 className="text-base font-extrabold text-[#0f3d56] leading-snug">
                {editingId ? 'Edit Formularium' : 'Tambah Formularium'}
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Data lokal · belum tersinkron
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                aria-label="Batalkan mode edit"
                className="w-7 h-7 rounded-lg border border-slate-200 hover:bg-slate-50 inline-flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <form onSubmit={handleSaveForm} className="pt-4 space-y-3.5 text-xs">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="formularium-kode" className={labelClass}>
                  Kode <span className="text-rose-500">*</span>
                </label>
                <input
                  ref={kodeInputRef}
                  id="formularium-kode"
                  type="text"
                  required
                  value={formCode}
                  onChange={(e) => setFormCode(e.target.value)}
                  placeholder="KODE-001"
                  className={`${inputClass} font-mono uppercase`}
                />
              </div>

              <div>
                <label htmlFor="formularium-nama" className={labelClass}>
                  Nama <span className="text-rose-500">*</span>
                </label>
                <input
                  id="formularium-nama"
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Nama formularium"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label htmlFor="formularium-status" className={labelClass}>
                Status
              </label>
              <div className="relative">
                <select
                  id="formularium-status"
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as FormulariumStatus)}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="formularium-deskripsi" className={labelClass}>
                Deskripsi
              </label>
              <textarea
                id="formularium-deskripsi"
                rows={3}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Keterangan atau aturan penggunaan..."
                className={`${inputClass} resize-y`}
              />
            </div>

            <label
              htmlFor="formularium-approval"
              className="flex items-start gap-2.5 rounded-xl border border-[#bfe6ee]/80 bg-[#e6f6f9]/40 p-3 cursor-pointer select-none"
            >
              <input
                id="formularium-approval"
                type="checkbox"
                checked={formApprovalRequired}
                onChange={(e) => setFormApprovalRequired(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded border-slate-300 accent-[#009bb8]"
              />
              <span>
                <span className="block text-xs font-bold text-[#0f3d56]">
                  Memerlukan persetujuan
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Wajib mendapat persetujuan sebelum obat atau resep diproses.
                </span>
              </span>
            </label>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={resetForm}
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
                <span>{saving ? 'Menyimpan…' : editingId ? 'Simpan Perubahan' : 'Simpan'}</span>
              </button>
            </div>
          </form>
        </aside>
      </div>
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}
