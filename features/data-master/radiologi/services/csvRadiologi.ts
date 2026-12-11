import type {
  Halaman,
  JenisReferensiRadiologi,
  KebutuhanKontras,
  OpsiRadiologi,
  PemeriksaanRadiologi,
  ReferensiRadiologi,
  RuteKontras,
  SimpanPemeriksaanPayload,
  SimpanReferensiPayload,
} from '@/types/domain/radiologi';
import type { RadiologyCatalogTabKey } from '../components/katalogTabs';

type Sel = string | number | boolean | null | undefined;

// ---- Format CSV ----

const kutip = (v: Sel) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function buatCsv(header: string[], rows: Sel[][]): string {
  return [header, ...rows].map((r) => r.map(kutip).join(',')).join('\n');
}

/** Parser CSV sederhana (mendukung tanda kutip & koma di dalam kutip). Key = nama kolom header (huruf kecil). */
export function bacaCsv(text: string): Record<string, string>[] {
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
    else if (c === ',') {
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
  const bersih = rows.filter((r) => r.some((c) => c.trim() !== ''));
  if (bersih.length < 2) return [];
  const header = bersih[0].map((h) => h.replace(/^﻿/, '').trim().toLowerCase());
  return bersih.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
}

export function unduhCsv(namaFile: string, isi: string) {
  // BOM agar Excel membaca UTF-8 dengan benar.
  const blob = new Blob(['﻿' + isi], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = namaFile;
  link.click();
  URL.revokeObjectURL(url);
}

/** Ambil semua halaman (limit 100) untuk ekspor. */
export async function ambilSemua<T>(fetchPage: (page: number) => Promise<Halaman<T>>): Promise<T[]> {
  const out: T[] = [];
  for (let page = 1; page <= 200; page++) {
    const res = await fetchPage(page);
    out.push(...res.data);
    if (page >= res.meta.lastPage) break;
  }
  return out;
}

// ---- Definisi kolom per tab ----

const status = (aktif: boolean) => (aktif ? 'aktif' : 'nonaktif');

export function kolomPemeriksaan(mapping: boolean, opsi: OpsiRadiologi) {
  const proyeksi = (ids: number[]) => ids.map((id) => opsi.proyeksi.find((p) => p.id === id)?.kode).filter(Boolean).join('|');
  if (mapping) {
    return {
      header: ['kode', 'nama', 'loinc_code', 'loinc_display', 'icd9cm_code', 'dicom', 'snomed_ct', 'status_satusehat'],
      contoh: ['XR-THORAX-PA', 'Thorax PA Erect', '24648-8', 'XR Chest PA upright', '87.44', '', '', ''],
      baris: (e: PemeriksaanRadiologi): Sel[] => [
        e.kode, e.nama, e.loincCode, e.loincDisplay, e.icd9cmCode, e.modalitas?.kodeStandar, e.lokasiAnatomi?.kodeStandar,
        e.satuSehat.status === 'siap' ? 'siap' : 'perlu_dilengkapi',
      ],
    };
  }
  return {
    header: ['kode', 'nama', 'deskripsi', 'kategori', 'modalitas_dicom', 'lokasi_anatomi', 'proyeksi', 'kontras', 'bahan_kontras', 'butuh_lateralitas', 'loinc_code', 'loinc_display', 'icd9cm_code', 'durasi_menit', 'persiapan', 'urutan', 'status'],
    contoh: ['XR-THORAX-PA', 'Thorax PA Erect', 'Radiografi thorax posisi PA erect', 'RAD-KONV', 'DX', 'THORAX', 'PA', 'tanpa', '', 'tidak', '24648-8', 'XR Chest PA upright', '87.44', '10', '', '1', 'aktif'],
    baris: (e: PemeriksaanRadiologi): Sel[] => [
      e.kode, e.nama, e.deskripsi, e.kategori?.kode, e.modalitas?.kodeStandar, e.lokasiAnatomi?.kode, proyeksi(e.proyeksiIds), e.kontras,
      e.bahanKontras?.kode, e.butuhLateralitas ? 'ya' : 'tidak', e.loincCode, e.loincDisplay, e.icd9cmCode, e.durasiMenit, e.persiapan, e.urutan, status(e.aktif),
    ],
  };
}

export function kolomReferensi(jenis: JenisReferensiRadiologi) {
  const dasar = (r: ReferensiRadiologi): Sel[] => [r.kode, r.nama];
  const ekor = (r: ReferensiRadiologi): Sel[] => [r.keterangan, r.urutan, status(r.aktif)];
  switch (jenis) {
    case 'modalitas':
      return {
        header: ['kode', 'nama', 'kode_dicom', 'keterangan', 'urutan', 'status'],
        contoh: ['DX', 'Digital Radiography', 'DX', 'Sinar-X digital', '1', 'aktif'],
        baris: (r: ReferensiRadiologi): Sel[] => [...dasar(r), r.kodeStandar, ...ekor(r)],
      };
    case 'lokasi_anatomi':
      return {
        header: ['kode', 'nama', 'snomed_code', 'snomed_display', 'keterangan', 'urutan', 'status'],
        contoh: ['THORAX', 'Thorax', '51185008', 'Thoracic structure', 'Rongga dada', '1', 'aktif'],
        baris: (r: ReferensiRadiologi): Sel[] => [...dasar(r), r.kodeStandar, r.displayStandar, ...ekor(r)],
      };
    case 'bahan_kontras':
      return {
        header: ['kode', 'nama', 'rute', 'kfa_code', 'kfa_display', 'keterangan', 'urutan', 'status'],
        contoh: ['KNT-IOHEXOL', 'Iohexol 350 mgI/mL', 'intravena', '', '', 'Kontras non-ionik rendah osmolar', '1', 'aktif'],
        baris: (r: ReferensiRadiologi): Sel[] => [...dasar(r), r.rute, r.kodeStandar, r.displayStandar, ...ekor(r)],
      };
    default:
      return {
        header: ['kode', 'nama', 'keterangan', 'urutan', 'status'],
        contoh: jenis === 'proyeksi' ? ['AP', 'Anteroposterior (AP)', 'Arah sinar dari anterior ke posterior', '1', 'aktif'] : ['RAD-KONV', 'Radiologi Konvensional (X-Ray)', 'Foto polos standar & kontras', '1', 'aktif'],
        baris: (r: ReferensiRadiologi): Sel[] => [...dasar(r), ...ekor(r)],
      };
  }
}

// ---- Baris CSV -> payload API ----

export class BarisTidakValid extends Error {}

const wajib = (r: Record<string, string>, k: string) => {
  if (!r[k]) throw new BarisTidakValid(`kolom "${k}" kosong`);
  return r[k];
};
const angka = (v: string | undefined, def = 0) => (v && !Number.isNaN(Number(v)) ? Number(v) : def);

export function payloadReferensi(jenis: JenisReferensiRadiologi, r: Record<string, string>): SimpanReferensiPayload {
  const p: SimpanReferensiPayload = {
    jenis,
    kode: wajib(r, 'kode').toUpperCase(),
    nama: wajib(r, 'nama'),
    keterangan: r.keterangan || null,
    urutan: angka(r.urutan),
  };
  if (jenis === 'modalitas') p.kodeStandar = (r.kode_dicom || r.kode).toUpperCase();
  if (jenis === 'lokasi_anatomi') {
    p.kodeStandar = r.snomed_code || null;
    p.displayStandar = r.snomed_display || null;
  }
  if (jenis === 'bahan_kontras') {
    p.rute = (r.rute || '').toLowerCase() as RuteKontras;
    p.kodeStandar = r.kfa_code || null;
    p.displayStandar = r.kfa_display || null;
  }
  return p;
}

const cariRef = (list: { id: number; kode: string; kodeStandar: string | null }[], nilai: string, label: string, pakaiStandar = false) => {
  const v = nilai.trim().toUpperCase();
  const hit = list.find((x) => x.kode.toUpperCase() === v || (pakaiStandar && (x.kodeStandar ?? '').toUpperCase() === v));
  if (!hit) throw new BarisTidakValid(`${label} "${nilai}" tidak ditemukan atau nonaktif`);
  return hit.id;
};

export function payloadPemeriksaan(r: Record<string, string>, opsi: OpsiRadiologi): SimpanPemeriksaanPayload {
  const kontras = ((r.kontras || 'tanpa').toLowerCase() as KebutuhanKontras);
  return {
    kode: wajib(r, 'kode').toUpperCase(),
    nama: wajib(r, 'nama'),
    deskripsi: r.deskripsi || null,
    aktif: r.status ? r.status.toLowerCase() !== 'nonaktif' : undefined,
    kategoriId: cariRef(opsi.kategori, wajib(r, 'kategori'), 'Kategori'),
    modalitasId: cariRef(opsi.modalitas, wajib(r, 'modalitas_dicom'), 'Modalitas', true),
    lokasiAnatomiId: r.lokasi_anatomi ? cariRef(opsi.lokasiAnatomi, r.lokasi_anatomi, 'Lokasi anatomi', true) : null,
    proyeksiIds: (r.proyeksi || '').split('|').map((s) => s.trim()).filter(Boolean).map((k) => cariRef(opsi.proyeksi, k, 'Proyeksi')),
    kontras,
    bahanKontrasId: kontras !== 'tanpa' && r.bahan_kontras ? cariRef(opsi.bahanKontras, r.bahan_kontras, 'Bahan kontras') : null,
    butuhLateralitas: ['ya', 'y', '1', 'true'].includes((r.butuh_lateralitas || '').toLowerCase()),
    loincCode: r.loinc_code || null,
    loincDisplay: r.loinc_code ? r.loinc_display || null : null,
    icd9cmCode: r.icd9cm_code || null,
    persiapan: r.persiapan || null,
    durasiMenit: r.durasi_menit ? angka(r.durasi_menit) : null,
    urutan: angka(r.urutan),
  };
}

/** Import tab Mapping: hanya memperbarui LOINC & ICD-9-CM pemeriksaan yang sudah ada (dicari dari kode). */
export function payloadMapping(r: Record<string, string>, ada: PemeriksaanRadiologi): SimpanPemeriksaanPayload {
  return {
    kode: ada.kode,
    nama: ada.nama,
    deskripsi: ada.deskripsi,
    kategoriId: ada.kategori?.id ?? 0,
    modalitasId: ada.modalitas?.id ?? 0,
    lokasiAnatomiId: ada.lokasiAnatomi?.id ?? null,
    proyeksiIds: ada.proyeksiIds,
    kontras: ada.kontras,
    bahanKontrasId: ada.bahanKontras?.id ?? null,
    butuhLateralitas: ada.butuhLateralitas,
    loincCode: r.loinc_code || null,
    loincDisplay: r.loinc_code ? r.loinc_display || null : null,
    icd9cmCode: r.icd9cm_code || ada.icd9cmCode,
    persiapan: ada.persiapan,
    durasiMenit: ada.durasiMenit,
    urutan: ada.urutan,
  };
}

export const namaFile = (tab: RadiologyCatalogTabKey, template: boolean) => `${template ? 'template' : 'export'}-radiologi-${tab}.csv`;
