import type { KesiapanSatuSehat } from '@/types/domain/pasien';

export const CARD =
  'bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)]';

export const KESIAPAN_META: Record<KesiapanSatuSehat, { label: string; className: string; hint: string }> = {
  terhubung: {
    label: 'Terhubung',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
    hint: 'Pasien sudah memiliki nomor IHS SATUSEHAT.',
  },
  siap: {
    label: 'Siap dikirim',
    className: 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/40 dark:text-cyan-300 dark:border-cyan-800',
    hint: 'Data wajib lengkap; menunggu pencarian/pendaftaran ke SATUSEHAT.',
  },
  perlu_dilengkapi: {
    label: 'Perlu dilengkapi',
    className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
    hint: 'Ada data wajib yang kurang atau tidak valid untuk SATUSEHAT.',
  },
};

export const ALASAN_NONAKTIF = [
  { value: 'duplikat', label: 'Data ganda (duplikat)', hint: 'Pasien terdaftar lebih dari satu kali. Gunakan No. RM yang lain.' },
  { value: 'meninggal', label: 'Meninggal dunia', hint: 'Dikirim ke SATUSEHAT sebagai deceasedBoolean = true.' },
  { value: 'lainnya', label: 'Lainnya', hint: 'Wajib menuliskan catatan.' },
] as const;

/** Sama dengan PatientPolicy::create: Superadmin, Admin Sistem, Perawat, Petugas Pendaftaran. */
export const bisaKelola = (roles: string[] | undefined) =>
  !!roles?.some((r) => r === 'admin' || r === 'admin_sistem' || r === 'perawat' || r === 'pendaftaran');
