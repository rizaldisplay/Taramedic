'use client';

import React from 'react';
import { ShieldCheck, UserPlus } from 'lucide-react';

/** Judul halaman + tombol tambah pasien (hanya untuk peran yang boleh mengelola). */
export function Header({ bisaTambah, onTambah }: { bisaTambah: boolean; onTambah: () => void }) {
  return (
    <header className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-1">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl md:text-3xl font-bold text-slate-900 dark:text-slate-100 tracking-tight leading-none">Master Data Pasien</h1>
        <p className="text-xs md:text-sm text-slate-500 mt-1 flex flex-wrap items-center gap-1.5">
          <span>Identitas pasien tunggal untuk seluruh kunjungan, selaras dengan resource</span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#008ba6]">
            <ShieldCheck className="w-3.5 h-3.5" /> FHIR Patient SATUSEHAT
          </span>
        </p>
      </div>
      {bisaTambah && (
        <button
          type="button"
          onClick={onTambah}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#009bb8] hover:bg-[#00859e] text-white text-xs md:text-sm font-semibold shadow-sm cursor-pointer shrink-0"
        >
          <UserPlus className="w-4 h-4" /> Tambah Pasien
        </button>
      )}
    </header>
  );
}
