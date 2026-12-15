import { useEffect, useState } from 'react';
import { API_BASE_URL } from '@/services/api';
import type { InformasiKlinikPublik } from '@/types/domain/informasiKlinik';
import type { InstitutionConfig } from '@/types/printer';

/**
 * Identitas bawaan bila server belum bisa dihubungi. Nilai sebenarnya diatur di
 * Manajemen Klinik > Informasi Klinik dan dibaca lewat `useIdentitasKlinik()`.
 */
export const INSTITUTION_CONFIG: InstitutionConfig = {
  institutionName: 'Klinik Taramedic',
  institutionAddress: 'Jl. Merdeka No. 10, Jakarta',
  institutionPhone: '031-1234567',
};

let cache: { nilai: InstitutionConfig; waktu: number } | null = null;
const CACHE_MS = 5 * 60 * 1000;

/** GET /informasi-klinik/publik (tanpa login; dipakai kiosk, layar, dan cetak uji). */
export async function ambilInformasiKlinikPublik(): Promise<InformasiKlinikPublik> {
  const res = await fetch(`${API_BASE_URL}/informasi-klinik/publik`, {
    headers: { Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return ((await res.json()) as { data: InformasiKlinikPublik }).data;
}

/**
 * Identitas klinik untuk kepala struk/tiket. Mulai dari nilai bawaan, lalu diganti data server
 * (disimpan 5 menit di memori agar kiosk tidak meminta ulang di setiap render/halaman).
 */
export function useIdentitasKlinik(): InstitutionConfig {
  const [config, setConfig] = useState<InstitutionConfig>(cache?.nilai ?? INSTITUTION_CONFIG);

  useEffect(() => {
    if (cache && Date.now() - cache.waktu < CACHE_MS) return;
    let batal = false;
    ambilInformasiKlinikPublik()
      .then(({ klinik }) => {
        const nilai: InstitutionConfig = {
          institutionName: klinik.nama || INSTITUTION_CONFIG.institutionName,
          institutionAddress: klinik.alamat,
          institutionPhone: klinik.telepon,
        };
        cache = { nilai, waktu: Date.now() };
        if (!batal) setConfig(nilai);
      })
      .catch(() => undefined); // tetap pakai nilai bawaan
    return () => {
      batal = true;
    };
  }, []);

  return config;
}
