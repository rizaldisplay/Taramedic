// Master Radiologi (selaras SATUSEHAT): referensi + katalog pemeriksaan.

export type JenisReferensiRadiologi = 'kategori' | 'modalitas' | 'proyeksi' | 'lokasi_anatomi' | 'bahan_kontras' | 'alat' | 'parameter';
export type TipeInputParameter = 'Angka' | 'Teks' | 'Pilihan';
export type KebutuhanKontras = 'tanpa' | 'dengan' | 'opsional';
export type RuteKontras = 'intravena' | 'oral' | 'rektal' | 'intraartikular' | 'lainnya';
export type StatusSatuSehatPemeriksaan = 'siap' | 'perlu_dilengkapi';

export interface ReferensiRadiologi {
  id: number;
  jenis: JenisReferensiRadiologi;
  kode: string;
  nama: string;
  keterangan: string | null;
  /** DICOM (modalitas) / SNOMED CT (lokasi anatomi) / KFA (bahan kontras) */
  kodeStandar: string | null;
  displayStandar: string | null;
  sistemKode: string | null;
  /** Khusus alat */
  modalitas: { id: number; kode: string; nama: string } | null;
  rute: RuteKontras | null;
  ruteLabel: string | null;
  merkTipe: string | null;
  nomorSeri: string | null;
  aeTitle: string | null;
  /** Khusus parameter teknis */
  satuan: string | null;
  tipeInput: TipeInputParameter | null;
  aktif: boolean;
  urutan: number;
  diperbaruiPada: string | null;
  diperbaruiOleh: string | null;
}

export interface RefRingkas {
  id: number;
  kode: string;
  nama: string;
  kodeStandar: string | null;
  aktif?: boolean;
}

export interface PemeriksaanRadiologi {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string | null;
  kategori: RefRingkas | null;
  modalitas: RefRingkas | null;
  lokasiAnatomi: RefRingkas | null;
  proyeksiIds: number[];
  kontras: KebutuhanKontras;
  kontrasLabel: string;
  bahanKontras: RefRingkas | null;
  butuhLateralitas: boolean;
  loincCode: string | null;
  loincDisplay: string | null;
  icd9cmCode: string | null;
  persiapan: string | null;
  durasiMenit: number | null;
  aktif: boolean;
  urutan: number;
  satuSehat: { status: StatusSatuSehatPemeriksaan; jumlahKendala: number };
  diperbaruiPada: string | null;
  diperbaruiOleh: string | null;
}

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

export interface HitungStatus {
  total: number;
  aktif: number;
  nonaktif: number;
}

export interface RingkasanRadiologi {
  pemeriksaan: HitungStatus & { siapSatuSehat: number; perluDilengkapi: number };
  referensi: Record<JenisReferensiRadiologi, HitungStatus>;
  satusehatTerkonfigurasi: boolean;
}

export interface OpsiRadiologi {
  kategori: RefRingkas[];
  modalitas: RefRingkas[];
  proyeksi: RefRingkas[];
  lokasiAnatomi: RefRingkas[];
  bahanKontras: RefRingkas[];
  dicom: { kode: string; nama: string }[];
  ruteKontras: { value: RuteKontras; label: string }[];
  jenis: { value: JenisReferensiRadiologi; label: string; sistemKode: string | null }[];
}

export interface KesiapanPemeriksaan {
  status: StatusSatuSehatPemeriksaan;
  kendala: string[];
  peringatan: string[];
  proyeksi: { id: number; kode: string; nama: string }[];
  fhir: Record<string, unknown>;
}

export interface SimpanReferensiPayload {
  jenis?: JenisReferensiRadiologi;
  kode: string;
  nama: string;
  keterangan?: string | null;
  urutan?: number;
  kodeStandar?: string | null;
  displayStandar?: string | null;
  rute?: RuteKontras;
  modalitasId?: number;
  merkTipe?: string | null;
  nomorSeri?: string | null;
  aeTitle?: string | null;
  satuan?: string;
  tipeInput?: TipeInputParameter;
}

export interface SimpanPemeriksaanPayload {
  kode: string;
  nama: string;
  deskripsi?: string | null;
  /** Saklar "Aktif" di form (dihilangkan = tidak diubah). */
  aktif?: boolean;
  kategoriId: number;
  modalitasId: number;
  lokasiAnatomiId: number | null;
  proyeksiIds: number[];
  kontras: KebutuhanKontras;
  bahanKontrasId: number | null;
  butuhLateralitas: boolean;
  loincCode: string | null;
  loincDisplay: string | null;
  icd9cmCode: string | null;
  persiapan: string | null;
  durasiMenit: number | null;
  urutan: number;
}
