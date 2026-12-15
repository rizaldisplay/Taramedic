import axios from 'axios';
import { api } from '@/services/api';
import type { ProdukOpsi } from '@/types/domain/pemasok';
import type {
  DaftarPermintaan, OpsiPermintaan, PayloadPermintaan, PermintaanPengadaan, PrioritasPermintaan, StatusPermintaan,
} from '@/types/domain/permintaanPengadaan';

export { pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

const URL_API = '/permintaan-pengadaan';

export interface FilterPermintaan {
  search?: string;
  status?: StatusPermintaan | '';
  prioritas?: PrioritasPermintaan | '';
  page?: number;
  perPage?: number;
}

const bersih = (f: FilterPermintaan) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));

export async function fetchPermintaan(f: FilterPermintaan): Promise<DaftarPermintaan> {
  return (await api.get<DaftarPermintaan>(URL_API, { params: bersih(f) })).data;
}

export async function fetchOpsiPermintaan(): Promise<OpsiPermintaan> {
  return (await api.get<OpsiPermintaan>(`${URL_API}/opsi`)).data;
}

export async function cariProdukPermintaan(search: string): Promise<ProdukOpsi[]> {
  return (await api.get<{ data: ProdukOpsi[] }>(`${URL_API}/produk`, { params: search ? { search } : {} })).data.data;
}

export async function simpanPermintaan(id: string | null, p: PayloadPermintaan): Promise<PermintaanPengadaan> {
  const { data } = id ? await api.put<PermintaanPengadaan>(`${URL_API}/${id}`, p) : await api.post<PermintaanPengadaan>(URL_API, p);
  return data;
}

export async function hapusPermintaan(id: string): Promise<void> {
  await api.delete(`${URL_API}/${id}`);
}

export async function ajukanPermintaan(id: string, catatan?: string): Promise<PermintaanPengadaan> {
  return (await api.post<PermintaanPengadaan>(`${URL_API}/${id}/ajukan`, { catatan })).data;
}

export async function tarikPermintaan(id: string, catatan?: string): Promise<PermintaanPengadaan> {
  return (await api.post<PermintaanPengadaan>(`${URL_API}/${id}/tarik`, { catatan })).data;
}

/** Galat 422 dengan kunci lengkap (mis. `items.0.satuan`), agar galat per baris item bisa ditampilkan. */
export function galatIsian(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error) || error.response?.status !== 422) return {};
  const errors = (error.response.data as { errors?: Record<string, string[]> })?.errors ?? {};
  return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k, v[0]]));
}
