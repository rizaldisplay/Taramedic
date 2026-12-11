/** Master Laboratorium (backend `/master-laboratorium`). */

export type LabStatusKey = 'aktif' | 'nonaktif';
export type JenisHasilLab = 'numerik' | 'teks' | 'kualitatif';
export type StatusLoincLab = 'perlu_ditinjau' | 'terpetakan_lokal';

export interface RefLab {
  id: number;
  kode: string;
  nama: string;
  aktif: boolean;
}

export interface RentangRujukanLab {
  id?: number;
  kelompok: string;
  nilaiNormal: string;
  batasBawah: number | null;
  batasAtas: number | null;
  satuan: string | null;
  nilaiKritis: string | null;
}

export interface PemeriksaanLab {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string | null;
  kategori: RefLab | null;
  spesimen: (RefLab & { snomedCode: string | null }) | null;
  jenisHasil: JenisHasilLab;
  jenisHasilLabel: string;
  metode: string | null;
  waktuMenit: number;
  tampilPermintaan: boolean;
  satuan: string | null;
  status: LabStatusKey;
  loinc: {
    code: string | null;
    display: string | null;
    status: StatusLoincLab;
    divalidasiPada: string | null;
  };
  rujukan: RentangRujukanLab[];
  diperbaruiPada: string | null;
  diperbaruiOleh: string | null;
  satuSehat: {
    status: 'siap' | 'perlu_dilengkapi';
    kendala: string[];
    peringatan: string[];
  };
}

export interface KategoriLab {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string | null;
  urutan: number;
  jumlahItem: number;
  status: LabStatusKey;
}

export interface SpesimenLab {
  id: number;
  kode: string;
  nama: string;
  tabungWadah: string | null;
  volumeMinimal: string | null;
  snomedCode: string | null;
  snomedDisplay: string | null;
  jumlahItem: number;
  status: LabStatusKey;
}

export interface PaketLab {
  id: number;
  kode: string;
  nama: string;
  deskripsi: string | null;
  estimasiMenit: number | null;
  status: LabStatusKey;
  pemeriksaan: RefLab[];
}

export interface RingkasanLab {
  pemeriksaanAktif: number;
  paketPemeriksaan: number;
  pemetaanPerluDitinjau: number;
}

export interface OpsiLab {
  kategori: RefLab[];
  spesimen: RefLab[];
  jenisHasil: { value: JenisHasilLab; label: string }[];
  pemeriksaan: { id: number; kode: string; nama: string }[];
}

export interface FilterPemeriksaanLab {
  q: string;
  status: LabStatusKey | '';
  kategori: number | '';
  loinc: StatusLoincLab | '';
  page: number;
  limit: number;
}

export interface SimpanPemeriksaanLabPayload {
  kode?: string;
  nama: string;
  deskripsi: string | null;
  kategoriId: number;
  spesimenId: number;
  jenisHasil: JenisHasilLab;
  metode: string | null;
  waktuMenit: number;
  tampilPermintaan: boolean;
  satuan: string | null;
  loincCode: string | null;
  loincDisplay: string | null;
  status?: LabStatusKey;
}

export interface SimpanKategoriLabPayload {
  kode?: string;
  nama: string;
  deskripsi: string | null;
}

export interface SimpanSpesimenLabPayload {
  kode?: string;
  nama: string;
  tabungWadah: string | null;
  volumeMinimal: string | null;
  snomedCode: string | null;
  snomedDisplay: string | null;
}

export interface SimpanPaketLabPayload {
  kode?: string;
  nama: string;
  deskripsi: string | null;
  estimasiMenit: number | null;
  pemeriksaan: number[];
}

export interface BarisImporLab {
  baris: number;
  kode?: string;
  nama?: string;
  kategori?: string;
  spesimen?: string;
  jenisHasil?: string;
  metode?: string;
  waktuMenit?: string;
  permintaanDokter?: string;
  status?: string;
  loinc?: string;
  loincDisplay?: string;
  satuan?: string;
}

export interface HasilImporLab {
  dibuat: number;
  diperbarui: number;
  tidakBerubah: number;
  gagal: { baris: number; kode: string; pesan: string }[];
}
