import { parseCsv } from '@/features/data-master/klinis/diagnosis/services/csvDiagnosis';
import type { BarisImporTindakan } from '@/types/domain/tindakan';

export { unduhBlob } from '@/features/data-master/klinis/diagnosis/services/csvDiagnosis';

export const TEMPLATE_CSV_TINDAKAN =
  'kode,nama_tindakan,kategori,unit_scope,profesi,icd9_cm,icd9_display,kptl,snomed_ct,tarif_umum,tarif_bpjs,status,ringkasan\n' +
  'TND-0001,Pemeriksaan fisik umum,Pemeriksaan,Semua unit,Dokter Umum,89.7,General physical examination,,,60000,,aktif,Pemeriksaan fisik menyeluruh\n';

type Kolom = keyof Omit<BarisImporTindakan, 'baris'>;

/** Nama kolom yang diterima (template sendiri + variasi umum). */
const ALIAS: Record<Kolom, string[]> = {
  kode: ['kode', 'kode_tindakan', 'code'],
  nama: ['nama_tindakan', 'nama', 'tindakan', 'name'],
  kategori: ['kategori', 'category'],
  unitScope: ['unit_scope', 'unit', 'scope', 'poli', 'unit/scope'],
  profesi: ['profesi', 'profesi_berwenang'],
  icd9cm: ['icd9_cm', 'icd9cm', 'icd9', 'icd-9-cm', 'icd_9_cm'],
  icd9cmDisplay: ['icd9_display', 'icd9cm_display', 'nama_icd9'],
  kptl: ['kptl', 'kode_kptl'],
  snomed: ['snomed_ct', 'snomed', 'snomedct'],
  tarifUmum: ['tarif_umum', 'umum', 'tarif'],
  tarifBpjs: ['tarif_bpjs', 'bpjs'],
  status: ['status'],
  ringkasan: ['ringkasan', 'deskripsi', 'keterangan'],
};

export function bacaCsvTindakan(text: string): { rows: BarisImporTindakan[]; headerValid: boolean } {
  const semua = parseCsv(text.replace(/^﻿/, ''));
  if (semua.length < 2) return { rows: [], headerValid: false };
  const header = semua[0].map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(
    (Object.keys(ALIAS) as Kolom[]).map((k) => [k, header.findIndex((h) => ALIAS[k].includes(h))]),
  ) as Record<Kolom, number>;
  if (idx.kode < 0 && idx.nama < 0) return { rows: [], headerValid: false };

  const rows: BarisImporTindakan[] = [];
  semua.slice(1).forEach((r, i) => {
    if (!r.some((c) => c.trim() !== '')) return;
    const row: BarisImporTindakan = { baris: i + 2 };
    (Object.keys(ALIAS) as Kolom[]).forEach((k) => {
      const v = idx[k] >= 0 ? (r[idx[k]] ?? '').trim() : '';
      if (v) row[k] = v;
    });
    rows.push(row);
  });
  return { rows, headerValid: true };
}
