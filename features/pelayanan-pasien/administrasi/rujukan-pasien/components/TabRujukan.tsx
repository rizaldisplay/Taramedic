'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { FileInput, FileOutput, History } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import type { ArahRujukan, Rujukan, TabRujukan as Tab } from '@/types/domain/rujukan';
import { fetchRujukanOptions, setRujukanTab } from '../slices/referralSlice';
import DaftarRujukan from './DaftarRujukan';
import ModalRujukan from './ModalRujukan';
import DetailRujukan from './DetailRujukan';

const TAB_ITEMS: { key: Tab; label: string; icon: React.ElementType }[] = [
  { key: 'masuk', label: 'Rujukan Masuk', icon: FileInput },
  { key: 'keluar', label: 'Rujukan Keluar', icon: FileOutput },
  { key: 'riwayat', label: 'Riwayat Rujukan', icon: History },
];

/**
 * Rujukan pasien: masuk, keluar, riwayat (selesai/ditolak/dibatalkan).
 * Data mengikuti FHIR ServiceRequest (SATUSEHAT) lewat /referrals.
 */
export default function TabRujukan() {
  const dispatch = useAppDispatch();
  const { tab, ringkasan } = useAppSelector((s) => s.referral);

  const [reloadKey, setReloadKey] = useState(0);
  const [modal, setModal] = useState<{ arah: ArahRujukan; asal?: Rujukan | null } | null>(null);
  const [detailId, setDetailId] = useState<number | null>(null);

  useEffect(() => {
    dispatch(fetchRujukanOptions());
  }, [dispatch]);

  const refresh = useCallback(() => setReloadKey((n) => n + 1), []);

  const counts: Record<Tab, number | undefined> = {
    masuk: ringkasan?.masuk,
    keluar: ringkasan?.keluar,
    riwayat: ringkasan?.riwayat,
  };

  return (
    <div className="w-full h-full font-sans text-slate-700">
      <div
        role="tablist"
        aria-label="Navigasi Rujukan Pasien"
        className="grid grid-cols-1 sm:grid-cols-3 bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-800 overflow-hidden divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-slate-800"
      >
        {TAB_ITEMS.map(({ key, label, icon: Icon }) => {
          const active = tab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => dispatch(setRujukanTab(key))}
              className={`relative flex items-center justify-center gap-2 py-3.5 px-4 text-xs sm:text-sm transition-colors cursor-pointer ${
                active ? 'bg-[#f0f9fb] dark:bg-cyan-950/40 text-[#008ba6] font-bold' : 'text-slate-500 font-semibold hover:bg-slate-50/80 dark:hover:bg-slate-800/60'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#009bb8]' : 'text-slate-400'}`} />
              <span>{label}</span>
              <span className={`ml-0.5 px-2 py-0.5 text-[11px] font-semibold rounded-full ${active ? 'bg-cyan-100/80 text-[#007b94]' : 'bg-slate-100 text-slate-500'}`}>
                {counts[key] ?? '–'}
              </span>
              {active && <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#009bb8]" />}
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 my-3.5 px-1 text-xs">
        <span className="text-slate-500">Masuk & Keluar menampilkan rujukan yang masih berjalan (Menunggu/Diterima).</span>
        <span className="flex items-center gap-2 font-semibold text-slate-600">
          Rujukan balik tertaut
          <span className="w-6 h-6 rounded-full bg-teal-50 border border-teal-200/80 text-teal-700 font-bold flex items-center justify-center">
            {ringkasan?.rujukanBalik ?? 0}
          </span>
        </span>
      </div>

      <DaftarRujukan reloadKey={reloadKey} onCreate={(arah) => setModal({ arah })} onSelect={(r) => setDetailId(r.id)} />

      {modal && (
        <ModalRujukan
          arah={modal.arah}
          asal={modal.asal}
          onClose={() => setModal(null)}
          onSaved={(r) => {
            setModal(null);
            refresh();
            setDetailId(r.id);
          }}
        />
      )}

      {detailId !== null && (
        <DetailRujukan
          key={detailId}
          id={detailId}
          onClose={() => setDetailId(null)}
          onChanged={refresh}
          onRujukanBalik={(asal) => {
            setDetailId(null);
            // Masuk -> balik keluar ke faskes pengirim; keluar -> catat balikan masuk dari faskes tujuan.
            setModal({ arah: asal.arah === 'masuk' ? 'keluar' : 'masuk', asal });
          }}
        />
      )}
    </div>
  );
}
