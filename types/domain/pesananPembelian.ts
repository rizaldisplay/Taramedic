// Kontrak /api/pesanan-pembelian/* (backend: PesananResource, PesananPembelianService).
import type { MetaHalaman } from '@/types/domain/farmasi';
import type { ProdukOpsi } from '@/types/domain/pemasok';

export type StatusPesanan = 'draft' | 'diajukan' | 'disetujui' | 'ditolak' | 'diterima_sebagian' | 'diterima_penuh' | 'ditutup';
export type AksiRiwayatPesanan = 'dibuat' | 'diubah' | 'diajukan' | 'ditarik' | 'dikembalikan' | 'disetujui' | 'ditolak' | 'ditutup';

export interface ItemPesanan {
  id: string;
  produkId: string;
  kodeProduk: string;
  namaProduk: string;
  satuan: string;
  /** Satuan dasar + kemasan aktif produk; hanya diisi untuk draf. */
  satuanOpsi: string[];
  hargaSatuan: number;
  dipesan: number;
  diterima: number;
}

export interface RiwayatPesanan {
  id: string;
  tipe: AksiRiwayatPesanan;
  judul: string;
  waktu: string | null;
  aktor: string;
  catatan: string | null;
}

export interface PenerimaanPesanan {
  id: string;
  nomorGr: string;
  statusLabel: string;
  waktu: string | null;
  ringkasan: string;
}

export interface PesananPembelian {
  id: string;
  nomor: string;
  pemasok: { id: string; kode: string; nama: string; tempoHari: number | null };
  permintaan: { id: string; nomor: string } | null;
  gudang: string;
  tanggalDiharapkan: string | null;
  catatan: string | null;
  subtotal: number;
  diskon: number;
  ppn: number;
  total: number;
  status: StatusPesanan;
  statusLabel: string;
  jumlahBaris: number;
  items: ItemPesanan[];
  /** Diisi modul Penerimaan barang (belum ada): selalu kosong. */
  riwayatPenerimaan: PenerimaanPesanan[];
  /** Terbaru lebih dulu. */
  riwayat: RiwayatPesanan[];
  pembuat: { id: string; nama: string };
  dibuatPada: string | null;
  diajukanPada: string | null;
  diputuskanPada: string | null;
  ditutupPada: string | null;
  alasanTutup: string | null;
  persetujuan: { id: string; nomor: string; status: string; statusLabel: string; tahapAktif: number | null } | null;
  bisaUbah: boolean;
  bisaAjukan: boolean;
  bisaHapus: boolean;
  bisaTarik: boolean;
  bisaTutup: boolean;
}

export type RingkasanPesanan = Record<StatusPesanan | 'total', number>;

export interface DaftarPesanan {
  data: PesananPembelian[];
  meta: MetaHalaman;
  ringkasan: RingkasanPesanan;
  bisaBuat: boolean;
}

export interface PermintaanSiapPo {
  id: string;
  nomor: string;
  gudang: string;
  dibutuhkanPada: string | null;
  pemasokId: string | null;
  items: { produkId: string; kodeProduk: string; namaItem: string; satuan: string; satuanOpsi: string[]; jumlah: number }[];
}

export interface OpsiPesanan {
  status: { value: StatusPesanan; label: string }[];
  pemasok: { id: string; kode: string; nama: string; tempoHari: number | null }[];
  gudang: string[];
  permintaanSiap: PermintaanSiapPo[];
  alurPersetujuanAktif: boolean;
}

/** Produk Master Farmasi + harga beli mapping pemasok terpilih per satuan. */
export interface ProdukOpsiPesanan extends ProdukOpsi {
  harga: Record<string, number>;
}

export interface PayloadPesanan {
  pemasokId: number;
  gudang: string;
  tanggalDiharapkan: string | null;
  catatan: string | null;
  diskon: number;
  ppn: number;
  permintaanId?: number | null;
  items: { produkId: number; satuan: string; hargaSatuan: number; jumlah: number }[];
  ajukan?: boolean;
}
