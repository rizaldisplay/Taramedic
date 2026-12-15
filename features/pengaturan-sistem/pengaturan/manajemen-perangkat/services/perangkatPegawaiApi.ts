import { api } from '@/services/api';
import type {
  HalamanAuditPerangkat,
  HalamanPerangkat,
  HalamanRiwayatLogin,
  HalamanSesi,
  HasilLogin,
  RingkasanPerangkat,
  StatusPerangkat,
} from '@/types/domain/perangkatPegawai';

export { pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

const BASE = '/perangkat-pegawai';

type Dasar = { q?: string; page: number; limit: number };
const bersih = <T extends Record<string, unknown>>(p: T) =>
  Object.fromEntries(Object.entries(p).filter(([, v]) => v !== '' && v !== undefined && v !== null));

export async function fetchRingkasanPerangkat(): Promise<RingkasanPerangkat> {
  const { data } = await api.get<{ data: RingkasanPerangkat }>(`${BASE}/ringkasan`);
  return data.data;
}

export async function fetchPerangkat(p: Dasar & { status?: StatusPerangkat | '' }): Promise<HalamanPerangkat> {
  const { data } = await api.get<HalamanPerangkat>(`${BASE}/perangkat`, { params: bersih(p) });
  return data;
}

export async function fetchSesi(p: Dasar): Promise<HalamanSesi> {
  const { data } = await api.get<HalamanSesi>(`${BASE}/sesi`, { params: bersih(p) });
  return data;
}

export async function fetchRiwayatLogin(
  p: Dasar & { hasil?: HasilLogin | ''; dari?: string; sampai?: string },
): Promise<HalamanRiwayatLogin> {
  const { data } = await api.get<HalamanRiwayatLogin>(`${BASE}/riwayat-login`, { params: bersih(p) });
  return data;
}

export async function fetchAuditPerangkat(p: Dasar): Promise<HalamanAuditPerangkat> {
  const { data } = await api.get<HalamanAuditPerangkat>(`${BASE}/audit`, { params: bersih(p) });
  return data;
}

/** Akhiri semua sesi akun di perangkat yang sama dengan sesi ini. */
export async function akhiriSesi(id: number): Promise<string> {
  const { data } = await api.delete<{ message: string }>(`${BASE}/sesi/${id}`);
  return data.message;
}

export async function ubahStatusPerangkat(id: number, diblokir: boolean): Promise<string> {
  const { data } = await api.patch<{ message: string }>(`${BASE}/perangkat/${id}/status`, { diblokir });
  return data.message;
}
