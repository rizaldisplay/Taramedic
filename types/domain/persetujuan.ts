// Kontrak API Pusat Persetujuan (backend: KotakPersetujuanController & AlurPersetujuanController).

export type StatusPengajuan = 'menunggu' | 'dikembalikan' | 'disetujui' | 'ditolak' | 'dibatalkan';
export type StatusTahap = 'menunggu' | 'aktif' | 'disetujui' | 'dikembalikan' | 'ditolak';
export type Keputusan = 'setuju' | 'kembalikan' | 'tolak';
export type TabKotak = 'kotak_masuk' | 'pengajuan_saya' | 'riwayat';
export type TipeTarget = 'peran' | 'pengguna';

export interface JenisDokumen {
  kode: string;
  label: string;
  modul: string;
}

export interface Pengajuan {
  id: number;
  nomor: string;
  nomorDokumen: string;
  judul: string;
  jenisDokumen: JenisDokumen;
  pengaju: { id: number; nama: string } | null;
  unitPengaju: string | null;
  status: StatusPengajuan;
  statusLabel: string;
  tahapAktif: number | null;
  namaTahapAktif: string | null;
  jumlahTahap: number;
  diajukanPada: string | null;
  diputuskanPada: string | null;
}

export interface TargetPenyetuju {
  type: TipeTarget;
  value: string;
  label: string;
}

export interface TahapPengajuan {
  urutan: number;
  namaTahap: string;
  status: StatusTahap;
  statusLabel: string;
  penyetuju: TargetPenyetuju[];
  diputuskanOleh: string | null;
  diputuskanPada: string | null;
  catatan: string | null;
}

export interface LogPengajuan {
  aksi: string;
  label: string;
  tahap: string | null;
  oleh: string | null;
  catatan: string | null;
  waktu: string | null;
}

export interface DetailPengajuan extends Pengajuan {
  ringkasan: string | null;
  tautan: string | null;
  versiAlur: number;
  namaAlur: string | null;
  rantai: TahapPengajuan[];
  riwayat: LogPengajuan[];
  izin: {
    keputusan: { value: Keputusan; label: string; wajibCatatan: boolean }[];
    bisaTarik: boolean;
    bisaAjukanUlang: boolean;
    pengajuSendiri: boolean;
  };
}

export interface DaftarKotak {
  data: Pengajuan[];
  jumlah: Record<TabKotak, number>;
}

// ---- Alur Persetujuan ----

export interface TahapAlur {
  nama: string;
  targets: TargetPenyetuju[];
}

export interface AlurPersetujuan {
  id: number;
  nama: string;
  aktif: boolean;
  versiTerbit: number | null;
  adaDraf: boolean;
  statusLabel: string;
  jenisDokumen: JenisDokumen[];
  tahapan: TahapAlur[];
  diperbaruiPada: string | null;
  diperbaruiOleh: string | null;
  riwayatVersi: {
    versi: number;
    jumlahTahap: number;
    jenisDokumen: string[];
    diterbitkanPada: string | null;
    diterbitkanOleh: string | null;
  }[];
}

export interface OpsiAlur {
  jenisDokumen: (JenisDokumen & { keputusan: string[] })[];
  peran: { value: string; label: string }[];
  pengguna: { value: string; label: string; username: string; peran: string | null }[];
}

export interface SimpanAlurPayload {
  nama: string;
  jenisDokumen: string[];
  tahapan: { nama: string; targets: { type: TipeTarget; value: string }[] }[];
  terbitkan: boolean;
  aktif: boolean;
}
