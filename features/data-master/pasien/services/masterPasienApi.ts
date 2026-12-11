import axios from 'axios';
import { api } from '@/services/api';
import type { JenisKelamin } from '@/types/domain/pendaftaran';
import type {
  AlasanNonaktif,
  PatientListItem,
  PatientSatuSehatFilter,
  PatientSearchResult,
  PatientSortLengkap,
  PatientStatusFilter,
  PatientUsiaFilter,
  SatuSehatReadiness,
} from '@/types/domain/pasien';

export interface FilterMasterPasien {
  query: string;
  status: PatientStatusFilter;
  jenisKelamin: '' | JenisKelamin;
  usia: PatientUsiaFilter;
  satusehat: PatientSatuSehatFilter;
  urut: PatientSortLengkap;
  page: number;
  limit: number;
}

export const FILTER_AWAL: FilterMasterPasien = {
  query: '',
  status: '',
  jenisKelamin: '',
  usia: '',
  satusehat: '',
  urut: 'terbaru',
  page: 1,
  limit: 10,
};

/** Pesan error dari backend (validasi pertama atau `message`), tanpa detail teknis. */
export function pesanError(error: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    const first = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    if (first) return first;
    if (error.response?.status === 403) return 'Anda tidak memiliki akses untuk aksi ini.';
    if (error.response?.status === 429) return 'Terlalu banyak permintaan. Tunggu sebentar.';
    return body?.message ?? fallback;
  }
  return fallback;
}

export const isForbidden = (error: unknown) => axios.isAxiosError(error) && error.response?.status === 403;

/** Kata kunci & filter dikirim sebagai query string ke backend; tidak disimpan di URL halaman. */
export async function fetchDaftarPasien(f: FilterMasterPasien): Promise<PatientSearchResult> {
  const { data } = await api.get<PatientSearchResult>('/patients', {
    params: {
      query: f.query.trim() || undefined,
      status: f.status || undefined,
      jenisKelamin: f.jenisKelamin || undefined,
      usia: f.usia || undefined,
      satusehat: f.satusehat || undefined,
      urut: f.urut,
      page: f.page,
      limit: f.limit,
    },
  });
  return data;
}

export async function fetchKesiapanSatuSehat(id: number): Promise<SatuSehatReadiness> {
  const { data } = await api.get<SatuSehatReadiness>(`/patients/${id}/satusehat`);
  return data;
}

export async function ubahStatusPasien(
  id: number,
  payload: { aktif: true } | { aktif: false; alasan: AlasanNonaktif; catatan?: string },
): Promise<{ message: string; data: PatientListItem }> {
  const { data } = await api.patch<{ message: string; data: PatientListItem }>(`/patients/${id}/status`, payload);
  return data;
}
