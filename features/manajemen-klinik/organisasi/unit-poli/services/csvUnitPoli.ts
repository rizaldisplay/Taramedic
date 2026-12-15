import { bacaCsv, unduhBlob } from '@/features/data-master/farmasi/services/csvFarmasi';

export { bacaCsv, unduhBlob };

/** Kolom = UnitPoliKelolaService::KOLOM di backend (template, ekspor, impor). */
export const KOLOM_UNIT_POLI = ['kode', 'nama', 'jenis', 'deskripsi', 'untuk_antrean', 'status'] as const;

export const MAKS_BARIS_IMPOR = 500;

export const templateUnitPoli = () => {
  const baris = [
    [...KOLOM_UNIT_POLI],
    ['POLI-UMUM', 'Poli Umum', 'Poli', 'Pelayanan rawat jalan umum', 'ya', 'Aktif'],
    ['LAB', 'Laboratorium', 'Penunjang', '', 'ya', 'Aktif'],
  ];
  const isi = baris.map((r) => r.map((s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)).join(',')).join('\n');
  return new Blob(['﻿' + isi + '\n'], { type: 'text/csv;charset=utf-8' });
};
