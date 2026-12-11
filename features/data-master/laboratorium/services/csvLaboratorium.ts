import { parseCsv } from '@/features/data-master/klinis/diagnosis/services/csvDiagnosis';
import type { BarisImporLab } from '@/types/domain/laboratorium';

export { unduhBlob } from '@/features/data-master/klinis/diagnosis/services/csvDiagnosis';

export const TEMPLATE_CSV_LAB =
  'kode_internal,nama_pemeriksaan,kategori,spesimen,jenis_hasil,metode,waktu_menit,permintaan_dokter,status,loinc,loinc_display,satuan\n' +
  'HEM-HB,Hemoglobin,Hematologi,Darah EDTA,Numerik · Kuantitatif,SLS-Hemoglobin / Fotometri,45,Tampil,aktif,718-7,Hemoglobin [Mass/volume] in Blood,g/dL\n';

type Kolom = keyof Omit<BarisImporLab, 'baris'>;

/** Nama kolom yang diterima (template sendiri + variasi umum). */
const ALIAS: Record<Kolom, string[]> = {
  kode: ['kode_internal', 'kode', 'code'],
  nama: ['nama_pemeriksaan', 'nama', 'pemeriksaan', 'name'],
  kategori: ['kategori', 'category'],
  spesimen: ['spesimen', 'specimen', 'sampel'],
  jenisHasil: ['jenis_hasil', 'tipe_hasil', 'jenis'],
  metode: ['metode', 'method'],
  waktuMenit: ['waktu_menit', 'waktu', 'tat_menit', 'tat'],
  permintaanDokter: ['permintaan_dokter', 'tampil', 'tampil_dokter'],
  status: ['status'],
  loinc: ['loinc', 'kode_loinc', 'loinc_code'],
  loincDisplay: ['loinc_display', 'nama_loinc', 'terminologi_loinc'],
  satuan: ['satuan', 'unit', 'satuan_ucum'],
};

export function bacaCsvLab(text: string): { rows: BarisImporLab[]; headerValid: boolean } {
  const semua = parseCsv(text.replace(/^﻿/, ''));
  if (semua.length < 2) return { rows: [], headerValid: false };
  const header = semua[0].map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(
    (Object.keys(ALIAS) as Kolom[]).map((k) => [k, header.findIndex((h) => ALIAS[k].includes(h))]),
  ) as Record<Kolom, number>;
  if (idx.kode < 0) return { rows: [], headerValid: false };

  const rows: BarisImporLab[] = [];
  semua.slice(1).forEach((r, i) => {
    if (!r.some((c) => c.trim() !== '')) return;
    const row: BarisImporLab = { baris: i + 2 };
    (Object.keys(ALIAS) as Kolom[]).forEach((k) => {
      const v = idx[k] >= 0 ? (r[idx[k]] ?? '').trim() : '';
      if (v) row[k] = v;
    });
    rows.push(row);
  });
  return { rows, headerValid: true };
}
