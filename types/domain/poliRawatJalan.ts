/** Kontrak API /poli-rawat-jalan (lihat PoliVisitResource & VisitStatus di backend). */

export type StatusPoli = 'Terdaftar' | 'Dipanggil' | 'Dilewati' | 'Dilayani' | 'Selesai' | 'Batal';

export interface OpsiPoli {
  id: number;
  nama: string;
  /** Nilai `unit` untuk layar TV (/kiosq-antrian?unit=...). */
  unitLayar: string;
  ruang: { id: number; nama: string }[];
  dokter: { id: number; nama: string }[];
}

export interface KunjunganPoli {
  id: number;
  nomorAntrean: string | null;
  nomorKunjungan: string;
  pasien: {
    id: number;
    nama: string;
    nomorRM: string;
    jenisKelamin: 'L' | 'P' | null;
    usia: string | null;
  } | null;
  penjamin: string | null;
  prioritas: 'Normal' | 'Prioritas' | 'Darurat' | null;
  caraMasuk: string | null;
  poli: { id: number; nama: string } | null;
  dokter: { id: number; nama: string } | null;
  ruang: { id: number; nama: string } | null;
  status: StatusPoli;
  statusLabel: string;
  statusFhir: 'arrived' | 'in-progress' | 'finished' | 'cancelled';
  bisaDipanggil: boolean;
  statusBerikutnya: { value: StatusPoli; label: string }[];
  jumlahPanggil: number;
  waktuDaftar: string | null;
  waktuPanggil: string | null;
  waktuMulai: string | null;
  waktuSelesai: string | null;
  menitTunggu: number | null;
  jadwal: { kode: string; jam: string } | null;
  alasanBatal: string | null;
}

export interface RingkasanPoli {
  total: number;
  menunggu: number;
  dipanggil: number;
  dilewati: number;
  dilayani: number;
  selesai: number;
  batal: number;
  rataTunggu: number | null;
}

export interface WorklistPoli {
  data: KunjunganPoli[];
  tanggal: string;
  ringkasan: RingkasanPoli;
}
