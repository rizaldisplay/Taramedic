"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Users,
  UserPlus,
  Activity,
  CheckCircle2,
  User,
  AlertCircle,
  Search,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ShieldAlert,
  FileText,
  UserCheck,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {
  searchPatients,
  selectPatient,
  setFilter,
  setPage,
  setPerPage,
  setSearchQuery,
} from "../slices/patientSlice";
import type { PatientListItem, PatientSort, PatientStatusFilter } from "@/types/domain/pasien";
import type { JenisKelamin } from "@/types/domain/pendaftaran";
import RegistrasiPasienModal from "./RegistrasiPasienModal";
import DetailPasienModal from "./DetailPasienModal";

const SEARCH_DEBOUNCE_MS = 350;
const PER_PAGE_OPTIONS = [10, 25, 50];

interface PatientSearchProps {
  activeTab: "data" | "monitoring";
  onTabChange: (tab: "data" | "monitoring") => void;
}

/**
 * Daftar pasien Pendaftaran Rawat Jalan. Data dari GET /patients (pencarian,
 * filter, halaman di server). NIK & No. HP sudah disamarkan oleh backend;
 * data lengkap hanya di modal Detail (pembukaannya dicatat di server).
 */
export default function PatientSearch({ activeTab, onTabChange }: PatientSearchProps) {
  const dispatch = useAppDispatch();
  const {
    searchQuery,
    searchResults,
    filters,
    ringkasan,
    pagination,
    loading,
    error,
    selectedPatient,
  } = useAppSelector((state) => state.patient);
  const antreanSaatIni = useAppSelector((state) => state.queue.antreanSaatIni);

  const [openActionId, setOpenActionId] = useState<number | null>(null);
  const [detailPatientId, setDetailPatientId] = useState<number | null>(null);
  const [isRegistrasiOpen, setIsRegistrasiOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const { currentPage, perPage, totalData, lastPage } = pagination;

  // Cari ke server: kata kunci di-debounce, perubahan filter/halaman langsung.
  // Respons basi diabaikan di slice (currentSearchRequestId).
  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        dispatch(searchPatients({ query: searchQuery, page: currentPage, limit: perPage, filters }));
      },
      searchQuery ? SEARCH_DEBOUNCE_MS : 0,
    );
    return () => window.clearTimeout(timer);
  }, [dispatch, searchQuery, currentPage, perPage, filters, reloadKey]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenActionId(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const reload = () => setReloadKey((n) => n + 1);

  const handleSelectPatient = (patient: PatientListItem) => {
    dispatch(selectPatient(patient));
    setOpenActionId(null);
  };

  const firstRow = totalData === 0 ? 0 : (currentPage - 1) * perPage + 1;
  const lastRow = Math.min(currentPage * perPage, totalData);

  const summaryCards = [
    { label: "Total Pasien", value: ringkasan?.total, icon: Users, tone: "bg-cyan-50 text-cyan-500" },
    { label: "Pasien Aktif", value: ringkasan?.aktif, icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-500" },
    { label: "Belum Pernah Berkunjung", value: ringkasan?.belumBerkunjung, icon: User, tone: "bg-cyan-50 text-cyan-500" },
    { label: "Pasien Tidak Aktif", value: ringkasan?.tidakAktif, icon: AlertCircle, tone: "bg-slate-100 text-slate-400" },
  ];

  return (
    <div className="w-full h-full p-6 font-sans text-slate-700 flex flex-col bg-white">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-cyan-50 text-cyan-600 rounded-xl">
            <User className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-cyan-900">Data Pasien</h1>
            <p className="text-xs text-slate-500">Kelola identitas dan informasi pasien klinik.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsRegistrasiOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-teal-700 bg-emerald-50 border border-teal-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
        >
          <UserPlus className="w-4 h-4" /> Daftar Pasien Baru
        </button>
      </div>

      {/* Tabs Navigation & Notice */}
      <div className="border-b border-slate-200 mb-6 flex flex-col md:flex-row md:items-center justify-between gap-2">
        <div className="flex gap-6">
          <button
            onClick={() => onTabChange("data")}
            className={`flex items-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === "data"
                ? "border-cyan-500 text-cyan-600"
                : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            <Users className="w-4 h-4" /> Data Pasien
          </button>
          <button
            onClick={() => onTabChange("monitoring")}
            className={`flex items-center gap-2 pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === "monitoring"
                ? "border-cyan-500 text-cyan-600"
                : "border-transparent text-slate-400 hover:text-slate-600"
            }`}
          >
            <Activity className="w-4 h-4" /> Monitoring Pendaftaran & Kunjungan
          </button>
        </div>
        <div className="flex items-center gap-1.5 pb-3 text-xs text-slate-500">
          <ShieldAlert className="w-4 h-4 text-slate-400" />
          <span>Kunjungan baru bisa didaftarkan setelah antrean</span>
          <span className="font-bold text-cyan-700">HADIR</span>
        </div>
      </div>

      {/* Ringkasan (seluruh data pasien) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {summaryCards.map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="bg-white p-4 rounded-xl border border-slate-200 flex items-center gap-4 shadow-xs">
            <div className={`p-3 rounded-lg ${tone}`}>
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">{label}</p>
              <p className="text-2xl font-bold text-slate-800">{value ?? "–"}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Pencarian & Filter */}
      <div className="flex flex-col lg:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="search"
            aria-label="Cari pasien"
            placeholder="Cari nama, No. RM, NIK, atau telepon"
            value={searchQuery}
            maxLength={100}
            onChange={(e) => dispatch(setSearchQuery(e.target.value))}
            className="w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <FilterSelect
            label="Filter status"
            value={filters.status}
            onChange={(v) => dispatch(setFilter({ key: "status", value: v as PatientStatusFilter }))}
            options={[
              { value: "", label: "Semua status" },
              { value: "aktif", label: "Aktif" },
              { value: "nonaktif", label: "Tidak Aktif" },
            ]}
          />
          <FilterSelect
            label="Filter jenis kelamin"
            value={filters.jenisKelamin}
            onChange={(v) => dispatch(setFilter({ key: "jenisKelamin", value: v as "" | JenisKelamin }))}
            options={[
              { value: "", label: "Semua gender" },
              { value: "Laki-laki", label: "Laki-laki" },
              { value: "Perempuan", label: "Perempuan" },
            ]}
          />
          <FilterSelect
            label="Urutkan"
            value={filters.urut}
            onChange={(v) => dispatch(setFilter({ key: "urut", value: v as PatientSort }))}
            options={[
              { value: "terbaru", label: "Terbaru didaftarkan" },
              { value: "nama", label: "Nama A–Z" },
            ]}
          />
        </div>
      </div>

      {/* Info */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs text-slate-500 py-2 border-b border-slate-200 mb-4 gap-1">
        <div className="flex items-center gap-2" aria-live="polite">
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-600" />
          ) : (
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500" />
          )}
          <span>
            <strong className="text-slate-700">{totalData}</strong> pasien ditemukan
          </span>
        </div>
        <div>Pilih pasien untuk melihat detail atau memulai pendaftaran kunjungan.</div>
      </div>

      {/* Tabel Data Pasien */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto flex-1 flex flex-col justify-between">
        {error ? (
          <div role="alert" className="flex flex-col items-center gap-3 py-12 text-sm text-rose-600">
            <span>{error}</span>
            <button
              type="button"
              onClick={reload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-rose-200 rounded-lg text-xs font-semibold hover:bg-rose-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Coba lagi
            </button>
          </div>
        ) : (
          <table className={`w-full text-left text-xs text-slate-600 border-collapse min-w-[800px] ${loading ? "opacity-60" : ""}`}>
            <thead className="bg-slate-50 uppercase text-[11px] font-semibold text-slate-500 border-b border-slate-200">
              <tr>
                <th scope="col" className="px-4 py-3.5">Identitas Pasien</th>
                <th scope="col" className="px-4 py-3.5">Jenis Kelamin / Usia</th>
                <th scope="col" className="px-4 py-3.5">Telepon</th>
                <th scope="col" className="px-4 py-3.5">Penjamin</th>
                <th scope="col" className="px-4 py-3.5">Kunjungan Terakhir</th>
                <th scope="col" className="px-4 py-3.5">Status</th>
                <th scope="col" className="px-4 py-3.5 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {searchResults.length === 0 && !loading && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                    {searchQuery || filters.status || filters.jenisKelamin
                      ? "Tidak ada pasien yang cocok dengan pencarian."
                      : "Belum ada data pasien. Klik \"Daftar Pasien Baru\" untuk menambahkan."}
                  </td>
                </tr>
              )}
              {searchResults.map((patient) => {
                const isSelected = selectedPatient?.id === patient.id;
                return (
                  <tr
                    key={patient.id}
                    onClick={() => handleSelectPatient(patient)}
                    className={`transition-colors cursor-pointer ${isSelected ? "bg-cyan-50/60" : "hover:bg-slate-50/80"}`}
                  >
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-cyan-50 text-cyan-700 rounded-full shrink-0 flex items-center justify-center text-[11px] font-bold">
                          {patient.inisial || <User className="w-5 h-5" />}
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 text-sm">{patient.namaLengkap}</p>
                          <p className="text-slate-400 text-[11px]">
                            {patient.nomorRM} • {patient.nik ? `NIK ${patient.nik}` : "Tanpa NIK"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <p className="text-slate-700 font-medium">{patient.jenisKelamin}</p>
                      <p className="text-slate-400">{patient.usiaString}</p>
                    </td>
                    <td className="px-4 py-4 text-slate-700 font-medium">{patient.nomorHP || "-"}</td>
                    <td className="px-4 py-4">
                      <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200/60 rounded text-[11px] font-medium">
                        {patient.penjaminLabel}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-medium text-slate-600">
                      {patient.tanggalKunjunganTerakhir ? (
                        <div>
                          <p className="text-slate-800 font-semibold">{patient.tanggalKunjunganTerakhir}</p>
                          <p className="text-[10px] text-slate-400">{patient.poliKunjunganTerakhir ?? "Riwayat tercatat"}</p>
                        </div>
                      ) : (
                        <span className="text-amber-800/80">Belum ada kunjungan</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-semibold text-[11px] ${
                          patient.isActive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${patient.isActive ? "bg-emerald-500" : "bg-slate-400"}`} />
                        {patient.isActive ? "Aktif" : "Tidak Aktif"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center relative" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        aria-haspopup="menu"
                        aria-expanded={openActionId === patient.id}
                        onClick={() => setOpenActionId(openActionId === patient.id ? null : patient.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Aksi <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                      </button>

                      {openActionId === patient.id && (
                        <div
                          ref={dropdownRef}
                          role="menu"
                          className="absolute right-4 top-12 z-30 w-52 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 text-left text-xs font-medium"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setDetailPatientId(patient.id);
                              setOpenActionId(null);
                            }}
                            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-slate-50 text-slate-700 cursor-pointer"
                          >
                            <FileText className="w-4 h-4 text-slate-400" /> Detail Pasien
                          </button>
                          <div className="my-1 border-t border-slate-100" />
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleSelectPatient(patient)}
                            className="w-full px-3 py-2 flex items-center gap-2 hover:bg-cyan-50 text-cyan-700 font-semibold cursor-pointer"
                          >
                            <UserCheck className="w-4 h-4 text-cyan-600" /> Daftarkan Kunjungan
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Footer / Pagination */}
        <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-slate-200 gap-3 text-xs text-slate-500">
          <div>
            Menampilkan <strong className="text-slate-700">{firstRow}–{lastRow}</strong> dari{" "}
            <strong className="text-slate-700">{totalData}</strong> data
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2">
              <span>Baris</span>
              <select
                value={perPage}
                onChange={(e) => dispatch(setPerPage(Number(e.target.value)))}
                className="px-2 py-1 bg-white border border-slate-200 rounded text-slate-700 cursor-pointer"
              >
                {PER_PAGE_OPTIONS.map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                disabled={currentPage <= 1 || loading}
                onClick={() => dispatch(setPage(currentPage - 1))}
                className="p-1 border border-slate-200 rounded text-slate-600 disabled:text-slate-300 disabled:cursor-not-allowed disabled:bg-slate-50 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-2 font-medium text-slate-700">
                {currentPage} / {lastPage}
              </span>
              <button
                type="button"
                aria-label="Halaman berikutnya"
                disabled={currentPage >= lastPage || loading}
                onClick={() => dispatch(setPage(currentPage + 1))}
                className="p-1 border border-slate-200 rounded text-slate-600 disabled:text-slate-300 disabled:cursor-not-allowed disabled:bg-slate-50 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      <DetailPasienModal
        isOpen={detailPatientId !== null}
        onClose={() => setDetailPatientId(null)}
        patientId={detailPatientId}
      />

      <RegistrasiPasienModal
        isOpen={isRegistrasiOpen}
        onClose={() => setIsRegistrasiOpen(false)}
        // Pasien baru dikaitkan ke tiket antrean yang sedang dilayani di loket ini.
        ticketId={antreanSaatIni?.id != null ? String(antreanSaatIni.id) : undefined}
        onSaved={reload}
      />
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="appearance-none px-3 py-2 pr-8 bg-white border border-slate-200 rounded-lg text-xs text-slate-600 hover:bg-slate-50 cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-500/20"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
    </div>
  );
}
