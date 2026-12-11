'use client';

import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  FileText,
  FileWarning,
  History,
  LayoutGrid,
  Phone,
  ShieldAlert,
  Stethoscope,
  UserRound,
} from 'lucide-react';

export interface PatientHeaderData {
  nama: string;
  noRm: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan' | string;
  usiaLabel: string;
  penjamin: string;
  noTelepon: string;
  noKunjungan: string;
  noAntrian: string;
  poli: string;
  dokter: string;
  waktuDaftar: string;
  autosaveText?: string;
}

const DEFAULT_PATIENT_DATA: PatientHeaderData = {
  nama: 'Suparni',
  noRm: 'RM00000002',
  jenisKelamin: 'Perempuan',
  usiaLabel: '39 th',
  penjamin: 'Umum',
  noTelepon: '081511210060',
  noKunjungan: 'KJ-20261105-000005',
  noAntrian: 'B002',
  poli: 'Poli Umum',
  dokter: 'dr. Altharrazka Kenigara Rizfan',
  waktuDaftar: '05 Nov 2026',
  autosaveText: 'Autosave draft server aktif',
};

interface TopHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  patient?: PatientHeaderData;
  backButtonText?: string;
  historyButtonText?: string;
  visitDetailButtonText?: string;
  onBackClick?: () => void;
  onHistoryClick?: () => void;
  onVisitDetailClick?: () => void;
}

const TAB_ITEMS: {
  key: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: 'Ringkasan', label: 'Ringkasan', icon: LayoutGrid },
  { key: 'Pemeriksaan Awal', label: 'Pemeriksaan Awal', icon: ClipboardCheck },
  { key: 'Risiko / Skrining', label: 'Risiko / Skrining', icon: ShieldAlert },
  { key: 'CPPT', label: 'CPPT', icon: FileWarning },
  { key: 'Dokumen', label: 'Dokumen', icon: FileText },
];

