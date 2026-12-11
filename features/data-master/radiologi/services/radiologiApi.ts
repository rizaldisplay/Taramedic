import axios from 'axios';
import { api } from '@/services/api';
import type {
  Halaman,
  JenisReferensiRadiologi,
  KesiapanPemeriksaan,
  OpsiRadiologi,
  PemeriksaanRadiologi,
  ReferensiRadiologi,
  RingkasanRadiologi,
  SimpanPemeriksaanPayload,
  SimpanReferensiPayload,
} from '@/types/domain/radiologi';

const BASE = '/master-radiologi';

/** Pesan error dari backend (validasi pertama atau `message`), tanpa detail teknis. */
export function pesanError(error: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    const first = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    if (first) return first;
    if (error.response?.status === 403) return 'Anda tidak memiliki akses untuk aksi ini.';
    if (error.response?.status === 429) return 'Terlalu banyak permintaan. Tunggu sebentar.';
    return body?.message ?? fallback;
  }
  return fallback;
}

/** Error validasi per field (key = nama field payload). */
export function errorField(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error) || error.response?.status !== 422) return {};
  const errors = (error.response.data as { errors?: Record<string, string[]> })?.errors ?? {};
  return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k.split('.')[0], v[0]]));
}

export const isForbidden = (error: unknown) => axios.isAxiosError(error) && error.response?.status === 403;

type Respons<T> = { message: string; data: T };

export async function fetchRingkasan(): Promise<RingkasanRadiologi> {
  return (await api.get<RingkasanRadiologi>(`${BASE}/ringkasan`)).data;
}

export async function fetchOpsi(): Promise<OpsiRadiologi> {
  return (await api.get<OpsiRadiologi>(`${BASE}/opsi`)).data;
}

export interface FilterDaftar {
  q: string;
  status: '' | 'aktif' | 'nonaktif';
  page: number;
  limit: number;
}

export interface FilterPemeriksaan extends FilterDaftar {
  satusehat: '' | 'siap' | 'perlu_dilengkapi';
  modalitasId: number | '';
  kategoriId: number | '';
}

const bersih = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));

export async function fetchReferensi(jenis: JenisReferensiRadiologi, f: FilterDaftar): Promise<Halaman<ReferensiRadiologi>> {
  const { data } = await api.get<Halaman<ReferensiRadiologi>>(`${BASE}/referensi`, {
    params: bersih({ jenis, q: f.q.trim(), status: f.status, page: f.page, limit: f.limit }),
  });
  return data;
}

export async function simpanReferensi(id: number | null, payload: SimpanReferensiPayload): Promise<Respons<ReferensiRadiologi>> {
  const { data } = id
    ? await api.put<Respons<ReferensiRadiologi>>(`${BASE}/referensi/${id}`, { ...payload, jenis: undefined })
    : await api.post<Respons<ReferensiRadiologi>>(`${BASE}/referensi`, payload);
  return data;
}

export async function ubahStatusReferensi(id: number, aktif: boolean): Promise<Respons<ReferensiRadiologi>> {
  return (await api.patch<Respons<ReferensiRadiologi>>(`${BASE}/referensi/${id}/status`, { aktif })).data;
}

export async function fetchPemeriksaan(f: FilterPemeriksaan): Promise<Halaman<PemeriksaanRadiologi>> {
  const { data } = await api.get<Halaman<PemeriksaanRadiologi>>(`${BASE}/pemeriksaan`, {
    params: bersih({ q: f.q.trim(), status: f.status, satusehat: f.satusehat, modalitasId: f.modalitasId, kategoriId: f.kategoriId, page: f.page, limit: f.limit }),
  });
  return data;
}

export async function simpanPemeriksaan(id: number | null, payload: SimpanPemeriksaanPayload): Promise<Respons<PemeriksaanRadiologi>> {
  const { data } = id
    ? await api.put<Respons<PemeriksaanRadiologi>>(`${BASE}/pemeriksaan/${id}`, payload)
    : await api.post<Respons<PemeriksaanRadiologi>>(`${BASE}/pemeriksaan`, payload);
  return data;
}

export async function ubahStatusPemeriksaan(id: number, aktif: boolean): Promise<Respons<PemeriksaanRadiologi>> {
  return (await api.patch<Respons<PemeriksaanRadiologi>>(`${BASE}/pemeriksaan/${id}/status`, { aktif })).data;
}

export async function fetchKesiapan(id: number): Promise<KesiapanPemeriksaan> {
  return (await api.get<KesiapanPemeriksaan>(`${BASE}/pemeriksaan/${id}/satusehat`)).data;
}
