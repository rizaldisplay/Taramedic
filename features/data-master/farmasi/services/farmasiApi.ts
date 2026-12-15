import axios from 'axios';
import { api } from '@/services/api';
import type {
  DetailSatuSehatProduk,
  Halaman,
  HasilImporFarmasi,
  JenisReferensiFarmasi,
  OpsiFarmasi,
  OpsiProdukTarif,
  ProdukFarmasi,
  Produsen,
  ReferensiFarmasi,
  RiwayatTarifFarmasi,
  RingkasanFarmasi,
  SimpanProdukPayload,
  SimpanProdusenPayload,
  SimpanReferensiFarmasiPayload,
  SimpanTarifPayload,
  StatusFormulariumApi,
  StatusTarifFarmasi,
  TarifFarmasi,
} from '@/types/domain/farmasi';

const BASE = '/master-farmasi';

/** Pesan error dari backend (validasi pertama atau `message`), tanpa detail teknis. */
export function pesanError(error: unknown, fallback = 'Terjadi kesalahan. Coba lagi.'): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    const first = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    if (first) return first;
    if (error.response?.status === 403) return 'Anda tidak memiliki akses untuk aksi ini.';
    if (error.response?.status === 429) return 'Terlalu banyak permintaan. Tunggu sebentar.';
    if (!error.response) return 'Tidak dapat terhubung ke server.';
    return body?.message ?? fallback;
  }
  return fallback;
}

/** Error validasi per field (key = nama field payload, bagian pertama). */
export function errorField(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error) || error.response?.status !== 422) return {};
  const errors = (error.response.data as { errors?: Record<string, string[]> })?.errors ?? {};
  return Object.fromEntries(Object.entries(errors).map(([k, v]) => [k.split('.')[0], v[0]]));
}

type Respons<T> = { message: string; data: T };

const bersih = (o: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v !== null && v !== undefined));

export interface FilterDaftar {
  q?: string;
  status?: '' | 'aktif' | 'nonaktif' | 'diarsipkan';
  page: number;
  limit: number;
}

// ── Label formularium: UI memakai huruf kapital, backend memakai enum StatusFormularium ──
export type StatusFormulariumUi = 'Formularium' | 'Non-Formularium' | 'Perlu Persetujuan';
const FORMULARIUM_KE_API: Record<StatusFormulariumUi, StatusFormulariumApi> = {
  Formularium: 'Formularium',
  'Non-Formularium': 'Non-formularium',
  'Perlu Persetujuan': 'Perlu persetujuan',
};
export const formulariumKeApi = (v: StatusFormulariumUi): StatusFormulariumApi => FORMULARIUM_KE_API[v];
export const formulariumDariApi = (v: StatusFormulariumApi): StatusFormulariumUi =>
  (Object.entries(FORMULARIUM_KE_API).find(([, api]) => api === v)?.[0] as StatusFormulariumUi) ?? 'Formularium';

// ── Ringkasan & opsi ──
export async function fetchRingkasan(): Promise<RingkasanFarmasi> {
  return (await api.get<RingkasanFarmasi>(`${BASE}/ringkasan`)).data;
}

// Opsi jarang berubah: disimpan selama sesi halaman dan dibuang setiap kali referensi/produsen diubah.
let opsiCache: Promise<OpsiFarmasi> | null = null;
const lupakanOpsi = () => {
  opsiCache = null;
};

export function fetchOpsi(): Promise<OpsiFarmasi> {
  opsiCache ??= api.get<OpsiFarmasi>(`${BASE}/opsi`).then((r) => r.data).catch((e) => {
    opsiCache = null;
    throw e;
  });
  return opsiCache;
}

/** Produk aktif + satuan dasar + kemasan aktif (form tarif). */
export async function fetchOpsiProduk(): Promise<OpsiProdukTarif[]> {
  return (await api.get<{ data: OpsiProdukTarif[] }>(`${BASE}/opsi/produk`)).data.data;
}

// ── Referensi (termasuk formularium, obat khusus, template racikan) ──
export async function fetchReferensi(jenis: JenisReferensiFarmasi, f: FilterDaftar): Promise<Halaman<ReferensiFarmasi>> {
  const { data } = await api.get<Halaman<ReferensiFarmasi>>(`${BASE}/referensi`, {
    params: bersih({ jenis, q: f.q?.trim(), status: f.status, page: f.page, limit: f.limit }),
  });
  return data;
}

export async function simpanReferensi(id: number | null, payload: SimpanReferensiFarmasiPayload): Promise<Respons<ReferensiFarmasi>> {
  lupakanOpsi();
  const { data } = id
    ? await api.put<Respons<ReferensiFarmasi>>(`${BASE}/referensi/${id}`, { ...payload, jenis: undefined })
    : await api.post<Respons<ReferensiFarmasi>>(`${BASE}/referensi`, payload);
  return data;
}

export async function ubahStatusReferensi(id: number, aktif: boolean): Promise<Respons<ReferensiFarmasi>> {
  lupakanOpsi();
  return (await api.patch<Respons<ReferensiFarmasi>>(`${BASE}/referensi/${id}/status`, { aktif })).data;
}

export async function hapusReferensi(id: number): Promise<{ message: string }> {
  lupakanOpsi();
  return (await api.delete<{ message: string }>(`${BASE}/referensi/${id}`)).data;
}

// ── Produsen ──
export async function fetchProdusen(f: FilterDaftar): Promise<Halaman<Produsen>> {
  const { data } = await api.get<Halaman<Produsen>>(`${BASE}/produsen`, {
    params: bersih({ q: f.q?.trim(), status: f.status, page: f.page, limit: f.limit }),
  });
  return data;
}

