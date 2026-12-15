'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  MoreVertical,
  Search,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserX,
  X,
} from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { isSuperadmin, type Role } from '@/types/role';
import type { OpsiPengguna, Pengguna } from '@/types/domain/pengguna';
import { Notice, type NoticeState } from '@/features/data-master/farmasi/components/Notice';
import { useDebouncedValue, useServerList } from '@/features/data-master/farmasi/components/useServerList';
import {
  aturAksesPengguna,
  fetchOpsiPengguna,
  fetchPengguna,
  pesanError,
  ubahStatusPengguna,
} from '../services/penggunaApi';

export type StaffAccountStatusKey = 'aktif' | 'nonaktif';

/** Peran sistem = enum Role (8 peran), sama dengan backend UserRole. */
export type StaffRoleKey = `${Role}`;

export interface StaffAccountItem {
  id: number;
  initials: string;
  namaPegawai: string;
  usernameEmail: string;
  profesi: string;
  jabatan?: string;
  unitKerja?: string;
  unitKerjaId?: number;
  /** Nilai peran (dikirim ke API). */
  role: StaffRoleKey;
  /** Label peran untuk tampilan. */
  roleLabel: string;
  status: StaffAccountStatusKey;
  akunSendiri: boolean;
}

/** Inisial dari dua kata pertama nama (termasuk gelar depan, mis. "dr. Altharrazka" -> DA). */
const inisial = (nama: string) =>
  nama
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((k) => k.replace(/[^\p{L}\p{N}]/gu, '').charAt(0))
    .join('')
    .toUpperCase() || '?';

const keItem = (p: Pengguna): StaffAccountItem => ({
  id: p.id,
  initials: inisial(p.nama),
  namaPegawai: p.nama,
  usernameEmail: p.email || p.username,
  profesi: p.profesi ?? '',
  jabatan: p.jabatan ?? undefined,
  unitKerja: p.unitKerja?.nama,
  unitKerjaId: p.unitKerja?.id,
  role: p.role,
  roleLabel: p.roleLabel,
  status: p.status,
  akunSendiri: p.akunSendiri,
});

