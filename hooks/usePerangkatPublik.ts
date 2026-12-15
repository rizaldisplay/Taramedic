'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import type { JenisPerangkatPublik, StatusPerangkatSaya } from '@/types/domain/perangkatPublik';
import { cekPerangkatSaya, URL_PAIRING } from '@/lib/perangkat-publik/perangkatApi';

const INTERVAL_MS = 2 * 60 * 1000; // heartbeat: admin melihat "Daring" (batas 5 menit di backend)

/**
 * Dipasang di halaman Mesin Antrean / Layar Antrean: kirim heartbeat dan, bila backend mewajibkan
 * perangkat terhubung (PUBLIC_DEVICE_ENFORCE), arahkan perangkat yang belum terhubung ke halaman pairing.
 * Selama mode transisi (tidak wajib), halaman tetap jalan seperti biasa.
 */
export function usePerangkatPublik(jenis: JenisPerangkatPublik) {
  const router = useRouter();
  const pathname = usePathname();
  const [status, setStatus] = useState<StatusPerangkatSaya | null>(null);

  useEffect(() => {
    let batal = false;
    const cek = async () => {
      try {
        const s = await cekPerangkatSaya();
        if (batal) return;
        setStatus(s);
        const cocok = s.terhubung && s.perangkat?.jenis === jenis;
        if (s.wajib && !cocok) {
          const kembali = typeof window !== 'undefined' ? window.location.pathname + window.location.search : pathname;
          router.replace(`${URL_PAIRING}?jenis=${jenis}&kembali=${encodeURIComponent(kembali)}`);
        }
      } catch {
        // Jaringan putus: biarkan halaman tetap tampil; cek lagi di putaran berikutnya.
      }
    };
    void cek();
    const t = setInterval(cek, INTERVAL_MS);
    return () => {
      batal = true;
      clearInterval(t);
    };
  }, [jenis, pathname, router]);

  return status;
}
