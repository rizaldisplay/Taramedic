'use client';

import React from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { FilterMasterPasien } from '../services/masterPasienApi';

const SELECT =
  'h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-cyan-500/30 cursor-pointer';

type Props = {
  filter: FilterMasterPasien;
  keyword: string;
  onKeyword: (v: string) => void;
  onChange: (patch: Partial<FilterMasterPasien>) => void;
  onReset: () => void;
};

export default function FilterPasien({ filter, keyword, onKeyword, onChange, onReset }: Props) {
  const aktif = keyword !== '' || filter.status || filter.jenisKelamin || filter.usia || filter.satusehat || filter.urut !== 'terbaru';

  return (
    <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
      <label className="relative flex-1 min-w-0">
        <span className="sr-only">Cari pasien</span>
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          value={keyword}
          onChange={(e) => onKeyword(e.target.value)}
          placeholder="Cari nama, No. RM, NIK/paspor, atau No. HP"
          autoComplete="off"
          className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
        />
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <select aria-label="Status" className={SELECT} value={filter.status} onChange={(e) => onChange({ status: e.target.value as FilterMasterPasien['status'] })}>
          <option value="">Semua status</option>
          <option value="aktif">Aktif</option>
          <option value="nonaktif">Tidak aktif</option>
        </select>
        <select aria-label="SATUSEHAT" className={SELECT} value={filter.satusehat} onChange={(e) => onChange({ satusehat: e.target.value as FilterMasterPasien['satusehat'] })}>
          <option value="">Semua SATUSEHAT</option>
          <option value="terhubung">Terhubung (punya IHS)</option>
          <option value="belum">Belum terhubung</option>
        </select>
        <select aria-label="Jenis kelamin" className={SELECT} value={filter.jenisKelamin} onChange={(e) => onChange({ jenisKelamin: e.target.value as FilterMasterPasien['jenisKelamin'] })}>
          <option value="">Semua jenis kelamin</option>
          <option value="Laki-laki">Laki-laki</option>
          <option value="Perempuan">Perempuan</option>
        </select>
        <select aria-label="Kelompok usia" className={SELECT} value={filter.usia} onChange={(e) => onChange({ usia: e.target.value as FilterMasterPasien['usia'] })}>
          <option value="">Semua usia</option>
          <option value="anak">Anak (&lt; 18 th)</option>
          <option value="dewasa">Dewasa (18–59 th)</option>
          <option value="lansia">Lansia (≥ 60 th)</option>
        </select>
        <select aria-label="Urutkan" className={SELECT} value={filter.urut} onChange={(e) => onChange({ urut: e.target.value as FilterMasterPasien['urut'] })}>
          <option value="terbaru">Terbaru</option>
          <option value="terlama">Terlama</option>
          <option value="nama">Nama A–Z</option>
          <option value="nama_desc">Nama Z–A</option>
          <option value="no_rm">No. RM</option>
        </select>
        {aktif && (
          <button type="button" onClick={onReset} className="h-9 inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold text-slate-500 hover:text-[#008ba6] hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
        )}
      </div>
    </div>
  );
}
