// Kontrak API Manajemen Perangkat Pegawai (/api/perangkat-pegawai/*).
// Sumber: PerangkatPegawaiService (backend). device_id asli tidak pernah dikirim; hanya `sidik`.

import type { Halaman } from '@/types/domain/farmasi';

export type JenisPerangkat = 'desktop' | 'ponsel' | 'tablet';
export type StatusPerangkat = 'aktif' | 'tidak_aktif' | 'diblokir';
export type HasilLogin = 'berhasil' | 'gagal' | 'diblokir';

export interface PenggunaRingkas {
  id: number;
  nama: string;
  username: string;
  role: string | null;
  roleLabel: string | null;
}

export interface RingkasanPerangkat {
  perangkatTerdaftar: number;
  perangkatDiblokir: number;
  sesiAktif: number;
  pegawaiDaring: number;
  loginBerhasilHariIni: number;
  loginGagalHariIni: number;
}

export interface PerangkatPegawai {
  id: number;
  nama: string;
  jenis: JenisPerangkat;
  os: string;
  peramban: string;
  sidik: string;
  pengguna: PenggunaRingkas | null;
  ip: string | null;
  terakhirAktif: string | null;
  terdaftar: string | null;
  status: StatusPerangkat;
  jumlahSesi: number;
  perangkatSaya: boolean;
}

export interface InfoPerangkat {
  nama: string;
  jenis: JenisPerangkat;
  os: string;
  peramban: string;
  sidik: string | null;
}

export interface SesiAktif {
  id: number;
  pengguna: PenggunaRingkas | null;
  perangkat: InfoPerangkat;
  ip: string | null;
  mulai: string;
  diperbarui: string;
  kedaluwarsa: string;
  jumlahLogin: number;
  sesiSaya: boolean;
}

export interface RiwayatLogin {
  id: number;
  waktu: string | null;
  pengguna: PenggunaRingkas | null;
  hasil: HasilLogin;
  keterangan: string;
  metode: 'password' | 'otp' | null;
  perangkat: InfoPerangkat;
  ip: string | null;
}

export interface AuditPerangkat {
  id: number;
  waktu: string | null;
  aksi: string;
  aksiLabel: string;
  keterangan: string;
  pelaku: PenggunaRingkas | null;
  target: PenggunaRingkas | null;
  perangkat: string | null;
  ip: string | null;
}

export type HalamanPerangkat = Halaman<PerangkatPegawai>;
export type HalamanSesi = Halaman<SesiAktif>;
export type HalamanRiwayatLogin = Halaman<RiwayatLogin>;
export type HalamanAuditPerangkat = Halaman<AuditPerangkat>;
