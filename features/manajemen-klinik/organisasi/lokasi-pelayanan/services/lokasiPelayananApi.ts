import { api } from '@/services/api';
import type { HasilImporLokasi, KeterkaitanLokasi, LokasiItem, LokasiOptions, RingkasanLokasi, StatusLokasi, TipeLokasi } from '@/types/domain/lokasiPelayanan';

export { errorField, pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

const URL_API = '/lokasi-pelayanan';

/** Semua lokasi (datar) + ringkasan, untuk denah. */
export async function fetchPohonLokasi(): Promise<{ data: LokasiItem[]; ringkasan: RingkasanLokasi }> {
  return (await api.get<{ data: LokasiItem[]; ringkasan: RingkasanLokasi }>(`${URL_API}/pohon`)).data;
}

export async function fetchOpsiLokasi(): Promise<LokasiOptions> {
  return (await api.get<LokasiOptions>(`${URL_API}/options`)).data;
}

export interface PayloadLokasi {
  kode: string;
  nama: string;
  tipe: TipeLokasi;
  indukId: number | null;
  fasyankesId: number | null;
  poliId: number | null;
  deskripsi: string;
}

export async function simpanLokasi(id: number | null, p: PayloadLokasi): Promise<LokasiItem> {
  const body = { ...p, poliId: p.tipe === 'Ruang' ? p.poliId : null };
  const { data } = id ? await api.put<LokasiItem>(`${URL_API}/${id}`, body) : await api.post<LokasiItem>(URL_API, body);
  return data;
}

export async function ubahStatusLokasi(id: number, status: StatusLokasi): Promise<LokasiItem> {
  return (await api.put<LokasiItem>(`${URL_API}/${id}/status`, { status })).data;
}

export async function fetchKeterkaitanLokasi(id: number): Promise<KeterkaitanLokasi> {
  return (await api.get<{ data: KeterkaitanLokasi }>(`${URL_API}/${id}/keterkaitan`)).data.data;
}

export async function eksporLokasi(f: { search?: string; status?: StatusLokasi | '' }): Promise<Blob> {
  const params = Object.fromEntries(Object.entries(f).filter(([, v]) => v));
  return (await api.get<Blob>(`${URL_API}/ekspor`, { params, responseType: 'blob' })).data;
}

export async function imporLokasi(rows: Record<string, unknown>[]): Promise<HasilImporLokasi> {
  return (await api.post<{ data: HasilImporLokasi }>(`${URL_API}/import`, { rows })).data.data;
}
