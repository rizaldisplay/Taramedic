// Kontrak API Manajemen Perangkat Publik (/api/perangkat-publik/*). Sumber: PerangkatPublikService (backend).

import type { MetaHalaman } from '@/types/domain/farmasi';

export type JenisPerangkatPublik = 'kiosk' | 'display';
export type StatusPerangkatPublik = 'menunggu' | 'aktif' | 'nonaktif' | 'dicabut';

export interface PerangkatPublik {
  id: number;
  uuid: string;
  nama: string;
  jenis: JenisPerangkatPublik;
  jenisLabel: string;
  unit: string;
  unitLabel: string;
  status: StatusPerangkatPublik;
  statusLabel: string;
  kodeBerlakuSampai: string | null;
  pernahTerhubung: boolean;
  daring: boolean;
  terhubungAt: string | null;
  terakhirAktifAt: string | null;
  ipTerakhir: string | null;
  klien: string | null;
  dibuatOleh: string | null;
  dibuat: string | null;
  dicabutAt: string | null;
}

export type RingkasanPerangkatPublik = Record<StatusPerangkatPublik | 'total', number>;

export interface HalamanPerangkatPublik {
  data: PerangkatPublik[];
  meta: MetaHalaman;
  ringkasan: RingkasanPerangkatPublik;
}

export interface Opsi<T extends string = string> {
  value: T;
  label: string;
}

export interface OpsiPerangkatPublik {
  jenis: Opsi<JenisPerangkatPublik>[];
  unit: Opsi[];
  status: Opsi<StatusPerangkatPublik>[];
  /** PUBLIC_DEVICE_ENFORCE: perangkat wajib terhubung untuk memakai endpoint antrean. */
  wajib: boolean;
}

export interface FormPerangkatPublik {
  nama: string;
  jenis: JenisPerangkatPublik;
  unit: string;
}

/** Respons yang membawa kode pairing (hanya sekali tampil). */
export interface HasilKodePairing {
  message: string;
  data: PerangkatPublik;
  kode: string;
}

export interface PermintaanPairing {
  kode: string;
  perangkat: string;
  jenisKlien: 'desktop' | 'ponsel' | 'tablet';
  ip: string | null;
  dibuat: string;
  berlakuSampai: string;
}

/** Profil yang dilihat perangkat itu sendiri (GET /perangkat-publik/saya). */
export interface ProfilPerangkatPublik {
  nama: string;
  jenis: JenisPerangkatPublik;
  jenisLabel: string;
  unit: string;
  unitLabel: string;
  status: StatusPerangkatPublik;
}

export interface StatusPerangkatSaya {
  terhubung: boolean;
  wajib: boolean;
  perangkat: ProfilPerangkatPublik | null;
}
