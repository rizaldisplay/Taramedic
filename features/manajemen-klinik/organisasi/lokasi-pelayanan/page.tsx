'use client';

import React from 'react';
import { Header } from './components/Header';
import Body from './components/LokasiPelayanan';

export default function LokasiPelayananPage() {
  return (
    <div className="flex min-h-screen w-full flex-col items-center bg-slate-50 font-sans text-slate-800">
      <div className="flex w-full max-w-[1920px] flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <Header
          title="Lokasi Pelayanan"
          subtitle="Organisasi"
          description="Gedung, lantai, dan ruang tempat pasien dilayani, dipakai kunjungan, jadwal, penempatan SDMK, dan panggilan poli."
        />
        <Body />
      </div>
    </div>
  );
}
