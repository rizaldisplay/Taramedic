import axios from 'axios';
import { api } from '@/services/api';
import type { KunjunganPoli, OpsiPoli, StatusPoli, WorklistPoli } from '@/types/domain/poliRawatJalan';

export function pesanError(error: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 403) return 'Anda tidak memiliki akses untuk aksi ini.';
    if (error.response?.status === 429) return 'Terlalu banyak permintaan. Tunggu sebentar.';
    const body = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    const first = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    return first ?? body?.message ?? fallback;
  }
  return fallback;
}

export async function fetchOpsiPoli(): Promise<OpsiPoli[]> {
  const { data } = await api.get<{ data: OpsiPoli[] }>('/poli-rawat-jalan/options');
  return data.data;
}

export async function fetchWorklist(params: {
  poliId: number;
  tanggal?: string;
  dokterId?: number | null;
  q?: string;
}): Promise<WorklistPoli> {
  const { data } = await api.get<WorklistPoli>('/poli-rawat-jalan', {
    params: {
      poliId: params.poliId,
      tanggal: params.tanggal || undefined,
      dokterId: params.dokterId || undefined,
      q: params.q?.trim() || undefined,
    },
  });
  return data;
}

type AksiRespons = { message: string; data: KunjunganPoli };

export async function panggilBerikutnya(body: { poliId: number; dokterId?: number | null; lokasiId?: number | null }): Promise<AksiRespons> {
  const { data } = await api.post<AksiRespons>('/poli-rawat-jalan/call-next', {
    poliId: body.poliId,
    dokterId: body.dokterId || null,
    lokasiId: body.lokasiId || null,
  });
  return data;
}

export async function panggilPasien(id: number, lokasiId?: number | null): Promise<AksiRespons> {
  const { data } = await api.post<AksiRespons>(`/poli-rawat-jalan/${id}/call`, { lokasiId: lokasiId || null });
  return data;
}

export async function ubahStatus(id: number, status: StatusPoli, alasan?: string): Promise<AksiRespons> {
  const { data } = await api.patch<AksiRespons>(`/poli-rawat-jalan/${id}/status`, { status, alasan: alasan || null });
  return data;
}
