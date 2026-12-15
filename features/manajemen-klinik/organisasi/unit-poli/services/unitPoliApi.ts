import { api } from '@/services/api';
import type { Halaman } from '@/types/domain/farmasi';
import type {
  HasilImporUnitPoli,
  JenisUnit,
  KeterkaitanUnitPoli,
  ModeLayanan,
  OpsiModeLayanan,
  PengaturanUnit,
  PetugasUnit,
  RingkasanUnitPoli,
  StatusUnit,
  UnitPoliItem,
  UnitPoliListResponse,
  UnitPoliOptions,
} from '@/types/domain/unitPoli';

export { errorField, pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

const URL_API = '/unit-poli';

export interface FilterUnitPoli {
  search?: string;
  status?: StatusUnit | '';
  jenis?: JenisUnit | '';
  page?: number;
  perPage?: number;
}

const bersih = (f: FilterUnitPoli) =>
  Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined && v !== null));

/** Daftar berhalaman, meta disesuaikan ke bentuk `useServerList` (totalData). */
export async function fetchUnitPoli(f: FilterUnitPoli): Promise<Halaman<UnitPoliItem> & { ringkasan: RingkasanUnitPoli }> {
  const { data } = await api.get<UnitPoliListResponse>(URL_API, { params: bersih(f) });
  return {
    data: data.data,
    meta: { currentPage: data.meta.currentPage, lastPage: data.meta.lastPage, perPage: data.meta.perPage, totalData: data.meta.total },
    ringkasan: data.ringkasan,
  };
}

export async function fetchOpsiUnitPoli(): Promise<UnitPoliOptions> {
  return (await api.get<UnitPoliOptions>(`${URL_API}/options`)).data;
}

export interface PayloadUnitPoli {
  kode: string;
  nama: string;
  jenis: JenisUnit;
  fasyankesId: string | null;
  deskripsi: string;
  untukAntrean: boolean;
}

export async function simpanUnitPoli(id: number | null, p: PayloadUnitPoli): Promise<UnitPoliItem> {
  const body = { ...p, fasyankesId: p.fasyankesId || null };
  const { data } = id ? await api.put<UnitPoliItem>(`${URL_API}/${id}`, body) : await api.post<UnitPoliItem>(URL_API, body);
  return data;
}

export async function ubahStatusUnitPoli(id: number, status: StatusUnit): Promise<UnitPoliItem> {
  return (await api.put<UnitPoliItem>(`${URL_API}/${id}/status`, { status })).data;
}

export async function fetchKeterkaitan(id: number): Promise<KeterkaitanUnitPoli> {
  return (await api.get<{ data: KeterkaitanUnitPoli }>(`${URL_API}/${id}/keterkaitan`)).data.data;
}

export async function eksporUnitPoli(f: FilterUnitPoli): Promise<Blob> {
  const { data } = await api.get<Blob>(`${URL_API}/ekspor`, { params: bersih({ ...f, page: undefined, perPage: undefined }), responseType: 'blob' });
  return data;
}

export async function imporUnitPoli(rows: Record<string, unknown>[]): Promise<HasilImporUnitPoli> {
  return (await api.post<{ data: HasilImporUnitPoli }>(`${URL_API}/import`, { rows })).data.data;
}

/* ---------------------------------------------------------------------------
 * Pengaturan unit & petugas
 * ------------------------------------------------------------------------- */

export async function fetchPengaturanUnit(id: number): Promise<{ data: PengaturanUnit; opsiMode: OpsiModeLayanan[] }> {
  return (await api.get<{ data: PengaturanUnit; opsiMode: OpsiModeLayanan[] }>(`${URL_API}/${id}/pengaturan`)).data;
}

export async function simpanPengaturanUnit(id: number, p: { modeLayanan: ModeLayanan; kuotaHarian: number | null }): Promise<PengaturanUnit> {
  return (await api.put<{ data: PengaturanUnit }>(`${URL_API}/${id}/pengaturan`, p)).data.data;
}

export async function cariPetugasTersedia(q: string): Promise<PetugasUnit[]> {
  return (await api.get<{ data: PetugasUnit[] }>(`${URL_API}/petugas-tersedia`, { params: q ? { q } : {} })).data.data;
}

export async function tugaskanPetugas(id: number, userId: number): Promise<string> {
  return (await api.post<{ message: string }>(`${URL_API}/${id}/petugas`, { userId })).data.message;
}

export async function lepasPetugas(id: number, userId: number): Promise<string> {
  return (await api.delete<{ message: string }>(`${URL_API}/${id}/petugas/${userId}`)).data.message;
}
