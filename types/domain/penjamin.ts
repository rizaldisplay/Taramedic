// Master Penjamin (GET|POST /master-penjamin, PUT|DELETE /master-penjamin/{id}, PATCH {id}/status).

/** Jenis tarif = penjamin tarif internal (`App\Enums\Tarif\Penjamin`). */
export type JenisTarifPenjamin = 'umum' | 'bpjs' | 'asuransi';
export type StatusPenjamin = 'aktif' | 'nonaktif';

export interface PenjaminItem {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string | null;
  jenisTarif: JenisTarifPenjamin;
  jenisTarifLabel: string;
  status: StatusPenjamin;
  diperbaruiOleh: string | null;
  diperbaruiAt: string | null;
}

export interface RingkasanPenjamin {
  total: number;
  aktif: number;
  nonaktif: number;
}

export interface PenjaminListResponse {
  data: PenjaminItem[];
  meta: { currentPage: number; lastPage: number; perPage: number; totalData: number };
  ringkasan: RingkasanPenjamin;
  opsiJenisTarif: { value: JenisTarifPenjamin; label: string }[];
}

export interface PayloadPenjamin {
  kode: string;
  nama: string;
  deskripsi: string;
  jenisTarif: JenisTarifPenjamin;
}
