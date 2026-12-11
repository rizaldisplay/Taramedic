'use client';

import React from 'react';
import MasterPasien from './components/MasterPasien';

export default function MasterDataPasienPage() {
  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 dark:text-slate-200">
      <div className="w-full max-w-[1920px] mx-auto px-4 md:px-6 lg:px-8 py-6">
        <MasterPasien />
      </div>
    </div>
  );
}
