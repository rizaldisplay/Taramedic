import { api } from '@/services/api';
import type { MetodePembayaranApi, SimpanMetodePembayaranPayload } from '@/types/domain/metodePembayaran';

export { pesanError } from '@/features/data-master/farmasi/services/farmasiApi';

const URL_API = '/pengaturan/metode-pembayaran';

export async function fetchMetodePembayaran(): Promise<MetodePembayaranApi> {
  const { data } = await api.get<{ data: MetodePembayaranApi }>(URL_API);
  return data.data;
}

/** Multipart: field bersarang `bagian[kolom]`, boolean dikirim '1'/'0'. */
export async function simpanMetodePembayaran(
  payload: SimpanMetodePembayaranPayload,
): Promise<{ message: string; data: MetodePembayaranApi }> {
  const form = new FormData();
  for (const bagian of ['transferBank', 'debitEdc', 'qris'] as const) {
    for (const [kolom, nilai] of Object.entries(payload[bagian])) {
      form.append(`${bagian}[${kolom}]`, typeof nilai === 'boolean' ? (nilai ? '1' : '0') : String(nilai ?? ''));
    }
  }
  if (payload.qrisGambar) form.append('qrisGambar', payload.qrisGambar);
  if (payload.hapusGambarQris) form.append('hapusGambarQris', '1');

  const { data } = await api.post<{ message: string; data: MetodePembayaranApi }>(URL_API, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}

/** Error validasi 422 per field dengan key lengkap (mis. `transferBank.namaBank`). */
export function errorPerField(error: unknown): Record<string, string> {
  const res = (error as { response?: { status?: number; data?: { errors?: Record<string, string[]> } } })?.response;
  if (res?.status !== 422) return {};
  return Object.fromEntries(Object.entries(res.data?.errors ?? {}).map(([k, v]) => [k, v[0]]));
}
