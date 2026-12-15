'use client';

import React, { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Loader2, X } from 'lucide-react';

export interface NoticeState {
  /** info = proses berjalan (tidak hilang otomatis, tanpa tombol tutup). */
  type: 'success' | 'error' | 'info';
  text: string;
  /** Rincian tambahan, mis. baris impor yang gagal. */
  detail?: string[];
}

const GAYA: Record<NoticeState['type'], string> = {
  success: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  info: 'border-[#bfe6ee] bg-[#edf7fc] text-[#0f3d56]',
};

/**
 * Notifikasi melayang (tidak menggeser tata letak halaman). Sukses hilang setelah 4 detik,
 * error dengan rincian bertahan sampai ditutup, info (progres) bertahan sampai diganti.
 */
export function Notice({ notice, onClose }: { notice: NoticeState | null; onClose: () => void }) {
  useEffect(() => {
    if (!notice || notice.type === 'info' || notice.detail?.length) return;
    const t = setTimeout(onClose, notice.type === 'error' ? 6000 : 4000);
    return () => clearTimeout(t);
  }, [notice, onClose]);

  if (!notice) return null;
  const Ikon = notice.type === 'success' ? CheckCircle2 : notice.type === 'error' ? AlertCircle : Loader2;

  return (
    <div
      role={notice.type === 'error' ? 'alert' : 'status'}
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[90] flex max-w-sm items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold shadow-lg ${GAYA[notice.type]}`}
    >
      <Ikon className={`mt-px h-4 w-4 shrink-0 ${notice.type === 'info' ? 'animate-spin' : ''}`} />
      <div className="flex-1 min-w-0">
        <p>{notice.text}</p>
        {notice.detail && notice.detail.length > 0 && (
          <ul className="mt-1.5 max-h-40 overflow-y-auto space-y-0.5 font-normal list-disc pl-4">
            {notice.detail.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
        )}
      </div>
      {notice.type !== 'info' && (
        <button type="button" onClick={onClose} aria-label="Tutup notifikasi" className="cursor-pointer opacity-70 hover:opacity-100">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
