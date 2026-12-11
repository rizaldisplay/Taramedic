import { parseCsv } from '@/features/data-master/klinis/diagnosis/services/csvDiagnosis';
import type { BarisImporLayanan } from '@/types/domain/layanan';

export { unduhBlob } from '@/features/data-master/klinis/diagnosis/services/csvDiagnosis';

export const TEMPLATE_CSV_LAYANAN =
  'kode,nama_layanan,deskripsi,tarif_umum,tarif_bpjs_internal,tarif_asuransi_internal,status\n' +
  'DISPENSING,Dispensing Obat,,1000,,,aktif\n';

type Kolom = keyof Omit<BarisImporLayanan, 'baris'>;

/** Nama kolom yang diterima (template sendiri + variasi umum). */
const ALIAS: Record<Kolom, string[]> = {
  kode: ['kode', 'kode_layanan', 'code'],
  nama: ['nama_layanan', 'nama', 'layanan', 'name'],
  deskripsi: ['deskripsi', 'keterangan', 'description'],
  tarifUmum: ['tarif_umum', 'umum', 'tarif'],
  tarifBpjs: ['tarif_bpjs_internal', 'tarif_bpjs', 'bpjs', 'bpjs_internal'],
  tarifAsuransi: ['tarif_asuransi_internal', 'tarif_asuransi', 'asuransi', 'asuransi_internal'],
  status: ['status'],
};

export function bacaCsvLayanan(text: string): { rows: BarisImporLayanan[]; headerValid: boolean } {
  const semua = parseCsv(text.replace(/^﻿/, ''));
  if (semua.length < 2) return { rows: [], headerValid: false };
  const header = semua[0].map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(
    (Object.keys(ALIAS) as Kolom[]).map((k) => [k, header.findIndex((h) => ALIAS[k].includes(h))]),
  ) as Record<Kolom, number>;
  if (idx.kode < 0) return { rows: [], headerValid: false };

  const rows: BarisImporLayanan[] = [];
  semua.slice(1).forEach((r, i) => {
    if (!r.some((c) => c.trim() !== '')) return;
    const row: BarisImporLayanan = { baris: i + 2 };
    (Object.keys(ALIAS) as Kolom[]).forEach((k) => {
      const v = idx[k] >= 0 ? (r[idx[k]] ?? '').trim() : '';
      if (v) row[k] = v;
    });
    rows.push(row);
  });
  return { rows, headerValid: true };
}
