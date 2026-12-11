'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type {
  KelompokReferensiKlinis,
  OpsiKelompokReferensi,
  ReferensiKlinisItem,
  ReferensiSortFieldKey,
} from '@/types/domain/referensiKlinis';
import {
  fetchKelompokReferensi,
  fetchReferensiKlinis,
  pesanError,
} from '../services/referensiKlinisApi';

export type { ReferensiSortFieldKey } from '@/types/domain/referensiKlinis';

export interface ClinicalReferenceAttribute {
  key: string;
  value: string;
}

/** Ringkasan baris tabel: deskripsi, satuan, atau sisi tampilan (sama dengan mock). */
function ringkasan(item: ReferensiKlinisItem): string {
  return item.deskripsi || item.satuan || item.tampilan || '-';
}

/** Atribut panel detail (id, label, description/unit/view, lalu kode standar SATUSEHAT). */
function atribut(item: ReferensiKlinisItem): ClinicalReferenceAttribute[] {
  const out: Array<[string, string | null]> = [
    ['id', item.kode],
    ['label', item.nama],
    ['description', item.deskripsi],
    ['unit', item.satuan],
    ['unit (UCUM)', item.satuanUcum],
    ['view', item.tampilan],
    ['system', item.standar.system],
    ['code', item.standar.code],
    ['display', item.standar.display],
  ];
  return out
    .filter((e): e is [string, string] => !!e[1])
    .map(([key, value]) => ({ key, value }));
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

export default function ReferensiKlinisMaster({
  onSelectReference,
}: {
  onSelectReference?: (item: ReferensiKlinisItem) => void;
}) {
  const [references, setReferences] = useState<ReferensiKlinisItem[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [selectedReference, setSelectedReference] =
    useState<ReferensiKlinisItem | null>(null);
  const [kelompokOpsi, setKelompokOpsi] = useState<OpsiKelompokReferensi[]>([]);

  // Filter & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [q, setQ] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');
  const [sortField, setSortField] = useState<ReferensiSortFieldKey>('nama');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Pagination
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Opsi Kelompok Referensi (dari backend, hanya kelompok yang berisi data)
  useEffect(() => {
    let batal = false;
    fetchKelompokReferensi()
      .then((opsi) => !batal && setKelompokOpsi(opsi))
      .catch(() => undefined);
    return () => {
      batal = true;
    };
  }, []);

  const groupOptions = useMemo(
    () => kelompokOpsi.filter((k) => k.jumlah > 0),
    [kelompokOpsi],
  );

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
      fetchReferensiKlinis({
        q,
        kelompok:
          groupFilter === 'ALL' ? '' : (groupFilter as KelompokReferensiKlinis),
        urut: sortField,
        arah: sortDirection,
        page: currentPage,
        limit: pageSize,
      })
        .then((res) => {
          if (batal) return;
          setReferences(res.data);
          setTotalItems(res.meta.totalData);
          setTotalPages(Math.max(1, res.meta.lastPage));
          setLoadError(null);
          setSelectedReference(
            (prev) =>
              res.data.find((d) => d.id === prev?.id) ?? prev ?? res.data[0] ?? null,
          );
          if (currentPage > res.meta.lastPage && res.meta.lastPage >= 1) {
            setCurrentPage(res.meta.lastPage);
          }
        })
        .catch((e) => {
          if (!batal) {
            setLoadError(pesanError(e, 'Gagal memuat referensi klinis.'));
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
  }, [q, groupFilter, sortField, sortDirection, currentPage, pageSize, reloadKey]);

  const safePage = Math.min(currentPage, totalPages);
  const paginatedReferences = references;
  const startNumber = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endNumber = Math.min(safePage * pageSize, totalItems);

  const handleRowSelect = (item: ReferensiKlinisItem) => {
    setSelectedReference(item);
    onSelectReference?.(item);
  };

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {/* =====================================================================
          1. BANNER STATUS ACUAN LOKAL ATAS
         ===================================================================== */}
      <div className="rounded-xl border border-sky-200/80 bg-[#f0f8fc] px-4 py-3 text-xs text-[#0f3d56] space-y-1">
        <ShieldCheck className="w-4 h-4 text-[#008ba6]" />
        <p>
          Referensi ini digunakan sebagai acuan lokal; tampilannya bukan bukti
          sinkronisasi ke SATUSEHAT.
        </p>
      </div>

      {/* =====================================================================
          2. GRID UTAMA 2 KOLOM: DAFTAR REFERENSI (KIRI) & DETAIL (KANAN)
         ===================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-4 items-start">
        {/* ===================================================================
            KOLOM KIRI: TABEL REFERENSI KLINIS
           =================================================================== */}
        <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
          {/* Header Kartu Kiri */}
          <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
              Referensi Klinis
            </h1>

            <span className="text-xs font-medium text-slate-500 tabular-nums">
              {totalItems} hasil dimuat
            </span>
          </div>

          {/* Bar Pencarian, Kelompok Referensi, dan Urutkan */}
          <div className="px-5 pb-4 space-y-3 text-xs">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                maxLength={100}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari Istilah, Kode, Unit, atau Deskripsi..."
                className="w-full pl-10 pr-3.5 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
            </div>

            {/* Kelompok Referensi + Urutkan */}
            <div className="flex flex-wrap items-center gap-2.5">
              {/* Filter Kelompok Referensi */}
              <div className="relative flex-1 min-w-[220px]">
                <select
                  aria-label="Filter Kelompok Referensi"
                  value={groupFilter}
                  onChange={(e) => {
                    setGroupFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                >
                  <option value="ALL">Semua Kelompok Referensi</option>
                  {groupOptions.map((group) => (
                    <option key={group.kode} value={group.kode}>
                      {group.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>

              {/* Urutkan */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  Urutkan
                </span>

                <div className="relative w-44">
                  <select
                    aria-label="Urutkan Referensi Klinis"
                    value={sortField}
                    onChange={(e) => {
                      setSortField(e.target.value as ReferensiSortFieldKey);
                      setCurrentPage(1);
                    }}
                    className="w-full appearance-none bg-white border border-slate-200 rounded-lg pl-3 pr-8 py-2 text-xs font-semibold text-[#0f3d56] focus:outline-none focus:border-[#009bb8] cursor-pointer"
                  >
                    <option value="nama">Nama Referensi</option>
                    <option value="kelompok">Kelompok</option>
                    <option value="kode">Kode</option>
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSortDirection((prev) =>
                      prev === 'asc' ? 'desc' : 'asc',
                    );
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
          </div>

          {/* Tabel Referensi Klinis */}
          <div className="overflow-x-auto border-t border-slate-200/80">
            <table className="w-full text-left border-collapse min-w-[640px]">
              <thead className="bg-slate-50/70 border-b border-slate-200/80 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="pl-5 pr-3 py-3.5">NAMA REFERENSI</th>
                  <th className="px-3 py-3.5">KELOMPOK</th>
                  <th className="px-3 py-3.5">KODE</th>
                  <th className="pl-3 pr-5 py-3.5">RINGKASAN</th>
                </tr>
              </thead>

              <tbody
                className={`divide-y divide-slate-200/70 text-xs transition-opacity ${
                  loading && references.length > 0 ? 'opacity-60' : ''
                }`}
              >
                {loadError ? (
                  <tr>
                    <td colSpan={4} className="py-12 px-5 text-center">
                      <p className="text-rose-600">{loadError}</p>
                      <button
                        type="button"
                        onClick={() => setReloadKey((k) => k + 1)}
                        className="mt-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-[#0f3d56] cursor-pointer"
                      >
                        Coba lagi
                      </button>
                    </td>
                  </tr>
                ) : loading && references.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-12 px-5 text-center text-slate-400"
                    >
                      <Loader2 className="w-4 h-4 animate-spin inline-block mr-2 align-[-3px]" />
                      Memuat referensi klinis…
                    </td>
                  </tr>
                ) : paginatedReferences.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-12 px-5 text-center text-slate-400"
                    >
                      Tidak ada referensi klinis yang sesuai filter pencarian.
                    </td>
                  </tr>
                ) : (
                  paginatedReferences.map((item) => {
                    const isSelected = selectedReference?.id === item.id;

                    return (
                      <tr
                        key={item.id}
                        onClick={() => handleRowSelect(item)}
                        className={`transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#edf7fc]'
                            : 'hover:bg-slate-50/80 bg-white'
                        }`}
                      >
                        {/* NAMA REFERENSI */}
                        <td className="pl-5 pr-3 py-4 align-middle font-bold text-[#008ba6] whitespace-nowrap">
                          {item.nama}
                        </td>

                        {/* KELOMPOK */}
                        <td className="px-3 py-4 align-middle text-slate-600 whitespace-nowrap">
                          {item.kelompokLabel}
                        </td>

                        {/* KODE */}
                        <td className="px-3 py-4 align-middle font-mono text-slate-600 whitespace-nowrap">
                          {item.kode}
                        </td>

                        {/* RINGKASAN */}
                        <td className="pl-3 pr-5 py-4 align-middle text-slate-500">
                          {ringkasan(item)}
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
                Hasil Dimuat
              </span>

              <div className="flex items-center gap-2">
                <label htmlFor="per-halaman-referensi">Per Halaman</label>
                <div className="relative">
                  <select
                    id="per-halaman-referensi"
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
                    key={`ref-ellipsis-${idx}`}
                    className="px-1 text-slate-400 select-none"
                  >
                    ...
                  </span>
                ) : (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setCurrentPage(entry)}
                    className={`w-8 h-8 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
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
            KOLOM KANAN: PANEL DETAIL REFERENSI KLINIS
           =================================================================== */}
        <aside className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] p-5 space-y-4">
          {/* Header Detail */}
          <div className="flex items-center justify-between">
            <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56]">
              Detail Referensi Klinis
            </h2>
            <span className="text-xs font-semibold text-slate-400">
              Master klinis
            </span>
          </div>

          {!selectedReference ? (
            <div className="py-14 text-center text-xs text-slate-400">
              Pilih referensi klinis di tabel untuk melihat detail atributnya.
            </div>
          ) : (
            <>
              {/* Identitas Kelompok, Nama Referensi & Badge */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-slate-400">
                    {selectedReference.kelompokLabel}
                  </p>
                  <h3 className="text-base sm:text-lg font-extrabold text-[#008ba6] mt-0.5 leading-snug">
                    {selectedReference.nama}
                  </h3>
                </div>

                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#e6f6f9] border border-cyan-200/80 text-[11px] font-semibold text-[#008ba6]">
                  {selectedReference.aktif ? 'Referensi sistem' : 'Nonaktif'}
                </span>
              </div>

              {/* Metadata Kelompok & Kode */}
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <p className="text-xs font-bold text-slate-400">Kelompok</p>
                  <p className="text-xs sm:text-[13px] text-[#0f3d56] mt-1">
                    {selectedReference.kelompokLabel}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold text-slate-400">Kode</p>
                  <p className="text-xs sm:text-[13px] font-mono text-[#0f3d56] mt-1">
                    {selectedReference.kode}
                  </p>
                </div>
              </div>

              {/* Callout Read-Only Sistem */}
              <div className="rounded-xl border border-sky-200/80 bg-[#f0f8fc] p-3.5 text-xs text-[#0f3d56] space-y-1">
                <ShieldCheck className="w-4 h-4 text-[#008ba6]" />
                <p className="leading-relaxed">
                  Referensi bersumber dari master data klinis sistem dan tampil
                  hanya-baca pada halaman ini.
                </p>
              </div>

              {/* Kartu Atribut Referensi (id, label, description / unit / view) */}
              <div className="space-y-2.5">
                {atribut(selectedReference).map((attr) => (
                  <div
                    key={`${selectedReference.id}-${attr.key}`}
                    className="rounded-xl border border-slate-200/90 bg-white p-3.5"
                  >
                    <p className="text-xs font-bold text-slate-500">
                      {attr.key}
                    </p>
                    <p className="text-xs sm:text-[13px] text-[#0f3d56] mt-1 leading-relaxed break-words">
                      {attr.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Kesiapan pemakaian di SATUSEHAT */}
              <div className="rounded-xl border border-slate-200/90 bg-white p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-slate-500">
                    Kesiapan SATUSEHAT
                  </p>
                  {selectedReference.satuSehat.status === 'siap' ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                      Siap dipakai
                    </span>
                  ) : selectedReference.satuSehat.status === 'lokal' ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-500">
                      Acuan lokal
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-700">
                      Perlu dilengkapi
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400">
                  {selectedReference.standar.nama
                    ? `${selectedReference.standar.nama} · `
                    : ''}
                  {selectedReference.satuSehat.pemakaian}
                </p>
                {selectedReference.satuSehat.fhir && (
                  <pre className="font-mono text-[11px] text-slate-600 bg-slate-50 rounded-lg px-2.5 py-2 whitespace-pre-wrap break-all max-h-56 overflow-auto">
                    {JSON.stringify(selectedReference.satuSehat.fhir, null, 2)}
                  </pre>
                )}
                {selectedReference.satuSehat.kendala.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-rose-700">
                    {selectedReference.satuSehat.kendala.map((k) => (
                      <li key={k} className="flex gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                        <span>{k}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {selectedReference.satuSehat.peringatan.length > 0 && (
                  <ul className="space-y-1 text-[11px] text-amber-700">
                    {selectedReference.satuSehat.peringatan.map((k) => (
                      <li key={k} className="flex gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                        <span>{k}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
          )}
        </aside>
      </div>
    </div>
  );
}