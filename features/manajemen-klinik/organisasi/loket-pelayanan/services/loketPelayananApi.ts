import { api } from '@/services/api';
import type { LoketOptions, LoketPapan, PapanLoketResponse, StatusLoket, TipeLoket } from '@/types/domain/loketCounter';

export { errorField, pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

const URL_API = '/loket-counter';

export async function fetchPapanLoket(): Promise<PapanLoketResponse> {
  return (await api.get<PapanLoketResponse>(`${URL_API}/papan`)).data;
}

export async function fetchOpsiLoket(): Promise<LoketOptions> {
  return (await api.get<LoketOptions>(`${URL_API}/options`)).data;
}

export interface PayloadLoket {
  code: string;
  nama: string;
  tipe: TipeLoket;
  poliId: number | null;
  deskripsi: string;
}

export async function simpanLoket(id: number | null, p: PayloadLoket): Promise<{ id: number; nama: string }> {
  const { data } = id ? await api.put<{ id: number; nama: string }>(`${URL_API}/${id}`, p) : await api.post<{ id: number; nama: string }>(URL_API, p);
  return data;
}

export async function ubahStatusLoket(id: number, status: StatusLoket): Promise<void> {
  await api.put(`${URL_API}/${id}/status`, { status });
}

export async function simpanLayananLoket(id: number, serviceIds: number[]): Promise<LoketPapan> {
  return (await api.put<LoketPapan>(`${URL_API}/${id}/layanan`, { serviceIds })).data;
}

export async function simpanUrutanLoket(ids: number[]): Promise<void> {
  await api.put(`${URL_API}/urutan`, { ids });
}

export async function lepasOperatorLoket(id: number): Promise<void> {
  await api.post(`${URL_API}/${id}/lepas`);
}