export async function simpanProdusen(id: number | null, payload: SimpanProdusenPayload): Promise<Respons<Produsen>> {
  lupakanOpsi();
  const { data } = id
    ? await api.put<Respons<Produsen>>(`${BASE}/produsen/${id}`, payload)
    : await api.post<Respons<Produsen>>(`${BASE}/produsen`, payload);
  return data;
}

export async function ubahStatusProdusen(id: number, aktif: boolean): Promise<Respons<Produsen>> {
  lupakanOpsi();
  return (await api.patch<Respons<Produsen>>(`${BASE}/produsen/${id}/status`, { aktif })).data;
}

// ── Produk ──
export interface FilterProduk extends FilterDaftar {
  kelas?: '' | 'Obat' | 'BMHP' | 'Alkes';
}

export async function fetchProduk(f: FilterProduk): Promise<Halaman<ProdukFarmasi>> {
  const { data } = await api.get<Halaman<ProdukFarmasi>>(`${BASE}/produk`, {
    params: bersih({ q: f.q?.trim(), status: f.status, kelas: f.kelas, page: f.page, limit: f.limit }),
  });
  return data;
}

export async function simpanProduk(id: number | null, payload: SimpanProdukPayload): Promise<Respons<ProdukFarmasi>> {
  const { data } = id
    ? await api.put<Respons<ProdukFarmasi>>(`${BASE}/produk/${id}`, payload)
    : await api.post<Respons<ProdukFarmasi>>(`${BASE}/produk`, payload);
  return data;
}

export async function ubahStatusProduk(id: number, aktif: boolean): Promise<Respons<ProdukFarmasi>> {
  return (await api.patch<Respons<ProdukFarmasi>>(`${BASE}/produk/${id}/status`, { aktif })).data;
}

export async function tambahKemasan(produkId: number, payload: { satuan: string; kode?: string; isi: number }): Promise<Respons<ProdukFarmasi>> {
  return (await api.post<Respons<ProdukFarmasi>>(`${BASE}/produk/${produkId}/kemasan`, payload)).data;
}

export async function ubahStatusKemasan(produkId: number, kemasanId: number, aktif: boolean): Promise<Respons<ProdukFarmasi>> {
  return (await api.patch<Respons<ProdukFarmasi>>(`${BASE}/produk/${produkId}/kemasan/${kemasanId}/status`, { aktif })).data;
}

export async function fetchSatuSehatProduk(id: number): Promise<DetailSatuSehatProduk> {
  return (await api.get<DetailSatuSehatProduk>(`${BASE}/produk/${id}/satusehat`)).data;
}

// ── Tarif ──
export interface FilterTarif extends FilterDaftar {
  penjamin?: string;
}

export async function fetchTarif(f: FilterTarif): Promise<Halaman<TarifFarmasi>> {
  const { data } = await api.get<Halaman<TarifFarmasi>>(`${BASE}/tarif`, {
    params: bersih({ q: f.q?.trim(), status: f.status, penjamin: f.penjamin, page: f.page, limit: f.limit }),
  });
  return data;
}

export async function simpanTarif(id: number | null, payload: SimpanTarifPayload): Promise<Respons<TarifFarmasi>> {
  const { data } = id
    ? await api.put<Respons<TarifFarmasi>>(`${BASE}/tarif/${id}`, payload)
    : await api.post<Respons<TarifFarmasi>>(`${BASE}/tarif`, payload);
  return data;
}

export async function ubahStatusTarif(id: number, status: StatusTarifFarmasi): Promise<Respons<TarifFarmasi>> {
  return (await api.patch<Respons<TarifFarmasi>>(`${BASE}/tarif/${id}/status`, { status })).data;
}

export interface FilterRiwayat {
  q?: string;
  jenisPerubahan?: string;
  page: number;
  limit: number;
}

export async function fetchRiwayatTarif(f: FilterRiwayat): Promise<Halaman<RiwayatTarifFarmasi>> {
  const { data } = await api.get<Halaman<RiwayatTarifFarmasi>>(`${BASE}/tarif/riwayat`, {
    params: bersih({ q: f.q?.trim(), jenisPerubahan: f.jenisPerubahan, page: f.page, limit: f.limit }),
  });
  return data;
}

// ── Impor / ekspor CSV ──
export async function imporProduk(kelas: 'Obat' | 'BMHP', rows: Record<string, unknown>[]): Promise<HasilImporFarmasi> {
  return (await api.post<Respons<HasilImporFarmasi>>(`${BASE}/produk/import`, { kelas, rows })).data.data;
}

export async function eksporProduk(f: { q?: string; kelas?: string; status?: string; kelompok: 'obat' | 'bmhp' }): Promise<Blob> {
  const { data } = await api.get<Blob>(`${BASE}/produk/ekspor`, {
    params: bersih({ q: f.q?.trim(), kelas: f.kelas, status: f.status, kelompok: f.kelompok }),
    responseType: 'blob',
  });
  return data;
}

export async function imporTarif(rows: Record<string, unknown>[]): Promise<HasilImporFarmasi> {
  return (await api.post<Respons<HasilImporFarmasi>>(`${BASE}/tarif/import`, { rows })).data.data;
}

export async function eksporTarif(f: { q?: string; penjamin?: string; status?: string }): Promise<Blob> {
  const { data } = await api.get<Blob>(`${BASE}/tarif/ekspor`, {
    params: bersih({ q: f.q?.trim(), penjamin: f.penjamin, status: f.status }),
    responseType: 'blob',
  });
  return data;
}
