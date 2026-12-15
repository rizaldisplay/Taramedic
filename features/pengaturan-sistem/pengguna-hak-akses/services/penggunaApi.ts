import { api } from '@/services/api';
import type { AturAksesPayload, HalamanPengguna, OpsiPengguna, Pengguna } from '@/types/domain/pengguna';

export { pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

const BASE = '/pengguna';

export async function fetchPengguna(params: {
  q?: string;
  status: 'aktif' | 'nonaktif' | 'semua';
  page: number;
  limit: number;
}): Promise<HalamanPengguna> {
  const { data } = await api.get<HalamanPengguna>(BASE, { params: { ...params, q: params.q || undefined } });
  return data;
}

export async function fetchOpsiPengguna(): Promise<OpsiPengguna> {
  const { data } = await api.get<{ data: OpsiPengguna }>(`${BASE}/opsi`);
  return data.data;
}

export async function aturAksesPengguna(id: number, payload: AturAksesPayload): Promise<{ message: string; data: Pengguna }> {
  const { data } = await api.put<{ message: string; data: Pengguna }>(`${BASE}/${id}/akses`, payload);
  return data;
}

export async function ubahStatusPengguna(id: number, aktif: boolean): Promise<{ message: string; data: Pengguna }> {
  const { data } = await api.patch<{ message: string; data: Pengguna }>(`${BASE}/${id}/status`, { aktif });
  return data;
}
