'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { Inbox } from 'lucide-react';

/** Judul Alur Persetujuan + tombol kembali ke Kotak Persetujuan. */
export const Header: React.FC = () => {
  const router = useRouter();

  return (
    <header className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1 font-sans">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl md:text-2xl font-extrabold text-[#0f3d56] dark:text-slate-100 tracking-tight leading-tight">Alur Persetujuan</h1>
        <p className="text-xs text-slate-400">Tentukan rantai penyetuju untuk dokumen lintas operasional. Hanya admin yang dapat mengubah alur.</p>
      </div>
      <button
        type="button"
        onClick={() => router.push('/kotak-persetujuan')}
        className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold text-[#0f3d56] dark:text-slate-100 bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
      >
        <Inbox className="w-3.5 h-3.5 shrink-0" />
        <span>Kotak Persetujuan</span>
      </button>
    </header>
  );
};

export default Header;
