'use client';

import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export interface NoticeState {
  type: 'success' | 'error';
  text: string;
}

/** Notifikasi melayang (tidak menggeser tata letak halaman). Hilang otomatis setelah 4 detik. */
export function Notice({ notice, onClose }: { notice: NoticeState | null; onClose: () => void }) {
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [notice, onClose]);

  if (!notice) return null;
  const sukses = notice.type === 'success';

  return (
    <div
      role={sukses ? 'status' : 'alert'}
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[90] flex max-w-sm items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold shadow-lg ${
        sukses ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-800'
      }`}
    >
      {sukses ? <CheckCircle2 className="mt-px h-4 w-4 shrink-0" /> : <AlertCircle className="mt-px h-4 w-4 shrink-0" />}
      <span className="flex-1">{notice.text}</span>
      <button type="button" onClick={onClose} aria-label="Tutup notifikasi" className="cursor-pointer opacity-70 hover:opacity-100">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
