import { api } from '@/services/api';
import type {
  HasilHapusSdmk,
  HasilPeriksaBerkas,
  KandidatDataUji,
  RosterSdmkResponse,
  SdmkRosterApi,
  SdmkStats,
  StatusSdmk,
  StatusSipRoster,
} from '@/types/domain/sdmk';

export { errorField, pesanError } from '@/features/data-master/farmasi/services/farmasiApi';
export { unduhBlob } from '@/features/data-master/farmasi/services/csvFarmasi';

const URL_API = '/sdmk';

export interface FilterRoster {
  search?: string;
  profesi?: string;
  kompetensi?: string;
  poliId?: string;
  status?: StatusSdmk | '';
  statusSip?: StatusSipRoster | '';
  page?: number;
  perPage?: number;
}

const bersih = (f: FilterRoster) =>
  Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== null && v !== undefined));

export async function fetchRosterSdmk(f: FilterRoster): Promise<RosterSdmkResponse> {
  return (await api.get<RosterSdmkResponse>(URL_API, { params: bersih(f) })).data;
}

export async function fetchStatsSdmk(): Promise<SdmkStats> {
  return (await api.get<SdmkStats>(`${URL_API}/stats`)).data;
}

/** NIK lengkap (hanya Superadmin/Admin Sistem; akses dicatat backend). */
export async function fetchNikSdmk(id: number): Promise<string> {
  return (await api.get<{ identitas: { nik: string } }>(`${URL_API}/${id}`)).data.identitas.nik;
}

export interface PayloadTambahSdmk {
  nama: string;
  nik: string;
  jenisKelamin: 'Laki-laki' | 'Perempuan';
  profesi: string;
  kompetensi: string;
  unit: string;
  nomorStr: string;
}

export async function daftarkanSdmk(p: PayloadTambahSdmk): Promise<SdmkRosterApi> {
  return (await api.post<SdmkRosterApi>(`${URL_API}/ringkas`, p)).data;
}

export interface PayloadUbahSdmk {
  nama: string;
  profesi: string;
  unit: string;
  status: StatusSdmk;
}

export async function ubahSdmk(id: number, p: PayloadUbahSdmk): Promise<SdmkRosterApi> {
  return (await api.patch<SdmkRosterApi>(`${URL_API}/${id}/ringkas`, p)).data;
}

export async function fetchKandidatDataUji(): Promise<KandidatDataUji[]> {
  return (await api.get<{ data: KandidatDataUji[] }>(`${URL_API}/data-uji/kandidat`)).data.data;
}

export async function tandaiDataUji(ids: number[], tandai: boolean): Promise<number> {
  return (await api.put<{ diubah: number }>(`${URL_API}/data-uji`, { ids, tandai })).data.diubah;
}

export async function hapusSdmkTidakAktif(ids: number[]): Promise<HasilHapusSdmk> {
  return (await api.delete<HasilHapusSdmk>(`${URL_API}/tidak-aktif`, { data: { ids } })).data;
}

export async function periksaBerkasSdmk(ids: number[]): Promise<HasilPeriksaBerkas> {
  return (await api.post<HasilPeriksaBerkas>(`${URL_API}/berkas/periksa`, { ids })).data;
}

export async function eksporRosterSdmk(f: FilterRoster): Promise<Blob> {
  // Ekspor mengikuti filter daftar, tanpa halaman.
  const params = bersih({ ...f, page: undefined, perPage: undefined });
  return (await api.get<Blob>(`${URL_API}/ekspor`, { params, responseType: 'blob' })).data;
}
