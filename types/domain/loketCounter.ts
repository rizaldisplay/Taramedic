// Master data Loket / Counter pelayanan (pendaftaran, poli, farmasi, kasir).

export type TipeLoket = 'Ruang Pendaftaran' | 'Ruang Poli' | 'Ruang Farmasi' | 'Ruang Kasir';
export type StatusLoket = 'Aktif' | 'Nonaktif';

export interface LoketForm {
  code: string;
  nama: string;
  tipe: TipeLoket | '';
  deskripsi: string;
  status: StatusLoket;
  /** ID poli pemilik loket sebagai string ('' = tanpa unit) — menentukan layar monitor unit. */
  poliId: string;
}

export type LoketErrors = Partial<Record<keyof LoketForm, string>>;

export interface LoketItem {
  id: number;
  code: string;
  nama: string;
  tipe: TipeLoket;
  deskripsi: string | null;
  status: StatusLoket;
  poliId: number | null;
  poliNama: string | null;
}

export interface LoketListResponse {
  data: LoketItem[];
  meta: { currentPage: number; lastPage: number; perPage: number; total: number };
  ringkasan: { aktif: number; total: number };
}

export interface LoketOptions {
  tipe: { value: TipeLoket; label: string }[];
  /** Poli aktif untuk pilihan "Unit / Poli". */
  poli: { value: number; label: string }[];
}

/* ---------------------------------------------------------------------------
 * Papan loket (GET /loket-counter/papan) — field tambahan LoketItem saat dimuat lengkap.
 * ------------------------------------------------------------------------- */

export interface LayananAntrean {
  id: number;
  /** Huruf awalan nomor antrean, mis. A. */
  kode: string;
  nama: string;
  aktif: boolean;
}

export interface LoketPapan extends LoketItem {
  urutan: number;
  layanan: LayananAntrean[];
  dipakaiOleh: { nama: string; sejak: string | null } | null;
  dilayaniHariIni: number;
}

export interface RingkasanPapanLoket {
  total: number;
  aktif: number;
  dipakai: number;
  perTipe: Record<TipeLoket, { total: number; aktif: number }>;
}

export interface PapanLoketResponse {
  data: LoketPapan[];
  ringkasan: RingkasanPapanLoket;
  opsiLayanan: LayananAntrean[];
}
