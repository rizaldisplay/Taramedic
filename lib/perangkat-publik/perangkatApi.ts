// API sisi PERANGKAT publik (Mesin Antrean / Layar Antrean): tanpa login staf.
// Kredensial = token perangkat. Backend menaruhnya di cookie HttpOnly (dipakai bila frontend & API satu
// site) dan mengirim salinannya di body; salinan itu disimpan di localStorage lalu dikirim lewat header
// X-Perangkat-Token agar tetap jalan bila beda site (mis. 127.0.0.1:3000 vs localhost:8000).

import { API_BASE_URL } from '@/services/api';
import type { JenisPerangkatPublik, ProfilPerangkatPublik, StatusPerangkatSaya } from '@/types/domain/perangkatPublik';

export const URL_PAIRING = '/pairing-perangkat';

const KUNCI_TOKEN = 'taramedic.perangkat-token';

function simpanToken(token: string | undefined) {
  if (!token) return;
  try {
    window.localStorage.setItem(KUNCI_TOKEN, token);
  } catch {
    // localStorage diblokir: hanya cookie yang dipakai
  }
}

/** Header untuk setiap request perangkat publik (kosong bila belum pernah terhubung). */
export function headerPerangkat(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const t = window.localStorage.getItem(KUNCI_TOKEN);
    return t ? { 'X-Perangkat-Token': t } : {};
  } catch {
    return {};
  }
}

/** Awalan isi QR agar pemindai admin bisa membedakannya dari QR lain. */
export const AWALAN_QR = 'TARAMEDIC-PAIR:';

/** Ambil kode pairing dari teks QR / ketikan ("ABCD-2345", "abcd 2345", "TARAMEDIC-PAIR:ABCD-2345"). */
export function ambilKodePairing(teks: string): string | null {
  const bersih = teks.toUpperCase().replace(AWALAN_QR, '').replace(/[^A-Z0-9]/g, '');
  return /^[A-Z2-9]{8}$/.test(bersih) ? `${bersih.slice(0, 4)}-${bersih.slice(4)}` : null;
}

async function minta<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    cache: 'no-store',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...headerPerangkat(), ...(init?.headers ?? {}) },
  });
  const body = (await res.json().catch(() => ({}))) as { data?: T; message?: string; errors?: Record<string, string[]> };
  if (!res.ok) {
    const pertama = body.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    throw new Error(pertama ?? body.message ?? (res.status === 429 ? 'Terlalu banyak percobaan. Tunggu sebentar.' : `Gagal (HTTP ${res.status}).`));
  }
  return body.data as T;
}

export const cekPerangkatSaya = () => minta<StatusPerangkatSaya>('/perangkat-publik/saya');

export async function aktivasiDenganKode(kode: string): Promise<ProfilPerangkatPublik> {
  const { token, ...profil } = await minta<ProfilPerangkatPublik & { token?: string }>('/perangkat-publik/aktivasi', {
    method: 'POST',
    body: JSON.stringify({ kode }),
  });
  simpanToken(token);
  return profil;
}

/** Kode QR + rahasia polling (disimpan di memori halaman, bukan cookie). */
export const mintaKodeQr = () => minta<{ kode: string; berlakuSampai: string; rahasia: string }>('/perangkat-publik/permintaan', { method: 'POST' });

export async function cekPermintaanQr(rahasia: string) {
  const r = await minta<{
    status: 'menunggu' | 'terhubung' | 'kedaluwarsa';
    kode?: string;
    berlakuSampai?: string;
    perangkat?: ProfilPerangkatPublik;
    token?: string;
  }>('/perangkat-publik/permintaan/status', { headers: { 'X-Pairing-Secret': rahasia } });
  simpanToken(r.token);
  return r;
}

/** Halaman tujuan setelah terhubung. */
export function halamanPerangkat(p: { jenis: JenisPerangkatPublik; unit: string }): string {
  if (p.jenis === 'kiosk') return '/kiosq-pendaftaran';
  return p.unit && p.unit !== 'all' ? `/kiosq-antrian?unit=${encodeURIComponent(p.unit)}` : '/kiosq-antrian';
}
