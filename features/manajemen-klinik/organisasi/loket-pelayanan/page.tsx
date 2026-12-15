'use client';

import React from 'react';
import { Header } from './components/Header';
import Body from './components/LoketPelayanan';

export default function LoketPelayananPage() {
  return (
    <div className="flex min-h-screen w-full flex-col items-center bg-slate-50 font-sans text-slate-800">
      <div className="flex w-full max-w-[1920px] flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <Header
          title="Loket Pelayanan"
          subtitle="Organisasi"
          description="Loket pendaftaran, poli, farmasi, dan kasir: layanan antrean yang dipanggil tiap loket dan petugas yang sedang memakainya."
        />
        <Body />
      </div>
    </div>
  );
}
