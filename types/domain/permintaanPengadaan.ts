// Kontrak /api/permintaan-pengadaan/* (backend: PermintaanResource, PermintaanPengadaanService).
import type { MetaHalaman } from '@/types/domain/farmasi';

export type StatusPermintaan = 'draft' | 'menunggu_tinjauan' | 'disetujui' | 'ditolak' | 'dikonversi_po';
export type PrioritasPermintaan = 'normal' | 'tinggi' | 'urgent';
export type AksiRiwayatPermintaan =
  | 'dibuat' | 'diubah' | 'diajukan' | 'ditarik' | 'dikembalikan' | 'disetujui' | 'ditolak' | 'jadi_po' | 'po_batal';

export interface ItemPermintaan {
  id: string;
  produkId: string;
  kodeProduk: string;
  namaItem: string;
  satuan: string;
  /** Satuan dasar + kemasan aktif produk; hanya diisi untuk draf. */
  satuanOpsi: string[];
  diminta: number;
  diterima: number;
  dialokasikan: number;
}

export interface RiwayatPermintaan {
  id: string;
  tipe: AksiRiwayatPermintaan;
  judul: string;
  waktu: string | null;
  aktor: string;
  catatan: string | null;
}

export interface PermintaanPengadaan {
  id: string;
  nomor: string;
  gudang: string;
  dibutuhkanUntuk: string | null;
  prioritas: PrioritasPermintaan;
  prioritasLabel: string;
  dibutuhkanPada: string | null;
  status: StatusPermintaan;
  statusLabel: string;
  catatan: string | null;
  pemasok: { id: string; nama: string } | null;
  jumlahItem: number;
  items: ItemPermintaan[];
  /** Terbaru lebih dulu. */
  riwayat: RiwayatPermintaan[];
  pembuat: { id: string; nama: string };
  dibuatPada: string | null;
  diajukanPada: string | null;
  diputuskanPada: string | null;
  persetujuan: { id: string; nomor: string; status: string; statusLabel: string; tahapAktif: number | null } | null;
  /** PO terbaru dari permintaan ini (termasuk yang ditolak). */
  pesanan: { id: string; nomor: string; status: string; statusLabel: string } | null;
  bisaUbah: boolean;
  bisaAjukan: boolean;
  bisaHapus: boolean;
  bisaTarik: boolean;
}

export type RingkasanPermintaan = Record<StatusPermintaan | 'total', number>;

export interface DaftarPermintaan {
  data: PermintaanPengadaan[];
  meta: MetaHalaman;
  ringkasan: RingkasanPermintaan;
  bisaBuat: boolean;
  /** Pengguna boleh membuat Pesanan Pembelian. */
  bisaBuatPo: boolean;
}

export interface OpsiPermintaan {
  prioritas: { value: PrioritasPermintaan; label: string }[];
  status: { value: StatusPermintaan; label: string }[];
  pemasok: { id: string; kode: string; nama: string }[];
  gudang: string[];
  alurPersetujuanAktif: boolean;
}

export interface PayloadPermintaan {
  gudang: string;
  dibutuhkanUntuk: string | null;
  prioritas: PrioritasPermintaan;
  dibutuhkanPada: string | null;
  pemasokId: number | null;
  catatan: string | null;
  items: { produkId: number; satuan: string; jumlah: number }[];
  ajukan?: boolean;
}
