import { api } from '@/services/api';
import type {
  FormPerangkatPublik,
  HalamanPerangkatPublik,
  HasilKodePairing,
  JenisPerangkatPublik,
  OpsiPerangkatPublik,
  PerangkatPublik,
  PermintaanPairing,
  StatusPerangkatPublik,
} from '@/types/domain/perangkatPublik';

export { pesanError, errorField } from '@/features/data-master/farmasi/services/farmasiApi';

const BASE = '/perangkat-publik';
type Pesan<T> = { message: string; data: T };

export async function fetchPerangkatPublik(p: {
  q?: string;
  status?: StatusPerangkatPublik | '';
  jenis?: JenisPerangkatPublik | '';
  page: number;
  limit: number;
}): Promise<HalamanPerangkatPublik> {
  const params = Object.fromEntries(Object.entries(p).filter(([, v]) => v !== '' && v !== undefined));
  const { data } = await api.get<HalamanPerangkatPublik>(BASE, { params });
  return data;
}

export async function fetchOpsiPerangkatPublik(): Promise<OpsiPerangkatPublik> {
  const { data } = await api.get<{ data: OpsiPerangkatPublik }>(`${BASE}/opsi`);
  return data.data;
}

export async function daftarPerangkatPublik(form: FormPerangkatPublik): Promise<HasilKodePairing> {
  const { data } = await api.post<HasilKodePairing>(BASE, form);
  return data;
}

export async function ubahPerangkatPublik(id: number, form: FormPerangkatPublik): Promise<Pesan<PerangkatPublik>> {
  const { data } = await api.put<Pesan<PerangkatPublik>>(`${BASE}/${id}`, form);
  return data;
}

/** Pair ulang: perangkat lama terputus, kode baru tampil sekali. */
export async function kodeBaruPerangkatPublik(id: number): Promise<HasilKodePairing> {
  const { data } = await api.post<HasilKodePairing>(`${BASE}/${id}/kode`);
  return data;
}

export async function ubahStatusPerangkatPublik(id: number, aktif: boolean): Promise<Pesan<PerangkatPublik>> {
  const { data } = await api.patch<Pesan<PerangkatPublik>>(`${BASE}/${id}/status`, { aktif });
  return data;
}

export async function cabutPerangkatPublik(id: number): Promise<Pesan<PerangkatPublik>> {
  const { data } = await api.post<Pesan<PerangkatPublik>>(`${BASE}/${id}/cabut`);
  return data;
}

export async function periksaPermintaanPairing(kode: string): Promise<PermintaanPairing> {
  const { data } = await api.post<{ data: PermintaanPairing }>(`${BASE}/permintaan/periksa`, { kode });
  return data.data;
}

export async function hubungkanPerangkatPublik(id: number, kode: string): Promise<Pesan<PerangkatPublik>> {
  const { data } = await api.post<Pesan<PerangkatPublik>>(`${BASE}/${id}/hubungkan`, { kode });
  return data;
}
