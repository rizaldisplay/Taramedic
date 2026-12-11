import { api } from '@/services/api';
import type { MetaHalaman } from '@/types/domain/diagnosis';
import type {
  BarisImporLayanan,
  FilterLayanan,
  HasilImporLayanan,
  MasterLayananItem,
  RiwayatLayanan,
  RingkasanLayanan,
  SimpanLayananPayload,
} from '@/types/domain/layanan';

export { errorField, pesanError } from '@/features/data-master/radiologi/services/radiologiApi';

const BASE = '/master-layanan';

/** Sama dengan backend ImportLayananRequest::MAKS_BARIS. */
export const MAKS_BARIS_IMPOR = 500;

type Respons<T> = { message: string; data: T };

const params = (f: Partial<FilterLayanan>) =>
  Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));

export async function fetchLayanan(f: FilterLayanan) {
  return (
    await api.get<{ data: MasterLayananItem[]; meta: MetaHalaman; ringkasan: RingkasanLayanan }>(BASE, {
      params: params(f),
    })
  ).data;
}

export async function tambahLayanan(payload: SimpanLayananPayload) {
  return (await api.post<Respons<MasterLayananItem>>(BASE, payload)).data;
}

export async function ubahLayanan(id: number, payload: Omit<SimpanLayananPayload, 'kode'>) {
  return (await api.put<Respons<MasterLayananItem>>(`${BASE}/${id}`, payload)).data;
}

export async function ubahStatusLayanan(id: number, aktif: boolean) {
  return (await api.patch<Respons<MasterLayananItem>>(`${BASE}/${id}/status`, { aktif })).data;
}

export async function fetchRiwayatLayanan(id: number) {
  return (await api.get<RiwayatLayanan>(`${BASE}/${id}/riwayat`)).data;
}

export async function imporLayanan(rows: BarisImporLayanan[]) {
  return (await api.post<Respons<HasilImporLayanan>>(`${BASE}/import`, { rows })).data.data;
}

export async function eksporLayanan(f: Omit<FilterLayanan, 'page' | 'limit'>): Promise<Blob> {
  return (await api.get<Blob>(`${BASE}/ekspor`, { params: params(f), responseType: 'blob' })).data;
}
