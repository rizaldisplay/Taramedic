import type { Role } from '@/types/role';
import type { Halaman } from '@/types/domain/farmasi';

/** Kontrak /api/pengguna (PenggunaResource di backend). */
export type StatusAkunPengguna = 'aktif' | 'nonaktif';

export interface Pengguna {
  id: number;
  nama: string;
  username: string;
  email: string;
  profesi: string | null;
  jabatan: string | null;
  unitKerja: { id: number; nama: string } | null;
  role: `${Role}`;
  roleLabel: string;
  status: StatusAkunPengguna;
  nonaktifAt: string | null;
  akunSendiri: boolean;
}

export type HalamanPengguna = Halaman<Pengguna>;

export interface OpsiPengguna {
  role: { value: `${Role}`; label: string }[];
  unitKerja: { id: number; nama: string }[];
}

export interface AturAksesPayload {
  profesi: string;
  jabatan: string | null;
  unitKerjaId: number | null;
  role: `${Role}`;
}
