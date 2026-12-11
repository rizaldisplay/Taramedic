import axios from 'axios';
import { api } from '@/services/api';
import type {
  AlurPersetujuan,
  DaftarKotak,
  DetailPengajuan,
  Keputusan,
  OpsiAlur,
  SimpanAlurPayload,
  TabKotak,
} from '@/types/domain/persetujuan';

/** Pesan error dari backend (validasi pertama atau `message`), tanpa detail teknis. */
export function pesanError(error: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    const first = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    if (first) return first;
    if (error.response?.status === 403) return body?.message ?? 'Anda tidak memiliki akses untuk aksi ini.';
    if (error.response?.status === 429) return 'Terlalu banyak permintaan. Tunggu sebentar.';
    return body?.message ?? fallback;
  }
  return fallback;
}

export const isForbidden = (error: unknown) => axios.isAxiosError(error) && error.response?.status === 403;

// ---- Kotak Persetujuan ----

export async function fetchKotak(tab: TabKotak, q?: string): Promise<DaftarKotak> {
  const { data } = await api.get<DaftarKotak>('/approvals', { params: { tab, q: q?.trim() || undefined } });
  return data;
}

export async function fetchPengajuan(id: number): Promise<DetailPengajuan> {
  const { data } = await api.get<{ data: DetailPengajuan }>(`/approvals/${id}`);
  return data.data;
}

type AksiRespons = { message: string; data: DetailPengajuan };

export async function putuskan(id: number, keputusan: Keputusan, catatan?: string): Promise<AksiRespons> {
  const { data } = await api.post<AksiRespons>(`/approvals/${id}/decide`, { keputusan, catatan: catatan?.trim() || null });
  return data;
}

export async function tarikPengajuan(id: number, catatan?: string): Promise<AksiRespons> {
  const { data } = await api.post<AksiRespons>(`/approvals/${id}/cancel`, { catatan: catatan?.trim() || null });
  return data;
}

export async function ajukanUlang(id: number, catatan?: string): Promise<AksiRespons> {
  const { data } = await api.post<AksiRespons>(`/approvals/${id}/resubmit`, { catatan: catatan?.trim() || null });
  return data;
}

// ---- Alur Persetujuan (admin) ----

export async function fetchOpsiAlur(): Promise<OpsiAlur> {
  const { data } = await api.get<{ data: OpsiAlur }>('/approval-flows/options');
  return data.data;
}

export async function fetchDaftarAlur(): Promise<AlurPersetujuan[]> {
  const { data } = await api.get<{ data: AlurPersetujuan[] }>('/approval-flows');
  return data.data;
}

type AlurRespons = { message: string; data: AlurPersetujuan };

export async function simpanAlur(id: number | null, payload: SimpanAlurPayload): Promise<AlurRespons> {
  const { data } = id
    ? await api.put<AlurRespons>(`/approval-flows/${id}`, payload)
    : await api.post<AlurRespons>('/approval-flows', payload);
  return data;
}

export async function ubahAktifAlur(id: number, aktif: boolean): Promise<AlurRespons> {
  const { data } = await api.patch<AlurRespons>(`/approval-flows/${id}/active`, { aktif });
  return data;
}

/** "Sabtu, 12 Des 2026 · 14:20" dari ISO backend. */
export function formatWaktu(iso: string | null): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return `${d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })} · ${d
    .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
    .replace('.', ':')}`;
}
