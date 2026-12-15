import axios from 'axios';
import { headerPerangkat } from '@/lib/perangkat-publik/perangkatApi';
import { api, API_BASE_URL } from '@/services/api';
import {
  DEFAULT_CONFIG,
  type QueueDisplayConfig,
  type UnitOption,
} from '../components/SettingLayar';
import type { RawAnnouncementPayload } from '@/types/announcement';

export interface PublicQueueDisplayConfig extends QueueDisplayConfig {
  unitLabel: string;
}

/** Angka 0–100; nilai kosong/tidak valid (mis. dari server versi lama) jatuh ke default. */
const volume = (value: unknown, fallback: number, max = 100): number => {
  const n = Number(value);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : fallback;
};

/**
 * Bentuk konfigurasi yang selalu lengkap. Kolom yang tidak dikirim server
 * diisi DEFAULT_CONFIG, supaya input (mis. slider volume) tidak menerima NaN.
 */
const toConfig = (raw: Partial<QueueDisplayConfig>): QueueDisplayConfig => {
  const c = { ...DEFAULT_CONFIG, ...raw };
  const videoVolume = volume(c.videoVolume, DEFAULT_CONFIG.videoVolume);
  return {
    unitId: c.unitId,
    displayMode: c.displayMode,
    autoFullScreen: Boolean(c.autoFullScreen),
    showAudioReminder: Boolean(c.showAudioReminder),
    contentPanel: c.contentPanel ?? DEFAULT_CONFIG.contentPanel,
    youtubeUrl: typeof c.youtubeUrl === 'string' && c.youtubeUrl.trim() ? c.youtubeUrl.trim() : null,
    videoMuted: Boolean(c.videoMuted),
    videoVolume,
    videoDuckVolume: Math.min(volume(c.videoDuckVolume, DEFAULT_CONFIG.videoDuckVolume), videoVolume),
  };
};

function errorMessage(error: unknown, fallback: string): string {
  if (axios.isAxiosError(error)) {
    if (error.response?.status === 403) return 'Hanya admin yang dapat mengubah konfigurasi layar.';
    const body = error.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined;
    const firstError = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined;
    if (firstError) return firstError;
    if (body?.message) return body.message;
  }
  return fallback;
}

export async function fetchDisplayUnits(): Promise<UnitOption[]> {
  const { data } = await api.get<{ data: UnitOption[] }>('/queue-display/units');
  return data.data;
}

export async function fetchDisplayConfig(unitId: string): Promise<QueueDisplayConfig> {
  const { data } = await api.get<{ data: QueueDisplayConfig }>('/queue-display/config', {
    params: { unit: unitId },
  });
  return toConfig(data.data);
}

export async function saveDisplayConfig(config: QueueDisplayConfig): Promise<void> {
  try {
    await api.put('/queue-display/config', toConfig(config));
  } catch (error) {
    throw new Error(errorMessage(error, 'Gagal menyimpan konfigurasi.'));
  }
}

/** Dipakai layar TV publik (tanpa login), jadi memakai fetch biasa, bukan instance `api`. */
export async function fetchPublicDisplayConfig(unitId: string | null): Promise<PublicQueueDisplayConfig> {
  const query = unitId ? `?unit=${encodeURIComponent(unitId)}` : '';
  const response = await fetch(`${API_BASE_URL}/queue-display/config${query}`, {
    headers: { Accept: 'application/json', ...headerPerangkat() },
    cache: 'no-store',
    credentials: 'include', // cookie HttpOnly perangkat publik
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { data } = (await response.json()) as { data: PublicQueueDisplayConfig };
  return { ...toConfig(data), unitLabel: data.unitLabel ?? 'Semua Unit' };
}

export interface PublicDisplayBoard {
  unitId: string;
  /** Panggilan terakhir di loket unit ini hari ini (tetap tampil setelah selesai). */
  current: (RawAnnouncementPayload & { status: string }) | null;
  /** Maksimal 3 nomor menunggu berikutnya untuk layanan unit ini. */
  next_queues: string[];
  generated_at: string;
}

/** Keadaan layar TV saat dibuka / di-refresh (publik, tanpa login, tanpa data pasien). */
export async function fetchPublicDisplayBoard(unitId: string | null): Promise<PublicDisplayBoard> {
  const query = unitId ? `?unit=${encodeURIComponent(unitId)}` : '';
  const response = await fetch(`${API_BASE_URL}/queue-display/board${query}`, {
    headers: { Accept: 'application/json', ...headerPerangkat() },
    cache: 'no-store',
    credentials: 'include', // cookie HttpOnly perangkat publik
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const { data } = (await response.json()) as { data: PublicDisplayBoard };
  return data;
}

export interface DoctorScheduleItem {
  id: string;
  nama: string;
  spesialisasi: string | null;
  poli: string | null;
  jamMulai: string;
  jamSelesai: string;
  istirahatMulai: string | null;
  istirahatSelesai: string | null;
  status: 'akan_praktik' | 'praktik' | 'selesai';
}

export interface PublicDoctorSchedule {
  unitId: string;
  hari: string;
  tanggal: string;
  data: DoctorScheduleItem[];
}

/** Jadwal praktik dokter hari ini untuk panel layar TV (publik, tanpa data pasien). */
export async function fetchPublicDoctorSchedule(unitId: string | null): Promise<PublicDoctorSchedule> {
  const query = unitId ? `?unit=${encodeURIComponent(unitId)}` : '';
  const response = await fetch(`${API_BASE_URL}/queue-display/doctor-schedule${query}`, {
    headers: { Accept: 'application/json', ...headerPerangkat() },
    cache: 'no-store',
    credentials: 'include', // cookie HttpOnly perangkat publik
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return (await response.json()) as PublicDoctorSchedule;
}
