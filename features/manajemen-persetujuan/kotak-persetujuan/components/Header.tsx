'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { SlidersHorizontal } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import { isPengelola } from '@/types/role';

/** Judul Kotak Persetujuan + tombol "Atur alur" (hanya admin; backend tetap membatasi). */
export const Header: React.FC = () => {
  const router = useRouter();
  const isAdmin = useAppSelector((s) => isPengelola(s.auth.user?.roles));

  return (
    <header className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 font-sans">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl md:text-2xl font-extrabold text-[#0f3d56] dark:text-slate-100 tracking-tight leading-tight">Kotak Persetujuan</h1>
        <p className="text-xs text-slate-400">Tinjau pengajuan, ambil keputusan sesuai tahap Anda, dan telusuri riwayat persetujuan.</p>
      </div>
      {isAdmin && (
        <button
          type="button"
          onClick={() => router.push('/alur-persetujuan')}
          className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-[#0f3d56] dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
          <span>Atur alur</span>
        </button>
      )}
    </header>
  );
};

export default Header;
