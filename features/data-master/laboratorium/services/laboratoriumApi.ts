import { api } from '@/services/api';
import type { MetaHalaman } from '@/types/domain/diagnosis';
import type {
  BarisImporLab,
  FilterPemeriksaanLab,
  HasilImporLab,
  KategoriLab,
  OpsiLab,
  PaketLab,
  PemeriksaanLab,
  RentangRujukanLab,
  RingkasanLab,
  SimpanKategoriLabPayload,
  SimpanPaketLabPayload,
  SimpanPemeriksaanLabPayload,
  SimpanSpesimenLabPayload,
  SpesimenLab,
  StatusLoincLab,
} from '@/types/domain/laboratorium';

export { errorField, pesanError } from '@/features/data-master/radiologi/services/radiologiApi';

const BASE = '/master-laboratorium';

/** Sama dengan backend ImportPemeriksaanLabRequest::MAKS_BARIS. */
export const MAKS_BARIS_IMPOR = 500;

type Respons<T> = { message: string; data: T };

const params = (f: Partial<FilterPemeriksaanLab>) =>
  Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));

export async function fetchRingkasanLab() {
  return (await api.get<RingkasanLab>(`${BASE}/ringkasan`)).data;
}

export async function fetchOpsiLab() {
  return (await api.get<OpsiLab>(`${BASE}/opsi`)).data;
}

// ---- item pemeriksaan
export async function fetchPemeriksaanLab(f: FilterPemeriksaanLab) {
  return (await api.get<{ data: PemeriksaanLab[]; meta: MetaHalaman }>(`${BASE}/pemeriksaan`, { params: params(f) })).data;
}

export async function tambahPemeriksaanLab(payload: SimpanPemeriksaanLabPayload) {
  return (await api.post<Respons<PemeriksaanLab>>(`${BASE}/pemeriksaan`, payload)).data;
}

export async function ubahPemeriksaanLab(id: number, payload: Omit<SimpanPemeriksaanLabPayload, 'kode'>) {
  return (await api.put<Respons<PemeriksaanLab>>(`${BASE}/pemeriksaan/${id}`, payload)).data;
}

export async function ubahStatusPemeriksaanLab(id: number, aktif: boolean) {
  return (await api.patch<Respons<PemeriksaanLab>>(`${BASE}/pemeriksaan/${id}/status`, { aktif })).data;
}

export async function ubahStatusLoincLab(id: number, status: StatusLoincLab) {
  return (await api.patch<Respons<PemeriksaanLab>>(`${BASE}/pemeriksaan/${id}/loinc`, { status })).data;
}

export async function simpanRujukanLab(id: number, rujukan: RentangRujukanLab[]) {
  return (await api.put<Respons<PemeriksaanLab>>(`${BASE}/pemeriksaan/${id}/rujukan`, { rujukan })).data;
}

export async function imporPemeriksaanLab(rows: BarisImporLab[]) {
  return (await api.post<Respons<HasilImporLab>>(`${BASE}/pemeriksaan/import`, { rows })).data.data;
}

export async function eksporPemeriksaanLab(f: Omit<FilterPemeriksaanLab, 'page' | 'limit'>): Promise<Blob> {
  return (await api.get<Blob>(`${BASE}/pemeriksaan/ekspor`, { params: params(f), responseType: 'blob' })).data;
}

// ---- kategori, spesimen, paket
type JenisReferensi = 'kategori' | 'spesimen' | 'paket';
type DataReferensi = { kategori: KategoriLab; spesimen: SpesimenLab; paket: PaketLab };
type PayloadReferensi = {
  kategori: SimpanKategoriLabPayload;
  spesimen: SimpanSpesimenLabPayload;
  paket: SimpanPaketLabPayload;
};

export async function fetchReferensiLab<J extends JenisReferensi>(jenis: J) {
  return (await api.get<{ data: DataReferensi[J][] }>(`${BASE}/${jenis}`)).data.data;
}

export async function simpanReferensiLab<J extends JenisReferensi>(jenis: J, id: number | null, payload: PayloadReferensi[J]) {
  const res = id
    ? await api.put<Respons<DataReferensi[J]>>(`${BASE}/${jenis}/${id}`, payload)
    : await api.post<Respons<DataReferensi[J]>>(`${BASE}/${jenis}`, payload);
  return res.data;
}

export async function ubahStatusReferensiLab<J extends JenisReferensi>(jenis: J, id: number, aktif: boolean) {
  return (await api.patch<Respons<DataReferensi[J]>>(`${BASE}/${jenis}/${id}/status`, { aktif })).data;
}
