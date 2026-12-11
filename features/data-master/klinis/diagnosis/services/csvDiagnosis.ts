import type { BarisImporDiagnosis } from '@/types/domain/diagnosis';

/** Nama kolom yang diterima (template sendiri & workbook e-Klaim/WHO). */
const ALIAS: Record<keyof Omit<BarisImporDiagnosis, 'baris'>, string[]> = {
  kode: ['kode', 'code', 'kode_icd', 'icd10', 'icd_10', 'kode icd-10'],
  terminologi: ['terminologi', 'sab', 'terminology'],
  versi: ['versi', 'version'],
  diagnosis: ['diagnosis', 'nama', 'str', 'display', 'deskripsi', 'description', 'nama diagnosis'],
  definisi: ['definisi', 'definition', 'keterangan'],
  status: ['status'],
};

/** Parser CSV (RFC 4180) dengan deteksi pemisah `,` atau `;` (Excel lokal Indonesia). */
export function parseCsv(text: string): string[][] {
  const barisPertama = text.split(/\r?\n/, 1)[0] ?? "";
  const sep = (barisPertama.match(/;/g)?.length ?? 0) > (barisPertama.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Baca CSV menjadi baris impor. Baris kosong dilewati; `baris` = nomor baris di file (header = 1). */
export function bacaCsvDiagnosis(text: string): { rows: BarisImporDiagnosis[]; kolomKodeAda: boolean } {
  const semua = parseCsv(text.replace(/^﻿/, ''));
  if (semua.length < 2) return { rows: [], kolomKodeAda: false };
  const header = semua[0].map((h) => h.trim().toLowerCase());
  const idx = Object.fromEntries(
    Object.entries(ALIAS).map(([k, alias]) => [k, header.findIndex((h) => alias.includes(h))]),
  ) as Record<keyof typeof ALIAS, number>;
  if (idx.kode < 0) return { rows: [], kolomKodeAda: false };

  const ambil = (r: string[], k: keyof typeof ALIAS) => (idx[k] >= 0 ? (r[idx[k]] ?? '').trim() : '');
  const rows: BarisImporDiagnosis[] = [];
  semua.slice(1).forEach((r, i) => {
    if (!r.some((c) => c.trim() !== '')) return;
    rows.push({
      baris: i + 2,
      kode: ambil(r, 'kode'),
      terminologi: ambil(r, 'terminologi') || undefined,
      versi: ambil(r, 'versi') || undefined,
      diagnosis: ambil(r, 'diagnosis'),
      definisi: ambil(r, 'definisi') || undefined,
      status: ambil(r, 'status') || undefined,
    });
  });
  return { rows, kolomKodeAda: true };
}

export function unduhBlob(namaFile: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = namaFile;
  link.click();
  URL.revokeObjectURL(url);
}
