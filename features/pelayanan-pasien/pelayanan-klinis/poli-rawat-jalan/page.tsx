'use client';

import React from 'react';
import RawatJalan from './components/RawatJalan';

export default function PoliRawatJalanPage() {
  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 flex flex-col items-center">
      <div className="w-full max-w-[1920px] px-4 md:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Header ada di dalam RawatJalan karena bergantung pada poli terpilih. */}
        <RawatJalan />
      </div>
    </div>
  );
}
