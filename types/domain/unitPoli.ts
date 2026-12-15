// Master data Unit & Poli (scope layanan dan filter antrean).

export type JenisUnit = 'Poli' | 'Penunjang' | 'Rawat Inap' | 'Administrasi' | 'Lainnya';
export type StatusUnit = 'Aktif' | 'Nonaktif';

export interface UnitPoliForm {
  kode: string;
  nama: string;
  jenis: JenisUnit | '';
  fasyankesId: string;
  deskripsi: string;
  untukAntrean: boolean;
  status: StatusUnit;
}

export type UnitPoliErrors = Partial<Record<keyof UnitPoliForm, string>>;

export interface UnitPoliItem {
  id: number;
  kode: string;
  nama: string;
  jenis: JenisUnit;
  fasyankesId: string | null;
  fasyankesNama: string | null;
  deskripsi: string | null;
  untukAntrean: boolean;
  status: StatusUnit;
  modeLayanan?: ModeLayanan;
  kuotaHarian?: number | null;
}

export interface UnitPoliListResponse {
  data: UnitPoliItem[];
  meta: { currentPage: number; lastPage: number; perPage: number; total: number };
  ringkasan: RingkasanUnitPoli;
}

export interface RingkasanUnitPoli {
  aktif: number;
  total: number;
  /** Rincian per jenis (tidak terpengaruh filter). Opsional untuk klien lama. */
  perJenis?: Record<JenisUnit, { total: number; aktif: number }>;
}

/** GET /unit-poli/{id}/keterkaitan */
export interface KeterkaitanUnitPoli {
  dokter: { id: number; nama: string; aktif: boolean }[];
  penempatan: { id: number; nama: string; peran: string; jabatan: string | null }[];
  loket: { id: number; nama: string; aktif: boolean }[];
  lokasi: { id: number; kode: string | null; nama: string; aktif: boolean }[];
  akunStaf: number;
}

/** POST /unit-poli/import */
export interface HasilImporUnitPoli {
  dibuat: number;
  diubah: number;
  gagal: { baris: number; kode: string; pesan: string }[];
}

export interface UnitPoliOptions {
  fasyankes: { value: string; label: string }[];
}

/* ---------------------------------------------------------------------------
 * Pengaturan unit (GET|PUT /unit-poli/{id}/pengaturan)
 * ------------------------------------------------------------------------- */

export type ModeLayanan = 'walk_in' | 'terjadwal' | 'hybrid';

export interface PetugasUnit {
  id: number;
  nama: string;
  username: string;
  peran: string;
  profesi: string | null;
  jabatan: string | null;
  aktif: boolean;
  unitKerjaId: number | null;
  unitKerja: string | null;
}

export interface PengaturanUnit {
  modeLayanan: ModeLayanan;
  /** null = tanpa batas. */
  kuotaHarian: number | null;
  kunjunganHariIni: number;
  petugas: PetugasUnit[];
  tenagaKesehatan: { id: number; nama: string; peran: string; jabatan: string | null }[];
  dokter: { id: number; nama: string; aktif: boolean }[];
}

export interface OpsiModeLayanan {
  value: ModeLayanan;
  label: string;
  keterangan: string;
}
