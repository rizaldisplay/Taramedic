import { bacaCsv, unduhBlob } from '@/features/data-master/farmasi/services/csvFarmasi';

export { bacaCsv, unduhBlob };

/** Kolom = LokasiPelayananKelolaService::KOLOM di backend (template, ekspor, impor). */
export const KOLOM_LOKASI = ['kode', 'nama', 'tipe', 'induk_kode', 'poli_kode', 'deskripsi', 'status'] as const;

export const MAKS_BARIS_IMPOR = 500;

/** Contoh berjenjang: baris induk ditulis di atas turunannya. */
export const templateLokasi = () => {
  const baris = [
    [...KOLOM_LOKASI],
    ['GD-UTAMA', 'Gedung Utama', 'Gedung', '', '', '', 'Aktif'],
    ['GD-UTAMA-LT1', 'Lantai 1', 'Lantai', 'GD-UTAMA', '', '', 'Aktif'],
    ['R-PU-1', 'Ruang Poli Umum 1', 'Ruang', 'GD-UTAMA-LT1', 'PU', 'Ruang periksa dokter umum', 'Aktif'],
  ];
  const isi = baris.map((r) => r.map((s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)).join(',')).join('\n');
  return new Blob(['﻿' + isi + '\n'], { type: 'text/csv;charset=utf-8' });
};
