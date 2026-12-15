// Kontrak API /api/master-farmasi/* (backend: App\Http\Resources\Farmasi\*).

export interface MetaHalaman {
  currentPage: number;
  perPage: number;
  totalData: number;
  lastPage: number;
}

export interface Halaman<T> {
  data: T[];
  meta: MetaHalaman;
}

export type JenisReferensiFarmasi =
  | 'bahan_aktif'
  | 'bentuk_sediaan'
  | 'signa'
  | 'rute_pemberian'
  | 'satuan'
  | 'golongan_obat'
  | 'kategori_produk'
  | 'subkategori_produk'
  | 'formularium'
  | 'obat_khusus'
  | 'template_racikan';

export interface ReferensiFarmasi {
  id: number;
  jenis: JenisReferensiFarmasi;
  kode: string;
  nama: string;
  keterangan: string | null;
  sistemKode: string | null;
  kategori: string | null;
  approvalRequired: boolean;
  doubleCheckRequired: boolean;
  bentukSediaan: string | null;
  ringkasanBahan: string | null;
  cakupan: string | null;
  status: 'aktif' | 'nonaktif';
  diperbaruiPada: string | null;
  diperbaruiOleh: string | null;
}

export interface SimpanReferensiFarmasiPayload {
  jenis?: JenisReferensiFarmasi;
  kode: string;
  nama: string;
  keterangan?: string | null;
  kategori?: string | null;
  approvalRequired?: boolean;
  doubleCheckRequired?: boolean;
  bentukSediaan?: string | null;
  ringkasanBahan?: string | null;
  cakupan?: string | null;
  aktif?: boolean;
}

export interface Produsen {
  id: number;
  kode: string;
  nama: string;
  negaraAsal: string | null;
  telepon: string | null;
  email: string | null;
  alamat: string | null;
  pemasokKode: string | null;
  pemasokNama: string | null;
  keterangan: string | null;
  status: 'Aktif' | 'Nonaktif';
}

export interface SimpanProdusenPayload {
  nama: string;
  negaraAsal?: string | null;
  telepon?: string | null;
  email?: string | null;
  alamat?: string | null;
  pemasokKode?: string | null;
  pemasokNama?: string | null;
  keterangan?: string | null;
  aktif?: boolean;
}

export type KelasProdukFarmasi = 'Obat' | 'BMHP' | 'Alkes';
/** Nilai backend (StatusFormularium). */
export type StatusFormulariumApi = 'Formularium' | 'Non-formularium' | 'Perlu persetujuan';
export type RutePemberianApi = 'Inhalasi' | 'Intramuskular' | 'Intravena' | 'Oral' | 'Topikal';

export interface KesiapanSatuSehat {
  status: 'siap' | 'perlu_dilengkapi' | 'tidak_berlaku';
  kendala: string[];
  saran: string[];
}

export interface KemasanProduk {
  id: number;
  satuan: string;
  kode: string;
  isi: number;
  status: 'Aktif' | 'Diarsipkan';
}

export interface ProdukFarmasi {
  id: number;
  kfaCode: string | null;
  kodeLokal: string;
  nama: string;
  namaGenerik: string | null;
  merek: string | null;
  kelas: KelasProdukFarmasi;
  bahanAktif: string | null;
  kekuatan: string | null;
  satuanKekuatan: string | null;
  bentukSediaan: string;
  golongan: string | null;
  kategori: string | null;
  produsenId: number | null;
  produsen: string | null;
  statusFormularium: StatusFormulariumApi;
  jenisProduk: 'Generik' | 'Merek' | 'Racikan';
  nomorRegistrasi: string | null;
  satuanDasar: string | null;
  rute: RutePemberianApi[];
  status: 'Aktif' | 'Diarsipkan';
  kemasan: KemasanProduk[];
  satusehat: KesiapanSatuSehat | null;
}

export interface SimpanProdukPayload {
  kelas: KelasProdukFarmasi;
  kfaCode: string | null;
  kodeLokal: string | null;
  nama: string;
  namaGenerik: string;
  merek: string | null;
  bahanAktif: string | null;
  kekuatan: string;
  satuanKekuatan: string;
  bentukSediaan: string;
  golongan: string | null;
  kategori: string | null;
  produsenId: number | null;
  statusFormularium: StatusFormulariumApi;
  jenisProduk: 'Generik' | 'Merek' | 'Racikan';
  nomorRegistrasi: string | null;
  satuanDasar: string;
  rute: RutePemberianApi[];
}

export interface DetailSatuSehatProduk {
  status: KesiapanSatuSehat['status'];
  berlaku: boolean;
  kendala: string[];
  saran: string[];
  resource: Record<string, unknown> | null;
}

export type PenjaminFarmasi = 'Umum' | 'BPJS Kesehatan' | 'Asuransi Swasta';
export type StatusTarifFarmasi = 'Aktif' | 'Nonaktif' | 'Diarsipkan';

export interface TarifFarmasi {
  id: number;
  produkId: number;
  kodeObat: string;
  namaObat: string;
  penjamin: PenjaminFarmasi;
  satuan: string;
  tarif: number;
  diskonPersen: number;
  pajakPersen: number;
  jenisPajak: 'none' | 'ppn' | 'pph';
  perlakuanPajak: string;
  berlakuMulai: string;
  berlakuSampai: string | null;
  sumber: string | null;
  catatan: string | null;
  status: StatusTarifFarmasi;
}

export interface SimpanTarifPayload {
  produkId: number;
  penjamin: PenjaminFarmasi;
  satuan: string;
  tarif: number;
  diskonPersen: number;
  pajakPersen: number;
  jenisPajak: 'none' | 'ppn' | 'pph';
  perlakuanPajak: string;
  berlakuMulai: string;
  berlakuSampai: string | null;
  sumber: string | null;
  catatan: string | null;
  status: StatusTarifFarmasi;
}

export interface RiwayatTarifFarmasi {
  id: number;
  waktu: string | null;
  tarifId: number;
  kodeObat: string;
  namaObat: string;
  penjamin: PenjaminFarmasi;
  satuan: string;
  jenisPerubahan: 'Tarif Baru' | 'Perubahan Tarif' | 'Perubahan Status';
  tarifLama: number | null;
  tarifBaru: number;
  masaBerlaku: string;
  statusBaru: string;
  keterangan: string;
  oleh: string;
}

export interface OpsiItem {
  id: number;
  kode: string;
  nama: string;
}

export interface OpsiProdukTarif {
  id: number;
  kode: string;
  nama: string;
  satuanDasar: string | null;
  kemasan: string[];
}

export interface OpsiFarmasi {
  bentukSediaan: OpsiItem[];
  satuan: OpsiItem[];
  golonganObat: OpsiItem[];
  kategoriProduk: OpsiItem[];
  rutePemberian: OpsiItem[];
  produsen: OpsiItem[];
}

export interface RingkasanFarmasi {
  referensi: Record<JenisReferensiFarmasi, { total: number; aktif: number }>;
  produk: { total: number; aktif: number; diarsipkan: number; siapSatuSehat: number };
  produsen: { total: number; aktif: number };
}

export interface HasilImporFarmasi {
  dibuat: number;
  diperbarui: number;
  tidakBerubah: number;
  gagal: { baris: number; kode: string; pesan: string }[];
}
