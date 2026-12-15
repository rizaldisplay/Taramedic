import { api } from '@/services/api';
import type {
  DaftarPesanan, OpsiPesanan, PayloadPesanan, PesananPembelian, ProdukOpsiPesanan, StatusPesanan,
} from '@/types/domain/pesananPembelian';

export { pesanError } from '@/features/data-master/farmasi/services/farmasiApi';
export { galatIsian } from '@/features/logistik-pengadaan/pembelian-pengadaan/permintaan-pengadaan/services/permintaanPengadaanApi';

const URL_API = '/pesanan-pembelian';

export interface FilterPesanan {
  search?: string;
  status?: StatusPesanan | '';
  page?: number;
  perPage?: number;
}

const bersih = (f: FilterPesanan) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));

export async function fetchPesanan(f: FilterPesanan): Promise<DaftarPesanan> {
  return (await api.get<DaftarPesanan>(URL_API, { params: bersih(f) })).data;
}

export async function fetchOpsiPesanan(): Promise<OpsiPesanan> {
  return (await api.get<OpsiPesanan>(`${URL_API}/opsi`)).data;
}

export async function cariProdukPesanan(search: string, pemasokId: string): Promise<ProdukOpsiPesanan[]> {
  const params: Record<string, string> = {};
  if (search) params.search = search;
  if (pemasokId) params.pemasokId = pemasokId;
  return (await api.get<{ data: ProdukOpsiPesanan[] }>(`${URL_API}/produk`, { params })).data.data;
}

export async function simpanPesanan(id: string | null, p: PayloadPesanan): Promise<PesananPembelian> {
  const { data } = id ? await api.put<PesananPembelian>(`${URL_API}/${id}`, p) : await api.post<PesananPembelian>(URL_API, p);
  return data;
}

export async function hapusPesanan(id: string): Promise<void> {
  await api.delete(`${URL_API}/${id}`);
}

export async function ajukanPesanan(id: string): Promise<PesananPembelian> {
  return (await api.post<PesananPembelian>(`${URL_API}/${id}/ajukan`, {})).data;
}

export async function tarikPesanan(id: string): Promise<PesananPembelian> {
  return (await api.post<PesananPembelian>(`${URL_API}/${id}/tarik`, {})).data;
}

export async function tutupPesanan(id: string, alasan: string): Promise<PesananPembelian> {
  return (await api.post<PesananPembelian>(`${URL_API}/${id}/tutup`, { alasan })).data;
}
