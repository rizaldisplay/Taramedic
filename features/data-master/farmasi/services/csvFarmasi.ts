import { parseCsv, unduhBlob } from '@/features/data-master/klinis/diagnosis/services/csvDiagnosis';
import type { HasilImporFarmasi } from '@/types/domain/farmasi';

export { unduhBlob };

/** Kolom = ImporEksporFarmasiService::KOLOM_PRODUK di backend (urutan sama dengan ekspor). */
export const KOLOM_PRODUK = [
  'kode_lokal', 'kode_kfa', 'kelas', 'nama_produk', 'nama_generik', 'merek', 'bahan_aktif', 'kekuatan',
  'satuan_kekuatan', 'bentuk_sediaan', 'golongan', 'kategori', 'produsen', 'status_formularium',
  'jenis_produk', 'nomor_registrasi', 'satuan_dasar', 'rute', 'status',
] as const;

/** Kolom = ImporEksporFarmasiService::KOLOM_TARIF di backend. */
export const KOLOM_TARIF = [
  'kode_obat', 'nama_obat', 'penjamin', 'satuan', 'tarif', 'diskon_persen', 'pajak_persen', 'jenis_pajak',
  'perlakuan_pajak', 'berlaku_mulai', 'berlaku_sampai', 'sumber', 'catatan', 'status',
] as const;

const csvBaris = (sel: string[]) =>
  sel.map((s) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)).join(',');

/** BOM agar Excel membaca UTF-8. */
const keBlob = (baris: string[][]) =>
  new Blob(['﻿' + baris.map(csvBaris).join('\n') + '\n'], { type: 'text/csv;charset=utf-8' });

export const templateProdukObat = () =>
  keBlob([
    [...KOLOM_PRODUK],
    ['', '93000123', 'Obat', 'Paracetamol 500 mg Tablet', 'Paracetamol', '', 'Paracetamol', '500', 'mg', 'Tablet',
      'Obat Bebas', 'Obat-obatan', 'MFR-000001', 'Formularium', 'Generik', '', 'Tablet', 'Oral', 'aktif'],
  ]);

export const templateProdukBmhp = () =>
  keBlob([
    [...KOLOM_PRODUK],
    ['', '', 'BMHP', 'Kasa Steril 16x16', 'Kasa Steril', '', '', '1', 'g', 'Lembar',
      '', 'Bahan Medis Habis Pakai (BMHP)', '', 'Formularium', 'Generik', '', 'Pcs', '', 'aktif'],
  ]);

export const templateTarif = () =>
  keBlob([
    [...KOLOM_TARIF],
    ['OBT-0001', 'Paracetamol 500 mg Tablet', 'Umum', 'Tablet', '500', '0', '0', 'none',
      'Pajak di Luar Pendapatan', '2026-01-01', '', 'Harga pokok + margin', '', 'Aktif'],
  ]);

export type BarisCsv = { baris: number; [kolom: string]: string | number };

/**
 * Baca CSV (koma atau titik koma, header bebas urutan). Hanya kolom yang dikenal dikirim.
 * `headerValid` false bila kolom kunci (`kunci`) tidak ada.
 */
export function bacaCsv(text: string, kolom: readonly string[], kunci: string[]): { rows: BarisCsv[]; headerValid: boolean } {
  const semua = parseCsv(text.replace(/^﻿/, ''));
  if (semua.length < 2) return { rows: [], headerValid: false };
  const header = semua[0].map((h) => h.trim().toLowerCase().replace(/\s+/g, '_'));
  if (!kunci.some((k) => header.includes(k))) return { rows: [], headerValid: false };

  const idx = kolom.map((k) => [k, header.indexOf(k)] as const).filter(([, i]) => i >= 0);
  const rows: BarisCsv[] = [];
  semua.slice(1).forEach((r, i) => {
    if (!r.some((c) => c.trim() !== '')) return;
    const row: BarisCsv = { baris: i + 2 };
    for (const [k, j] of idx) {
      const v = (r[j] ?? '').trim();
      if (v) row[k] = v;
    }
    rows.push(row);
  });
  return { rows, headerValid: true };
}

export const ringkasImpor = (h: HasilImporFarmasi) =>
  `${h.dibuat} baru, ${h.diperbarui} diperbarui, ${h.tidakBerubah} tanpa perubahan, ${h.gagal.length} gagal`;

/**
 * Kirim baris bertahap (DB remote lambat: batch kecil agar tidak kena batas waktu server).
 * Hasil tiap batch digabung; berhenti bila satu batch gagal total (mis. jaringan/izin).
 */
export async function imporBertahap(
  rows: BarisCsv[],
  kirim: (batch: BarisCsv[]) => Promise<HasilImporFarmasi>,
  onProgres: (terkirim: number, total: number) => void,
  ukuranBatch = 50,
): Promise<HasilImporFarmasi> {
  const total: HasilImporFarmasi = { dibuat: 0, diperbarui: 0, tidakBerubah: 0, gagal: [] };
  for (let i = 0; i < rows.length; i += ukuranBatch) {
    onProgres(i, rows.length);
    const h = await kirim(rows.slice(i, i + ukuranBatch));
    total.dibuat += h.dibuat;
    total.diperbarui += h.diperbarui;
    total.tidakBerubah += h.tidakBerubah;
    total.gagal.push(...h.gagal);
  }
  return total;
}
