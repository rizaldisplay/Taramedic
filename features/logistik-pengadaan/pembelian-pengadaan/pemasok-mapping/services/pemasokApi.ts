import { api } from '@/services/api';
import type {
  DaftarPemasok, JenisPemasok, OpsiPemasok, PemasokItem, PemasokStatus, ProdukOpsi, ProductMappingItem,
} from '@/types/domain/pemasok';

export { errorField, pesanError } from '@/features/data-master/farmasi/services/farmasiApi';
export { unduhBlob } from '@/features/data-master/farmasi/services/csvFarmasi';

const URL_API = '/pemasok';

export interface FilterPemasok {
  search?: string;
  status?: PemasokStatus | '';
  pemasokId?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  page?: number;
  perPage?: number;
}

const bersih = (f: FilterPemasok) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined && v !== 'all'));

export async function fetchPemasok(f: FilterPemasok): Promise<DaftarPemasok<PemasokItem>> {
  return (await api.get<DaftarPemasok<PemasokItem>>(URL_API, { params: bersih(f) })).data;
}

export async function fetchOpsiPemasok(): Promise<OpsiPemasok> {
  return (await api.get<OpsiPemasok>(`${URL_API}/opsi`)).data;
}

export interface PayloadPemasok {
  kode: string;
  nama: string;
  jenis: JenisPemasok;
  telepon: string;
  email: string;
  alamat: string;
  tempoHari: number;
  status: PemasokStatus;
}

export async function simpanPemasok(id: string | null, p: PayloadPemasok): Promise<PemasokItem> {
  const { data } = id ? await api.put<PemasokItem>(`${URL_API}/${id}`, p) : await api.post<PemasokItem>(URL_API, p);
  return data;
}

export async function ubahStatusPemasok(id: string, status: PemasokStatus): Promise<PemasokItem & { mappingDinonaktifkan: number }> {
  return (await api.patch<PemasokItem & { mappingDinonaktifkan: number }>(`${URL_API}/${id}/status`, { status })).data;
}

export async function fetchMapping(f: FilterPemasok): Promise<DaftarPemasok<ProductMappingItem>> {
  return (await api.get<DaftarPemasok<ProductMappingItem>>(`${URL_API}/mapping`, { params: bersih(f) })).data;
}

export async function cariProdukMapping(search: string): Promise<ProdukOpsi[]> {
  return (await api.get<{ data: ProdukOpsi[] }>(`${URL_API}/mapping/produk`, { params: search ? { search } : {} })).data.data;
}

export interface PayloadMapping {
  pemasokId: number;
  produkId: number;
  satuan: string;
  hargaBeli: number;
  moq: number;
  leadTimeHari: number | null;
  status: PemasokStatus;
}

export async function simpanMapping(id: string | null, p: PayloadMapping): Promise<ProductMappingItem> {
  const { data } = id
    ? await api.put<ProductMappingItem>(`${URL_API}/mapping/${id}`, p)
    : await api.post<ProductMappingItem>(`${URL_API}/mapping`, p);
  return data;
}

export async function hapusMapping(id: string): Promise<void> {
  await api.delete(`${URL_API}/mapping/${id}`);
}

export async function eksporMapping(f: FilterPemasok): Promise<Blob> {
  const filter: FilterPemasok = { search: f.search, status: f.status, pemasokId: f.pemasokId, sort: f.sort, dir: f.dir };
  return (await api.get<Blob>(`${URL_API}/mapping/ekspor`, { params: bersih(filter), responseType: 'blob' })).data;
}
