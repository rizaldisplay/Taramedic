/** Master Layanan (backend `/master-layanan`). Tarif internal klinik, bukan tarif resmi penjamin. */

export type LayananStatusKey = 'aktif' | 'nonaktif';
export type LayananSortFieldKey = 'kode' | 'nama' | 'tarifUmum' | 'status';
export type PenjaminLayanan = 'umum' | 'bpjs' | 'asuransi';

export interface MasterLayananItem {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string | null;
  status: LayananStatusKey;
  tarifUmum: number | null;
  tarifBpjs: number | null;
  tarifAsuransi: number | null;
  tarifBerlakuMulai: string | null;
  diperbaruiPada: string | null;
  diperbaruiOleh: string | null;
}

export interface FilterLayanan {
  q: string;
  status: LayananStatusKey | '';
  urut: LayananSortFieldKey;
  arah: 'asc' | 'desc';
  page: number;
  limit: number;
}

export interface RingkasanLayanan {
  total: number;
  aktif: number;
}

export interface SimpanLayananPayload {
  kode: string;
  nama: string;
  deskripsi: string | null;
  tarifUmum: number;
  tarifBpjs: number | null;
  tarifAsuransi: number | null;
  status?: LayananStatusKey;
}

export interface RiwayatLayanan {
  riwayat: { id: number; tanggal: string | null; aktivitas: string; oleh: string }[];
  tarif: {
    id: number;
    penjamin: PenjaminLayanan;
    nominal: number;
    berlakuMulai: string | null;
    berlakuSampai: string | null;
  }[];
}

export interface BarisImporLayanan {
  baris: number;
  kode?: string;
  nama?: string;
  deskripsi?: string;
  tarifUmum?: string;
  tarifBpjs?: string;
  tarifAsuransi?: string;
  status?: string;
}

export interface HasilImporLayanan {
  dibuat: number;
  diperbarui: number;
  tidakBerubah: number;
  gagal: { baris: number; kode: string; pesan: string }[];
}
