/** Referensi klinis sistem — kontrak = backend `ReferensiKlinisResource` (/master-referensi-klinis). */

export type KelompokReferensiKlinis =
  | 'kesadaran'
  | 'observasi_vital'
  | 'nyeri'
  | 'zona_anatomi'
  | 'rute_obat'
  | 'triase';

export type ReferensiSortFieldKey = 'nama' | 'kelompok' | 'kode';
export type StatusSatuSehatReferensi = 'siap' | 'perlu_dilengkapi' | 'lokal';

export interface CodingFhir {
  system: string;
  code: string;
  display: string;
}

export interface ReferensiKlinisItem {
  id: number;
  kelompok: KelompokReferensiKlinis;
  kelompokLabel: string;
  kode: string;
  nama: string;
  deskripsi: string | null;
  satuan: string | null;
  satuanUcum: string | null;
  tampilan: string | null;
  aktif: boolean;
  standar: {
    nama: string | null;
    system: string | null;
    code: string | null;
    display: string | null;
  };
  satuSehat: {
    status: StatusSatuSehatReferensi;
    pemakaian: string;
    kendala: string[];
    peringatan: string[];
    coding: CodingFhir | null;
    fhir: Record<string, unknown> | null;
  };
  diperbaruiPada: string | null;
}

export interface OpsiKelompokReferensi {
  kode: KelompokReferensiKlinis;
  label: string;
  standar: string | null;
  pemakaian: string;
  jumlah: number;
}

export interface FilterReferensiKlinis {
  q: string;
  kelompok: '' | KelompokReferensiKlinis;
  urut: ReferensiSortFieldKey;
  arah: 'asc' | 'desc';
  page: number;
  limit: number;
}
