// Kontrak /api/divisi-jabatan/{divisi|jabatan} (backend DivisiJabatanResource / DivisiJabatanService).
import type { MetaHalaman } from './farmasi';

export type JenisMasterOrg = 'divisi' | 'jabatan';
export type StatusMasterOrg = 'aktif' | 'nonaktif';

export interface MasterDivisiItem {
  id: string;
  kode: string;
  nama: string;
  keterangan: string | null;
  status: StatusMasterOrg;
}

export interface MasterJabatanItem extends MasterDivisiItem {
  /** '' = jabatan lama yang belum dihubungkan ke divisi. */
  divisiId: string;
  namaDivisi: string;
  divisiAktif: boolean;
}

export interface RingkasanMasterOrg {
  divisi: { aktif: number; total: number };
  jabatan: { aktif: number; total: number };
}

export interface DaftarMasterOrg<T> {
  data: T[];
  meta: MetaHalaman;
  ringkasan: RingkasanMasterOrg;
  bisaKelola: boolean;
}

export interface PayloadMasterOrg {
  kode?: string;
  nama: string;
  keterangan: string;
  divisiId?: string;
}
