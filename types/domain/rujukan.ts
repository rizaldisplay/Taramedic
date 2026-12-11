// Rujukan pasien. Kontrak = ReferralResource / ReferralController di backend
// (FHIR R4 ServiceRequest kategori "Patient referral", SATUSEHAT).
import type { PaginationMeta } from './pasien';

type ArahRujukan = 'masuk' | 'keluar';
type TabRujukan = 'masuk' | 'keluar' | 'riwayat';
type StatusRujukan = 'menunggu' | 'diterima' | 'selesai' | 'ditolak' | 'dibatalkan';
/** FHIR request-priority */
type PrioritasRujukan = 'routine' | 'urgent' | 'asap' | 'stat';

interface Rujukan {
  id: number;
  nomor: string;
  arah: ArahRujukan;
  pasien: { id: number; nama: string; nomorRM: string };
  poli: { id: number; nama: string } | null;
  dokter: { id: number; nama: string } | null;
  faskes: { nama: string; kode: string | null; ihs: string | null };
  dokterEksternal: string | null;
  layananTujuan: string | null;
  nomorSuratAsal: string | null;
  tanggalRujukan: string;
  tanggalDiterima: string | null;
  tanggalRencana: string | null;
  prioritas: PrioritasRujukan;
  prioritasLabel: string;
  diagnosis: { kode: string; nama: string | null } | null;
  alasan: string;
  catatan: string | null;
  status: StatusRujukan;
  statusLabel: string;
  alasanStatus: string | null;
  statusBerikutnya: { value: StatusRujukan; label: string }[];
  isRujukanBalik: boolean;
  rujukanAsal: { id: number; nomor: string } | null;
  rujukanBalik?: { id: number; nomor: string; status: string }[];
  nomorKunjungan: string | null;
  dibuatOleh: string | null;
  dibuatPada: string | null;
  satuSehat: { dikirimKlinik: boolean; siap: boolean; kendala: string[]; terkirim: boolean };
}

interface RujukanOptions {
  poli: { id: number; nama: string }[];
  dokter: { id: number; nama: string; poliId: number }[];
  prioritas: { value: PrioritasRujukan; label: string }[];
  status: { value: StatusRujukan; label: string }[];
}

interface RingkasanRujukan {
  masuk: number;
  keluar: number;
  riwayat: number;
  rujukanBalik: number;
}

interface RujukanListResponse {
  data: Rujukan[];
  meta: PaginationMeta;
  ringkasan: RingkasanRujukan;
}

interface RujukanFilter {
  status: '' | StatusRujukan;
  q: string;
  dari: string;
  sampai: string;
}

/** Payload POST /referrals (kosong = tidak diisi) */
interface RujukanForm {
  arah: ArahRujukan;
  patientId: number | null;
  poliId: string;
  dokterId: string;
  faskesNama: string;
  faskesKode: string;
  faskesIhs: string;
  dokterEksternal: string;
  layananTujuan: string;
  nomorSuratAsal: string;
  tanggalRujukan: string;
  tanggalDiterima: string;
  tanggalRencana: string;
  prioritas: PrioritasRujukan;
  diagnosisKode: string;
  diagnosisNama: string;
  alasan: string;
  catatan: string;
  rujukanAsalId: number | null;
}

type RujukanFormErrors = Partial<Record<keyof RujukanForm, string>>;

export type {
  ArahRujukan,
  TabRujukan,
  StatusRujukan,
  PrioritasRujukan,
  Rujukan,
  RujukanOptions,
  RingkasanRujukan,
  RujukanListResponse,
  RujukanFilter,
  RujukanForm,
  RujukanFormErrors,
};