export default function TopHeaderInfo({
  activeTab,
  onTabChange,
  patient = DEFAULT_PATIENT_DATA,
  backButtonText = 'Kembali ke Antrean',
  historyButtonText = 'Riwayat Pemeriksaan',
  visitDetailButtonText = 'Detail Kunjungan',
  onBackClick,
  onHistoryClick,
  onVisitDetailClick,
}: TopHeaderProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  const isFemale = patient.jenisKelamin.toLowerCase().includes('perempuan');

  return (
    <div className="w-full font-sans text-slate-700 space-y-2.5">
      {/* =====================================================================
          1. BARIS ATAS: TOMBOL KEMBALI KE ANTREAN & INDIKATOR AUTOSAVE
         ===================================================================== */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackClick}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-bold text-[#0f3d56] shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
          <span>{backButtonText}</span>
        </button>

        {patient.autosaveText && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-600">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
            <span>{patient.autosaveText}</span>
          </div>
        )}
      </div>

      {/* =====================================================================
          2. KARTU UTAMA: IDENTITAS PASIEN, METADATA KUNJUNGAN & SUB-TABS
         ===================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
        {/* Bagian Atas Kartu: Profil Pasien (Kiri) & Tombol Aksi (Kanan) */}
        <div className="px-4 sm:px-6 pt-4 pb-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Kiri: Avatar Lingkaran Soft + Nama + Metadata Pasien */}
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[#edf7fc] border border-[#cde7f6] text-[#0077b6] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <UserRound className="w-4 h-4" />
            </div>

            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h1 className="text-sm sm:text-base font-extrabold text-[#0f3d56] tracking-tight leading-snug">
                  {patient.nama}
                </h1>
                {isFemale && (
                  <span
                    aria-label="Perempuan"
                    className="text-pink-500 font-bold text-xs leading-none"
                  >
                    ♀
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                <span className="font-mono font-semibold text-slate-600">
                  {patient.noRm}
                </span>
                <span className="text-slate-300">&middot;</span>
                <span>{patient.jenisKelamin}</span>
                <span className="text-slate-300">&middot;</span>
                <span className="tabular-nums">{patient.usiaLabel}</span>
                <span className="text-slate-300">&middot;</span>
                <span className="font-medium text-slate-600">
                  {patient.penjamin}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 tabular-nums">
                <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                <span>{patient.noTelepon}</span>
              </div>
            </div>
          </div>

          {/* Kanan: Tombol Riwayat Pemeriksaan, Detail Kunjungan & Collapse */}
          <div className="flex items-center gap-2 shrink-0 self-start lg:self-center flex-wrap">
            {historyButtonText && (
              <button
                type="button"
                onClick={onHistoryClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>{historyButtonText}</span>
              </button>
            )}

            {visitDetailButtonText && (
              <button
                type="button"
                onClick={onVisitDetailClick}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 active:bg-slate-100 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                <span>{visitDetailButtonText}</span>
                <ChevronDown className="w-3 h-3 text-slate-400" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCollapsed((prev) => !prev)}
              aria-label={
                isCollapsed
                  ? 'Tampilkan detail kunjungan'
                  : 'Sembunyikan detail kunjungan'
              }
              className="w-7 h-7 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-500 transition-colors cursor-pointer"
            >
              {isCollapsed ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Bagian Tengah & Bawah (Dapat Di-collapse): 5 Kolom Metadata Kunjungan + Sub-Tabs */}
        {!isCollapsed && (
          <>
            <div className="px-4 sm:px-6 py-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-xs">
              {/* No. Kunjungan */}
              <div className="flex items-start gap-2.5 min-w-0">
                <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">No. Kunjungan</p>
                  <p className="text-xs font-extrabold font-mono text-[#0f3d56] mt-0.5 truncate">
                    {patient.noKunjungan}
                  </p>
                </div>
              </div>

              {/* No. Antrean */}
              <div className="flex items-start gap-2.5 min-w-0">
                <UserRound className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">No. Antrean</p>
                  <p className="text-xs font-extrabold font-mono text-[#0f3d56] mt-0.5 truncate">
                    {patient.noAntrian}
                  </p>
                </div>
              </div>

              {/* Poli */}
              <div className="flex items-start gap-2.5 min-w-0">
                <Stethoscope className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">Poli</p>
                  <p className="text-xs font-extrabold text-[#0f3d56] mt-0.5 truncate">
                    {patient.poli}
                  </p>
                </div>
              </div>

              {/* Dokter */}
              <div className="flex items-start gap-2.5 min-w-0">
                <UserRound className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">Dokter</p>
                  <p className="text-xs font-extrabold text-[#0f3d56] mt-0.5 truncate">
                    {patient.dokter}
                  </p>
                </div>
              </div>

              {/* Waktu Daftar */}
              <div className="flex items-start gap-2.5 min-w-0">
                <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400">Waktu Daftar</p>
                  <p className="text-xs font-extrabold text-[#0f3d56] mt-0.5 tabular-nums truncate">
                    {patient.waktuDaftar}
                  </p>
                </div>
              </div>
            </div>

            {/* Sub-Navigation Tabs: Ringkasan, Pemeriksaan Awal, Risiko / Skrining, CPPT, Dokumen */}
            <div
              role="tablist"
              aria-label="Navigasi Pemeriksaan Pasien"
              className="px-4 sm:px-6 border-t border-slate-100 flex items-center gap-6 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:'none'] [scrollbar-width:'none']"
            >
              {TAB_ITEMS.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;

                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onTabChange(tab.key)}
                    className={`relative py-2.5 inline-flex items-center gap-1.5 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[#0077b6] font-extrabold'
                        : 'text-slate-500 font-medium hover:text-[#0f3d56]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        isActive ? 'text-[#0077b6]' : 'text-slate-400'
                      }`}
                    />
                    <span>{tab.label}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#0077b6] rounded-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}