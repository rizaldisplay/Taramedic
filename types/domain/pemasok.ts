// Kontrak /api/pemasok/* (backend PemasokResource / MappingResource).
import type { MetaHalaman } from './farmasi';

export type PemasokStatus = 'aktif' | 'nonaktif';
/** Nilai App\Enums\Pengadaan\JenisPemasok; label dari `opsi.jenis`. */
export type JenisPemasok = 'produsen' | 'distributor' | 'pbf';

export interface PemasokItem {
  id: string;
  kode: string;
  nama: string;
  jenis: JenisPemasok;
  jenisLabel: string;
  telepon: string | null;
  email: string | null;
  alamat: string | null;
  tempoHari: number;
  status: PemasokStatus;
  jumlahMappingAktif?: number;
}

export interface ProductMappingItem {
  id: string;
  produkId: string;
  produkNama: string;
  kodeProduk: string;
  produkAktif: boolean;
  pemasokId: string;
  pemasokNama: string;
  pemasokAktif: boolean;
  hargaBeli: number;
  satuan: string;
  moq: number;
  leadTimeHari: number | null;
  status: PemasokStatus;
}

export interface RingkasanStatus {
  total: number;
  aktif: number;
  nonaktif: number;
}

export interface DaftarPemasok<T> {
  data: T[];
  meta: MetaHalaman;
  ringkasan: RingkasanStatus;
  bisaKelola: boolean;
}

export interface OpsiPemasok {
  pemasok: { id: string; kode: string; nama: string; status: PemasokStatus }[];
  jenis: { value: JenisPemasok; label: string }[];
}

export interface ProdukOpsi {
  id: string;
  kode: string;
  nama: string;
  kelas: string;
  satuan: string[];
}
