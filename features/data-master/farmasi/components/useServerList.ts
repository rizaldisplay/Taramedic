'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Halaman, MetaHalaman, RingkasanFarmasi } from '@/types/domain/farmasi';
import { fetchRingkasan, pesanError } from '../services/farmasiApi';

/** Nilai yang baru berubah setelah `delay` ms tanpa perubahan (untuk kotak pencarian). */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

const META_KOSONG: MetaHalaman = { currentPage: 1, perPage: 10, totalData: 0, lastPage: 1 };

/**
 * Daftar berhalaman dari server. `fetcher` dipanggil ulang setiap `key` berubah (gabungkan semua filter
 * ke dalam key) atau saat `reload()` dipanggil. Respons lama yang datang terlambat diabaikan.
 *
 * - `loading`: belum ada data sama sekali (muat pertama) -> tampilkan teks "Memuat…".
 * - `refreshing`: sedang memuat ulang; baris lama tetap tampil agar tabel tidak berkedip.
 * - `version`: naik hanya lewat `reload()` (setelah simpan/ubah status) -> pemicu muat ulang ringkasan.
 */
export function useServerList<T>(
  fetcher: () => Promise<Halaman<T>>,
  key: string,
  onError: (pesan: string) => void,
) {
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState<MetaHalaman>(META_KOSONG);
  const [pending, setPending] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let batal = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- status muat untuk permintaan baru
    setPending(true);
    fetcher()
      .then((res) => {
        if (batal) return;
        setItems(res.data);
        setMeta(res.meta);
      })
      .catch((e) => {
        if (!batal) onError(pesanError(e, 'Gagal memuat data.'));
      })
      .finally(() => {
        if (batal) return;
        setPending(false);
        setLoaded(true);
      });
    return () => {
      batal = true;
    };
    // fetcher & onError sengaja tidak jadi dependensi: perubahan filter diwakili `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return {
    items,
    setItems,
    meta,
    loading: pending && !loaded,
    refreshing: pending && loaded,
    version,
    reload,
  };
}

/** Ringkasan master farmasi (jumlah per jenis referensi, produk, produsen); dimuat ulang saat `key` berubah. */
export function useRingkasanFarmasi(key: string | number) {
  const [ringkasan, setRingkasan] = useState<RingkasanFarmasi | null>(null);
  useEffect(() => {
    let batal = false;
    fetchRingkasan()
      .then((r) => !batal && setRingkasan(r))
      .catch(() => undefined); // angka ringkasan bersifat pelengkap
    return () => {
      batal = true;
    };
  }, [key]);
  return ringkasan;
}

/** Kelas tbody saat memuat ulang: baris lama diredupkan, bukan dikosongkan. */
export const kelasMemuatUlang = (refreshing: boolean) =>
  refreshing ? ' opacity-60 transition-opacity' : ' transition-opacity';
