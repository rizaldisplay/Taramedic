// Penjadwalan kunjungan. Kontrak = AppointmentResource / AppointmentController di backend.
// Kode status & jenis mengikuti FHIR R4 Appointment (SATUSEHAT).

/** FHIR AppointmentStatus */
type StatusJadwal = 'booked' | 'arrived' | 'fulfilled' | 'cancelled' | 'noshow';

/** FHIR appointmentType (HL7 v2-0276) */
type JenisJadwal = 'FOLLOWUP' | 'ROUTINE' | 'CHECKUP';

/** FHIR SlotStatus */
type StatusSlot = 'free' | 'busy' | 'busy-unavailable';

interface JadwalKunjungan {
  id: number;
  kode: string;
  /** YYYY-MM-DD */
  tanggal: string;
  /** HH:mm */
  jamMulai: string;
  jamSelesai: string;
  durasiMenit: number;
  status: StatusJadwal;
  statusLabel: string;
  jenis: JenisJadwal;
  jenisLabel: string;
  pasien: { id: number; nama: string; nomorRM: string };
  poli: { id: number; nama: string };
  dokter: { id: number; nama: string };
  lokasi: string | null;
  catatan: string | null;
  alasanBatal: string | null;
  nomorKunjungan: string | null;
  satuSehat: { siap: boolean; kendala: string[]; terkirim: boolean };
}

interface OpsiValue<T extends string = string> {
  value: T;
  label: string;
}

interface JadwalOptions {
  poli: { id: number; nama: string }[];
  dokter: { id: number; nama: string; poliId: number; punyaJadwal: boolean }[];
  lokasi: { id: number; nama: string; poliId: number | null }[];
  jenis: OpsiValue<JenisJadwal>[];
  status: OpsiValue<StatusJadwal>[];
  horizonHari: number;
}

interface SlotJadwal {
  jamMulai: string;
  jamSelesai: string;
  status: StatusSlot;
}

interface SlotResponse {
  tanggal: string;
  hari: string;
  jadwal: { jamMulai: string; jamSelesai: string; durasi: number; kuota: number | null } | null;
  terisi: number;
  slots: SlotJadwal[];
}

interface RingkasanJadwal {
  tanggal: string;
  hariIni: JadwalKunjungan[];
  totalHariIni: number;
  mendatang: JadwalKunjungan[];
  totalMendatang: number;
}

interface JadwalForm {
  patientId: number | null;
  poliId: string;
  dokterId: string;
  lokasiId: string;
  jenis: JenisJadwal | '';
  /** YYYY-MM-DD */
  tanggal: string;
  /** HH:mm */
  jamMulai: string;
  catatan: string;
}

type JadwalFormErrors = Partial<Record<keyof JadwalForm, string>>;

interface JadwalListFilter {
  tanggal: string;
  status: '' | StatusJadwal;
  q: string;
}

export type {
  StatusJadwal,
  JenisJadwal,
  StatusSlot,
  JadwalKunjungan,
  JadwalOptions,
  SlotJadwal,
  SlotResponse,
  RingkasanJadwal,
  JadwalForm,
  JadwalFormErrors,
  JadwalListFilter,
};
