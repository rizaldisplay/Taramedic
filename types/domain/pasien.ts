import type { JenisKelamin, Pendaftaran } from './pendaftaran';

interface SatuSehatInfo {
  statusTerhubung: boolean;
  ihsNumber: string | null;
  /** Sudah diformat backend, mis. "16-08-2026 07:58 WIB" */
  lastSyncAt: string | null;
  /** Hanya pada daftar/ringkasan: terhubung (punya IHS) | siap dikirim | perlu dilengkapi */
  kesiapan?: KesiapanSatuSehat;
}

type KesiapanSatuSehat = 'terhubung' | 'siap' | 'perlu_dilengkapi';
type AlasanNonaktif = 'duplikat' | 'meninggal' | 'lainnya';

interface InfoNonaktif {
  alasan: AlasanNonaktif | null;
  alasanLabel: string | null;
  catatan: string | null;
  /** DD-MM-YYYY HH:mm */
  pada: string | null;
}

/** GET /patients/{id}/satusehat: kendala = pasti gagal; peringatan = sebaiknya diperiksa. */
interface SatuSehatReadiness {
  status: KesiapanSatuSehat;
  ihsNumber: string | null;
  lastSyncAt: string | null;
  nikTerverifikasi: boolean;
  kendala: string[];
  peringatan: string[];
  /** Pratinjau resource FHIR Patient (berisi identitas lengkap; jangan disimpan di storage). */
  resource: Record<string, unknown>;
}

/** Satu baris hasil pencarian + data ringkas untuk panel "Data Pasien". Semua teks siap tampil. */
interface PatientListItem {
  id: number;
  nomorRM: string;
  namaLengkap: string;
  inisial: string;
  jenisKelamin: JenisKelamin;
  /** mis. "8 Tahun" */
  usiaString: string;
  /** DD-MM-YYYY */
  tanggalLahir: string;
  /** Sudah disamarkan, mis. "3271••••••••9012" */
  nik: string;
  nomorHP: string;
  alamatRingkas: string;
  isActive: boolean;
  /** Diisi bila pasien nonaktif. */
  nonaktif?: InfoNonaktif | null;
  /** "BPJS" | "UMUM" | "ASURANSI" */
  penjaminUtama: string;
  penjaminLabel: string;
  tanggalKunjunganTerakhir: string | null;
  poliKunjunganTerakhir: string | null;
  satuSehat: SatuSehatInfo;
}

/** Data lengkap (tidak disamarkan) untuk modal detail & ubah data. tanggalLahir = YYYY-MM-DD. */
interface PatientDetail extends Pendaftaran {
  wilayahNama: {
    provinsi: string;
    kabupatenKota: string;
    kecamatan: string;
    desaKelurahan: string;
  };
  isActive: boolean;
  nikTerverifikasi: boolean;
  satuSehat: SatuSehatInfo;
  tanggalRegistrasi: string;
  terakhirDiperbarui: string;
  dibuatOleh: string;
  sumberRegistrasi: string;
}

interface PaginationMeta {
  currentPage: number;
  perPage: number;
  totalData: number;
  lastPage: number;
}

type PatientStatusFilter = '' | 'aktif' | 'nonaktif';
type PatientSort = 'terbaru' | 'nama';
/** Urutan tambahan di Master Data Pasien. */
type PatientSortLengkap = PatientSort | 'terlama' | 'nama_desc' | 'no_rm';
type PatientUsiaFilter = '' | 'anak' | 'dewasa' | 'lansia';
type PatientSatuSehatFilter = '' | 'terhubung' | 'belum';

interface PatientFilters {
  status: PatientStatusFilter;
  /** '' = semua */
  jenisKelamin: '' | JenisKelamin;
  urut: PatientSort;
}

interface PatientSearchParams {
  query: string;
  page: number;
  limit: number;
  filters?: PatientFilters;
}

/** Ringkasan seluruh data pasien (tidak terpengaruh filter) untuk kartu di atas daftar. */
interface PatientSummaryCounts {
  total: number;
  aktif: number;
  tidakAktif: number;
  belumBerkunjung: number;
  baruBulanIni: number;
  terhubungSatuSehat: number;
}

interface PatientSearchResult {
  data: PatientListItem[];
  meta: PaginationMeta;
  ringkasan: PatientSummaryCounts;
}

export type {
  SatuSehatInfo,
  PatientListItem,
  PatientDetail,
  PaginationMeta,
  PatientSearchParams,
  PatientSearchResult,
  PatientFilters,
  PatientStatusFilter,
  PatientSort,
  PatientSummaryCounts,
  PatientSortLengkap,
  PatientUsiaFilter,
  PatientSatuSehatFilter,
  KesiapanSatuSehat,
  AlasanNonaktif,
  InfoNonaktif,
  SatuSehatReadiness,
};
