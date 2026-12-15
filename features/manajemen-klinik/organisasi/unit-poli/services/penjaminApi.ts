import { api } from '@/services/api';
import type { PayloadPenjamin, PenjaminItem, PenjaminListResponse, StatusPenjamin, JenisTarifPenjamin } from '@/types/domain/penjamin';

const URL_API = '/master-penjamin';

export interface FilterPenjamin {
  q?: string;
  status?: StatusPenjamin | '';
  jenisTarif?: JenisTarifPenjamin | '';
  page?: number;
  perPage?: number;
}

export async function fetchPenjamin(f: FilterPenjamin): Promise<PenjaminListResponse> {
  const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));
  return (await api.get<PenjaminListResponse>(URL_API, { params })).data;
}

export async function simpanPenjamin(id: number | null, p: PayloadPenjamin): Promise<{ message: string; data: PenjaminItem }> {
  const { data } = id
    ? await api.put<{ message: string; data: PenjaminItem }>(`${URL_API}/${id}`, { nama: p.nama, deskripsi: p.deskripsi, jenisTarif: p.jenisTarif })
    : await api.post<{ message: string; data: PenjaminItem }>(URL_API, p);
  return data;
}

export async function ubahStatusPenjamin(id: number, aktif: boolean): Promise<{ message: string; data: PenjaminItem }> {
  return (await api.patch<{ message: string; data: PenjaminItem }>(`${URL_API}/${id}/status`, { aktif })).data;
}

export async function hapusPenjamin(id: number): Promise<string> {
  return (await api.delete<{ message: string }>(`${URL_API}/${id}`)).data.message;
}
