import { api } from '@/services/api';
import type {
  BarisImporDiagnosis,
  FilterDiagnosis,
  HasilImporDiagnosis,
  Icd10DiagnosisItem,
  Icd10MappingStatusKey,
  MetaHalaman,
  TambahDiagnosisPayload,
  UbahDiagnosisPayload,
} from '@/types/domain/diagnosis';

export { errorField, pesanError } from '@/features/data-master/radiologi/services/radiologiApi';

const BASE = '/master-diagnosis';

/** Batas baris per permintaan impor (sama dengan backend ImportDiagnosisRequest::MAKS_BARIS). */
export const MAKS_BARIS_IMPOR = 1000;

type Respons<T> = { message: string; data: T };

function params(f: Partial<FilterDiagnosis>) {
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '' && v !== undefined));
}

export async function fetchDiagnosis(f: FilterDiagnosis) {
  const res = await api.get<{ data: Icd10DiagnosisItem[]; meta: MetaHalaman }>(BASE, { params: params(f) });
  return res.data;
}

export async function tambahDiagnosis(payload: TambahDiagnosisPayload) {
  return (await api.post<Respons<Icd10DiagnosisItem>>(BASE, payload)).data;
}

export async function ubahDiagnosis(id: number, payload: UbahDiagnosisPayload) {
  return (await api.put<Respons<Icd10DiagnosisItem>>(`${BASE}/${id}`, payload)).data;
}

export async function ubahStatusDiagnosis(id: number, aktif: boolean) {
  return (await api.patch<Respons<Icd10DiagnosisItem>>(`${BASE}/${id}/status`, { aktif })).data;
}

export async function ubahMappingDiagnosis(id: number, mappingStatus: Icd10MappingStatusKey) {
  return (await api.patch<Respons<Icd10DiagnosisItem>>(`${BASE}/${id}/mapping`, { mappingStatus })).data;
}

export async function imporDiagnosis(rows: BarisImporDiagnosis[]) {
  return (await api.post<Respons<HasilImporDiagnosis>>(`${BASE}/import`, { rows })).data.data;
}

/** CSV dibuat backend (streaming) agar katalog penuh cukup satu permintaan. */
export async function eksporDiagnosis(f: Omit<FilterDiagnosis, 'page' | 'limit'>): Promise<Blob> {
  return (await api.get<Blob>(`${BASE}/ekspor`, { params: params(f), responseType: 'blob' })).data;
}
