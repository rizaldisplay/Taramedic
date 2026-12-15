import { api } from '@/services/api';
import type {
  InformasiKlinikApi,
  InformasiLayarApi,
  ProfilKlinikApi,
  SimpanInformasiPayload,
  SimpanProfilPayload,
  TeksBerjalanApi,
} from '@/types/domain/informasiKlinik';

export { pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

const URL_API = '/informasi-klinik';

type Respons<T> = { message: string; data: T };

export async function fetchInformasiKlinik(): Promise<InformasiKlinikApi> {
  const { data } = await api.get<{ data: InformasiKlinikApi }>(URL_API);
  return data.data;
}

/** Multipart karena membawa logo. Kosongkan logo + hapusLogo=true untuk kembali ke logo bawaan. */
export async function simpanProfilKlinik(payload: SimpanProfilPayload): Promise<Respons<ProfilKlinikApi>> {
  const form = new FormData();
  const { logo, hapusLogo, ...teks } = payload;
  for (const [k, v] of Object.entries(teks)) form.append(k, v ?? '');
  if (logo) form.append('logo', logo);
  if (hapusLogo) form.append('hapusLogo', '1');

  const { data } = await api.post<Respons<ProfilKlinikApi>>(`${URL_API}/profil`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

export async function simpanTeksBerjalan(payload: TeksBerjalanApi): Promise<Respons<TeksBerjalanApi>> {
  const { data } = await api.put<Respons<TeksBerjalanApi>>(`${URL_API}/teks-berjalan`, payload);
  return data;
}

export async function tambahInformasi(payload: SimpanInformasiPayload): Promise<Respons<InformasiLayarApi>> {
  const { data } = await api.post<Respons<InformasiLayarApi>>(`${URL_API}/informasi`, payload);
  return data;
}

export async function ubahInformasi(id: number, payload: Omit<SimpanInformasiPayload, 'kategori'>): Promise<Respons<InformasiLayarApi>> {
  const { data } = await api.put<Respons<InformasiLayarApi>>(`${URL_API}/informasi/${id}`, payload);
  return data;
}

export async function hapusInformasi(id: number): Promise<void> {
  await api.delete(`${URL_API}/informasi/${id}`);
}
