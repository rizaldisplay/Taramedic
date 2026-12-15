import { api } from '@/services/api';
import type { HasilImporFarmasi } from '@/types/domain/farmasi';
import type {
  DaftarMasterOrg, JenisMasterOrg, MasterDivisiItem, MasterJabatanItem, PayloadMasterOrg, StatusMasterOrg,
} from '@/types/domain/divisiJabatan';

export { errorField, pesanError } from '@/features/data-master/farmasi/services/farmasiApi';
export { bacaCsv, imporBertahap, unduhBlob } from '@/features/data-master/farmasi/services/csvFarmasi';

const URL_API = '/divisi-jabatan';

/** Kolom = DivisiJabatanService::KOLOM di backend (template, ekspor, impor). */
export const KOLOM_IMPOR: Record<JenisMasterOrg, readonly string[]> = {
  divisi: ['kode', 'nama_divisi', 'keterangan', 'status'],
  jabatan: ['kode', 'kode_divisi', 'nama_divisi', 'nama_jabatan', 'keterangan', 'status'],
};

export interface FilterMasterOrg {
  search?: string;
  status?: StatusMasterOrg | '';
  divisiId?: string;
  page?: number;
  perPage?: number;
}

const bersih = (f: FilterMasterOrg) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));

export async function fetchDivisi(f: FilterMasterOrg): Promise<DaftarMasterOrg<MasterDivisiItem>> {
  return (await api.get<DaftarMasterOrg<MasterDivisiItem>>(`${URL_API}/divisi`, { params: bersih(f) })).data;
}

export async function fetchJabatan(f: FilterMasterOrg): Promise<DaftarMasterOrg<MasterJabatanItem>> {
  return (await api.get<DaftarMasterOrg<MasterJabatanItem>>(`${URL_API}/jabatan`, { params: bersih(f) })).data;
}

export async function simpanMasterOrg<T extends MasterDivisiItem>(jenis: JenisMasterOrg, id: string | null, p: PayloadMasterOrg): Promise<T> {
  const body = { ...p, divisiId: jenis === 'jabatan' ? Number(p.divisiId) || null : undefined };
  const { data } = id ? await api.put<T>(`${URL_API}/${jenis}/${id}`, body) : await api.post<T>(`${URL_API}/${jenis}`, body);
  return data;
}

export async function ubahStatusMasterOrg<T extends MasterDivisiItem>(
  jenis: JenisMasterOrg, id: string, status: StatusMasterOrg,
): Promise<T & { jumlahPenempatan: number }> {
  return (await api.put<T & { jumlahPenempatan: number }>(`${URL_API}/${jenis}/${id}/status`, { status })).data;
}

export async function eksporMasterOrg(jenis: JenisMasterOrg, f: FilterMasterOrg): Promise<Blob> {
  return (await api.get<Blob>(`${URL_API}/${jenis}/ekspor`, { params: bersih({ search: f.search, status: f.status }), responseType: 'blob' })).data;
}

export async function imporMasterOrg(jenis: JenisMasterOrg, rows: Record<string, unknown>[]): Promise<HasilImporFarmasi> {
  return (await api.post<{ data: HasilImporFarmasi }>(`${URL_API}/${jenis}/impor`, { rows })).data.data;
}