export default function DaftarAkunStaf({
  onUpdateAccount,
}: {
  onUpdateAccount?: (account: StaffAccountItem) => void;
}) {
  // Hanya admin yang boleh menetapkan peran (backend tetap memeriksa ulang setiap aksi).
  const isSuperAdmin = useAppSelector((s) => isSuperadmin(s.auth.user?.roles));
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const tutupNotice = useCallback(() => setNotice(null), []);
  const tampilkanError = useCallback((text: string) => setNotice({ type: 'error', text }), []);

  // Pencarian, Filter Status & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | StaffAccountStatusKey
  >('aktif');
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const q = useDebouncedValue(searchQuery.trim());

  const daftar = useServerList(
    () =>
      fetchPengguna({
        q,
        status: statusFilter === 'ALL' ? 'semua' : statusFilter,
        page: currentPage,
        limit: pageSize,
      }),
    `${q}|${statusFilter}|${currentPage}|${pageSize}`,
    tampilkanError,
  );
  const accounts = useMemo(() => daftar.items.map(keItem), [daftar.items]);

  // Opsi peran & unit kerja (master Unit/Poli aktif)
  const [opsi, setOpsi] = useState<OpsiPengguna>({ role: [], unitKerja: [] });
  useEffect(() => {
    let batal = false;
    fetchOpsiPengguna()
      .then((o) => !batal && setOpsi(o))
      .catch(() => undefined); // daftar sudah menampilkan error akses bila ada
    return () => {
      batal = true;
    };
  }, []);

  // Dropdown Aksi Baris & Modal Penetapan Peran / Penempatan
  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [editingAccount, setEditingAccount] = useState<StaffAccountItem | null>(
    null,
  );
  const [saving, setSaving] = useState(false);

  // Tutup dropdown aksi saat klik di luar
  useEffect(() => {
    if (!openMenuId) return;
    const handleOutsideClick = () => setOpenMenuId(null);
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, [openMenuId]);

  // Pagination dari server
  const totalItems = daftar.meta.totalData;
  const totalPages = Math.max(1, daftar.meta.lastPage);
  const safePage = Math.min(currentPage, totalPages);
  const paginatedAccounts = accounts;

  const startNumber = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endNumber = Math.min(safePage * pageSize, totalItems);

  // Halaman terakhir bisa kosong setelah akun dinonaktifkan: mundur ke halaman yang ada.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron dengan meta dari server
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [currentPage, totalPages]);

  const unitOptions = useMemo(() => {
    const list = [...opsi.unitKerja];
    // Unit yang sudah terpasang tetap tampil walau kini nonaktif.
    if (editingAccount?.unitKerjaId && !list.some((u) => u.id === editingAccount.unitKerjaId)) {
      list.push({ id: editingAccount.unitKerjaId, nama: editingAccount.unitKerja ?? `Unit #${editingAccount.unitKerjaId}` });
    }
    return list;
  }, [opsi.unitKerja, editingAccount]);

  const roleOptions = opsi.role.length
    ? opsi.role
    : editingAccount
      ? [{ value: editingAccount.role, label: editingAccount.roleLabel }]
      : [];

  const handleToggleAccountStatus = async (target: StaffAccountItem) => {
    setOpenMenuId(null);
    const aktif = target.status !== 'aktif';
    try {
      const res = await ubahStatusPengguna(target.id, aktif);
      onUpdateAccount?.(keItem(res.data));
      setNotice({ type: 'success', text: res.message });
      daftar.reload();
    } catch (e) {
      tampilkanError(pesanError(e, 'Gagal mengubah status akun.'));
    }
  };

  const handleSimpanAkses = async (akun: StaffAccountItem) => {
    setSaving(true);
    try {
      const res = await aturAksesPengguna(akun.id, {
        profesi: akun.profesi,
        jabatan: akun.jabatan ?? null,
        unitKerjaId: akun.unitKerjaId ?? null,
        role: akun.role,
      });
      const baru = keItem(res.data);
      daftar.setItems((prev) => prev.map((p) => (p.id === res.data.id ? res.data : p)));
      onUpdateAccount?.(baru);
      setEditingAccount(null);
      setNotice({ type: 'success', text: res.message });
    } catch (e) {
      tampilkanError(pesanError(e, 'Gagal menyimpan peran & penempatan.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          1. KARTU UTAMA DAFTAR AKUN STAF
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Header Kartu */}
        <div className="px-6 py-4 border-b border-slate-200/80 flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold text-slate-400">
              Akses Pegawai
            </p>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0f3d56] mt-0.5">
              Daftar Akun Staf
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Identitas login, penempatan, peran, dan status akun.
            </p>
          </div>

          <div className="text-right shrink-0">
            <p className="text-xl sm:text-2xl font-extrabold text-[#0f3d56] leading-none tabular-nums">
              {totalItems}
            </p>
            <p className="text-[11px] text-slate-400 mt-1.5">Akun Staf</p>
          </div>
        </div>

        {/* Bar Pencarian & Filter Status */}
        <div className="px-6 py-4 flex flex-wrap items-end justify-between gap-4 text-xs">
          {/* Search Input */}
          <div className="relative w-full sm:w-[370px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari Nama, Email, Profesi, atau Penempatan..."
              className="w-full pl-9 pr-3.5 py-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
          </div>

          {/* Filter Status */}
          <div className="w-full sm:w-44">
            <label
              htmlFor="filter-akun-staf-status"
              className="block text-[11px] font-bold text-[#0f3d56] mb-1.5"
            >
              Status
            </label>
            <div className="relative">
              <select
                id="filter-akun-staf-status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(
                    e.target.value as 'ALL' | StaffAccountStatusKey,
                  );
                  setCurrentPage(1);
                }}
                className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3.5 pr-8 py-2.5 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
              >
                <option value="aktif">Akun Aktif</option>
                <option value="nonaktif">Akun Nonaktif</option>
                <option value="ALL">Semua Status</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Tabel Daftar Akun Staf */}
        <div className="overflow-x-auto border-t border-slate-200/80">
          <table className="w-full text-left border-collapse min-w-[940px]">
            <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="pl-6 pr-3 py-3.5 w-14">NO.</th>
                <th className="px-3 py-3.5">NAMA PEGAWAI</th>
                <th className="px-3 py-3.5">USERNAME / EMAIL</th>
                <th className="px-3 py-3.5">PROFESI / JABATAN</th>
                <th className="px-3 py-3.5">UNIT KERJA</th>
                <th className="px-3 py-3.5">ROLE</th>
                <th className="px-3 py-3.5">STATUS</th>
                <th className="pl-3 pr-6 py-3.5 text-right">AKSI</th>
              </tr>
            </thead>

            <tbody
              aria-busy={daftar.refreshing}
              className={`divide-y divide-slate-200/70 text-xs${daftar.refreshing ? ' opacity-60 transition-opacity' : ' transition-opacity'}`}
            >
              {paginatedAccounts.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 px-6 text-center text-slate-400"
                  >
                    {daftar.loading
                      ? 'Memuat akun staf…'
                      : 'Tidak ada akun staf yang sesuai dengan pencarian atau filter status.'}
                  </td>
                </tr>
              ) : (
                paginatedAccounts.map((acc, idx) => {
                  const rowNumber = (safePage - 1) * pageSize + idx + 1;
                  const isMenuOpen = openMenuId === acc.id;

                  return (
                    <tr
                      key={acc.id}
                      className="bg-white hover:bg-slate-50/80 transition-colors"
                    >
                      {/* NO. */}
                      <td className="pl-6 pr-3 py-4 align-middle text-slate-400 font-medium tabular-nums">
                        {rowNumber}
                      </td>

                      {/* NAMA PEGAWAI */}
                      <td className="px-3 py-4 align-middle">
                        <div className="flex items-center gap-3 min-w-0 max-w-[235px]">
                          <div className="w-9 h-9 rounded-full bg-[#e8f5f1] border border-emerald-200/60 text-[#0f3d56] text-xs font-extrabold flex items-center justify-center shrink-0">
                            {acc.initials}
                          </div>

                          <span
                            title={acc.namaPegawai}
                            className="font-bold text-[#0f3d56] truncate"
                          >
                            {acc.namaPegawai}
                          </span>
                        </div>
                      </td>

                      {/* USERNAME / EMAIL */}
                      <td className="px-3 py-4 align-middle text-slate-500 whitespace-nowrap">
                        {acc.usernameEmail}
                      </td>

                      {/* PROFESI / JABATAN */}
                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        <p className="font-bold text-[#0f3d56] leading-snug">
                          {acc.profesi || 'Profesi belum diisi'}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {acc.jabatan || 'Jabatan belum diisi'}
                        </p>
                      </td>

                      {/* UNIT KERJA */}
                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        {acc.unitKerja ? (
                          <span className="font-bold text-[#0f3d56]">
                            {acc.unitKerja}
                          </span>
                        ) : (
                          <span className="font-semibold text-slate-500">
                            Belum ada penempatan aktif
                          </span>
                        )}
                      </td>

                      {/* ROLE */}
                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#eef6fd] border border-sky-200/70 text-[11px] font-bold text-[#1d70b8]">
                          {acc.roleLabel}
                        </span>
                      </td>

                      {/* STATUS */}
                      <td className="px-3 py-4 align-middle whitespace-nowrap">
                        {acc.status === 'aktif' ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            <span>Aktif</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                            <span>Nonaktif</span>
                          </span>
                        )}
                      </td>

                      {/* AKSI */}
                      <td
                        className="pl-3 pr-6 py-4 align-middle text-right whitespace-nowrap relative"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setOpenMenuId(isMenuOpen ? null : acc.id)
                          }
                          aria-label={`Opsi akun ${acc.namaPegawai}`}
                          className="w-8 h-8 rounded-lg hover:bg-slate-100 inline-flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {isMenuOpen && (
                          <div className="absolute right-6 top-12 z-30 w-52 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 text-xs text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAccount(acc);
                                setOpenMenuId(null);
                              }}
                              className="w-full px-3.5 py-2 flex items-center gap-2 text-[#0f3d56] hover:bg-slate-50 font-semibold cursor-pointer"
                            >
                              <UserCog className="w-3.5 h-3.5 text-[#008ba6]" />
                              <span>Atur Peran &amp; Penempatan</span>
                            </button>

                            <div className="my-1 border-t border-slate-100" />

                            <button
                              type="button"
                              onClick={() => handleToggleAccountStatus(acc)}
                              disabled={acc.akunSendiri && acc.status === 'aktif'}
                              title={
                                acc.akunSendiri && acc.status === 'aktif'
                                  ? 'Akun sendiri tidak dapat dinonaktifkan'
                                  : undefined
                              }
                              className={`w-full px-3.5 py-2 flex items-center gap-2 font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                acc.status === 'aktif'
                                  ? 'text-rose-600 hover:bg-rose-50/70'
                                  : 'text-emerald-700 hover:bg-emerald-50/70'
                              }`}
                            >
                              {acc.status === 'aktif' ? (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>Nonaktifkan Akun</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Aktifkan Akun</span>
                                </>
                              )}
                            </button>
                          </div>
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
        <div className="px-6 py-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          {/* Kiri: 1–5 dari 8 Akun Staf + Per Halaman */}
          <div className="flex flex-wrap items-center gap-3">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-700">
                {startNumber}&ndash;{endNumber}
              </strong>{' '}
              dari{' '}
              <strong className="font-semibold text-slate-700">
                {totalItems}
              </strong>{' '}
              Akun Staf
            </span>

            <div className="flex items-center gap-2">
              <label htmlFor="per-halaman-akun-staf">Per Halaman</label>
              <div className="relative">
                <select
                  id="per-halaman-akun-staf"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="appearance-none bg-white border border-slate-200 rounded-lg pl-2.5 pr-7 py-1.5 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value={5}>5</option>
                  <option value={10}>10</option>
                  <option value={20}>20</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Kanan: « < [1] [2] > » */}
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

            {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
              (page) => {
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
              },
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

      {/* =====================================================================
          2. BANNER KEBIJAKAN HAK AKSES BAWAH
         ===================================================================== */}
      <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 px-4 py-3.5 flex items-center gap-2.5 text-xs text-[#0f3d56]">
        <ShieldCheck className="w-4 h-4 text-[#008ba6] shrink-0" />
        <p className="leading-relaxed">
          Hanya super-admin yang dapat menetapkan peran. Pegawai nonaktif tidak
          dapat masuk; hak akses diperiksa kembali setiap kali digunakan.
        </p>
      </div>

      {/* =====================================================================
          3. MODAL ATUR PERAN, JABATAN & PENEMPATAN UNIT KERJA
         ===================================================================== */}
      {editingAccount && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#008ba6]">
                  AKSES PEGAWAI
                </p>
                <h3 className="text-base font-extrabold text-[#0f3d56]">
                  Atur Peran &amp; Penempatan
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingAccount(null)}
                className="w-8 h-8 rounded-lg hover:bg-slate-100 flex items-center justify-center text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!saving) void handleSimpanAkses(editingAccount);
              }}
              className="p-5 space-y-3.5 text-xs"
            >
              <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#e8f5f1] text-[#0f3d56] font-extrabold flex items-center justify-center shrink-0">
                  {editingAccount.initials}
                </div>
                <div className="min-w-0">
                  <p className="font-bold text-[#0f3d56] truncate">
                    {editingAccount.namaPegawai}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {editingAccount.usernameEmail}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Profesi
                  </label>
                  <input
                    type="text"
                    required
                    value={editingAccount.profesi}
                    onChange={(e) =>
                      setEditingAccount({
                        ...editingAccount,
                        profesi: e.target.value,
                      })
                    }
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Jabatan
                  </label>
                  <input
                    type="text"
                    value={editingAccount.jabatan ?? ''}
                    onChange={(e) =>
                      setEditingAccount({
                        ...editingAccount,
                        jabatan: e.target.value || undefined,
                      })
                    }
                    placeholder="Jabatan belum diisi"
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Unit Kerja
                  </label>
                  <select
                    value={editingAccount.unitKerjaId ?? ''}
                    onChange={(e) => {
                      const id = Number(e.target.value) || undefined;
                      setEditingAccount({
                        ...editingAccount,
                        unitKerjaId: id,
                        unitKerja: unitOptions.find((u) => u.id === id)?.nama,
                      });
                    }}
                    className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  >
                    <option value="">Belum ada penempatan aktif</option>
                    {unitOptions.map((unit) => (
                      <option key={unit.id} value={unit.id}>
                        {unit.nama}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Role Sistem
                  </label>
                  <select
                    disabled={!isSuperAdmin || editingAccount.akunSendiri}
                    title={
                      editingAccount.akunSendiri
                        ? 'Peran akun sendiri tidak dapat diubah'
                        : undefined
                    }
                    value={editingAccount.role}
                    onChange={(e) => {
                      const role = e.target.value as StaffRoleKey;
                      setEditingAccount({
                        ...editingAccount,
                        role,
                        roleLabel: roleOptions.find((r) => r.value === role)?.label ?? role,
                      });
                    }}
                    className="w-full bg-white disabled:bg-slate-50 disabled:text-slate-400 border border-slate-200 rounded-lg px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none focus:border-[#009bb8]"
                  >
                    {roleOptions.map((roleOpt) => (
                      <option key={roleOpt.value} value={roleOpt.value}>
                        {roleOpt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAccount(null)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-semibold cursor-pointer disabled:opacity-60 disabled:cursor-wait"
                >
                  {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <Notice notice={notice} onClose={tutupNotice} />
    </div>
  );
}