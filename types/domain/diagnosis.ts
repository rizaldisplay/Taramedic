/** Master diagnosis ICD-10 — kontrak = backend `DiagnosisIcd10Resource` (/master-diagnosis). */

export type Icd10StatusKey = 'aktif' | 'nonaktif';
export type Icd10MappingStatusKey = 'belum_dipetakan' | 'tervalidasi_lokal';
export type Icd10SortFieldKey = 'kode' | 'diagnosis' | 'diperbarui';
export type Icd10Terminologi = 'ICD-10-WHO' | 'ICD-10-IM';
export type StatusSatuSehatDiagnosis = 'siap' | 'perlu_dilengkapi';

export interface Icd10DiagnosisItem {
  id: number;
  kode: string;
  terminologi: Icd10Terminologi;
  versi: string;
  diagnosis: string;
  definisi: string | null;
  status: Icd10StatusKey;
  mappingStatus: Icd10MappingStatusKey;
  mappingDivalidasiPada: string | null;
  mappingDivalidasiOleh: string | null;
  sumber: string | null;
  dibuatPada: string | null;
  diperbaruiPada: string | null;
  diperbaruiOleh: string | null;
  satuSehat: {
    status: StatusSatuSehatDiagnosis;
    kendala: string[];
    peringatan: string[];
    /** Coding untuk Condition.code SATUSEHAT. */
    coding: { system: string; code: string; display: string };
  };
}

export interface MetaHalaman {
  currentPage: number;
  perPage: number;
  totalData: number;
  lastPage: number;
}

export interface FilterDiagnosis {
  q: string;
  status: '' | Icd10StatusKey;
  terminologi: '' | Icd10Terminologi;
  urut: Icd10SortFieldKey;
  arah: 'asc' | 'desc';
  page: number;
  limit: number;
}

export interface TambahDiagnosisPayload {
  kode: string;
  terminologi: Icd10Terminologi;
  versi: string;
  diagnosis: string;
  definisi?: string | null;
  status?: Icd10StatusKey;
  mappingStatus?: Icd10MappingStatusKey;
}

export type UbahDiagnosisPayload = Omit<TambahDiagnosisPayload, 'kode' | 'terminologi' | 'versi'>;

export interface BarisImporDiagnosis {
  baris: number;
  kode: string;
  terminologi?: string;
  versi?: string;
  diagnosis: string;
  definisi?: string;
  status?: string;
}

export interface HasilImporDiagnosis {
  dibuat: number;
  diperbarui: number;
  tidakBerubah: number;
  gagal: { baris: number; kode: string; pesan: string }[];
}
