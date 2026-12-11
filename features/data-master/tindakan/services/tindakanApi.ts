import { api } from '@/services/api';
import type { MetaHalaman } from '@/types/domain/diagnosis';
import type {
  BarisImporTindakan,
  FilterTindakan,
  HasilImporTindakan,
  MasterTindakanItem,
  OpsiTindakan,
  RiwayatTindakan,
  SimpanTindakanPayload,
} from '@/types/domain/tindakan';

export { errorField, pesanError } from '@/features/data-master/radiologi/services/radiologiApi';

const BASE = '/master-tindakan';

/** Sama dengan backend ImportTindakanRequest::MAKS_BARIS. */
export const MAKS_BARIS_IMPOR = 500;

type Respons<T> = { message: string; data: T };

const params = (f: Partial<FilterTindakan>) =>
  Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));

export async function fetchTindakan(f: FilterTindakan) {
  return (await api.get<{ data: MasterTindakanItem[]; meta: MetaHalaman }>(BASE, { params: params(f) })).data;
}

export async function fetchOpsiTindakan() {
  return (await api.get<OpsiTindakan>(`${BASE}/opsi`)).data;
}

export async function tambahTindakan(payload: SimpanTindakanPayload) {
  return (await api.post<Respons<MasterTindakanItem>>(BASE, payload)).data;
}

export async function ubahTindakan(id: number, payload: Omit<SimpanTindakanPayload, 'kode'>) {
  return (await api.put<Respons<MasterTindakanItem>>(`${BASE}/${id}`, payload)).data;
}

export async function ubahStatusTindakan(id: number, aktif: boolean) {
  return (await api.patch<Respons<MasterTindakanItem>>(`${BASE}/${id}/status`, { aktif })).data;
}

export async function fetchRiwayatTindakan(id: number) {
  return (await api.get<RiwayatTindakan>(`${BASE}/${id}/riwayat`)).data;
}

export async function imporTindakan(rows: BarisImporTindakan[]) {
  return (await api.post<Respons<HasilImporTindakan>>(`${BASE}/import`, { rows })).data.data;
}

export async function eksporTindakan(f: Omit<FilterTindakan, 'page' | 'limit'>): Promise<Blob> {
  return (await api.get<Blob>(`${BASE}/ekspor`, { params: params(f), responseType: 'blob' })).data;
}
