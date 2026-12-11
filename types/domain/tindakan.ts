/** Master tindakan — kontrak = backend `TindakanResource` (/master-tindakan). */

export type TindakanStatusKey = 'aktif' | 'nonaktif';
export type TindakanMappingStatusKey = 'perlu_review' | 'tervalidasi_lokal' | 'belum_dipetakan';
export type TindakanSortFieldKey = 'kode' | 'nama' | 'kategori' | 'tarifUmum';
export type KategoriTindakan = 'konsultasi' | 'edukasi' | 'pemeriksaan' | 'tindakan_medis' | 'tindakan_bedah';

export interface CodingTindakan {
  system: string;
  code: string;
  display: string;
}

export interface MasterTindakanItem {
  id: number;
  kode: string;
  nama: string;
  kategori: KategoriTindakan;
  kategoriLabel: string;
  ringkasan: string | null;
  status: TindakanStatusKey;
  /** null = berlaku di semua unit. */
  unit: { id: number; kode: string | null; nama: string } | null;
  profesi: { value: string; label: string }[];
  icd9cm: { code: string | null; versi: string; display: string | null };
  kptlCode: string | null;
  snomed: { code: string | null; display: string | null };
  mappingStatus: TindakanMappingStatusKey;
  billable: boolean;
  butuhBmhp: boolean;
  tarifUmum: number | null;
  tarifBpjs: number | null;
  tarifBerlakuMulai: string | null;
  sumber: string | null;
  diperbaruiPada: string | null;
  diperbaruiOleh: string | null;
  satuSehat: {
    status: 'siap' | 'perlu_dilengkapi';
    kendala: string[];
    peringatan: string[];
    category: CodingTindakan;
    coding: CodingTindakan[];
  };
}

export interface OpsiTindakan {
  kategori: { value: KategoriTindakan; label: string; snomed: string; snomedDisplay: string }[];
  poli: { id: number; kode: string | null; nama: string }[];
  profesi: { value: string; label: string }[];
  kodeBerikutnya: string;
}

export interface FilterTindakan {
  q: string;
  kategori: '' | KategoriTindakan;
  status: '' | TindakanStatusKey;
  mapping: '' | TindakanMappingStatusKey;
  /** '' = semua, 'semua' = hanya yang berlaku semua unit, angka = id poli. */
  scope: string;
  urut: TindakanSortFieldKey;
  arah: 'asc' | 'desc';
  page: number;
  limit: number;
}

export interface SimpanTindakanPayload {
  kode?: string | null;
  nama: string;
  kategori: KategoriTindakan;
  ringkasan: string | null;
  poliId: number | null;
  profesi: string[];
  icd9cmCode: string | null;
  icd9cmDisplay: string | null;
  kptlCode: string | null;
  snomedCode: string | null;
  snomedDisplay: string | null;
  mappingStatus?: TindakanMappingStatusKey;
  billable: boolean;
  butuhBmhp: boolean;
  tarifUmum: number | null;
  tarifBpjs: number | null;
}

export interface RiwayatTindakan {
  riwayat: { id: number; tanggal: string | null; aktivitas: string; oleh: string }[];
  tarif: {
    id: number;
    penjamin: 'umum' | 'bpjs';
    nominal: number;
    berlakuMulai: string | null;
    berlakuSampai: string | null;
  }[];
}

export interface BarisImporTindakan {
  baris: number;
  kode?: string;
  nama?: string;
  kategori?: string;
  unitScope?: string;
  profesi?: string;
  icd9cm?: string;
  icd9cmDisplay?: string;
  kptl?: string;
  snomed?: string;
  tarifUmum?: string;
  tarifBpjs?: string;
  status?: string;
  ringkasan?: string;
}

export interface HasilImporTindakan {
  dibuat: number;
  diperbarui: number;
  tidakBerubah: number;
  gagal: { baris: number; kode: string; pesan: string }[];
}
