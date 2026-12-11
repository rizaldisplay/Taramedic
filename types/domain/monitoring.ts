// Monitoring Pendaftaran & Kunjungan. Kontrak = RegistrationMonitoringController di backend.
import type { PaginationMeta } from './pasien';

type StatusMonitoring =
  | 'Terjadwal'
  | 'Belum Dibuat Kunjungan'
  | 'Menunggu'
  | 'Sedang Dilayani'
  | 'Selesai'
  | 'Tidak Hadir'
  | 'Dibatalkan';

interface MonitoringRow {
  /** 'kunjungan-1' | 'jadwal-2' | 'antrean-3' */
  id: string;
  sumber: 'kunjungan' | 'jadwal' | 'antrean';
  /** YYYY-MM-DD */
  tanggal: string;
  /** null untuk tiket antrean yang belum dibuatkan kunjungan */
  pasien: { id: number; nama: string; nomorRM: string } | null;
  nomorAntrean: string | null;
  /** HH:mm */
  waktuAmbil: string | null;
  waktuPanggil: string | null;
  waktuDaftar: string | null;
  jadwal: { kode: string; jam: string } | null;
  poli: string | null;
  dokter: string | null;
  nomorKunjungan: string | null;
  status: StatusMonitoring;
  keterangan: string | null;
  poliId: number | null;
  dokterId: number | null;
}

type RingkasanMonitoring = { total: number } & Record<StatusMonitoring, number>;

interface MonitoringResponse {
  data: MonitoringRow[];
  meta: PaginationMeta;
  ringkasan: RingkasanMonitoring;
  periode: { dari: string; sampai: string };
}

export type { StatusMonitoring, MonitoringRow, RingkasanMonitoring, MonitoringResponse };
