'use client';

import React, { Suspense } from 'react';
import { Header } from './components/Header';
import Body from './components/UnitPoli';

export default function UnitPoliPage() {
  return (
    <div className="min-h-screen w-full bg-slate-50 font-sans text-slate-800 flex flex-col items-center">
      {/* Wrapper Utama: Menjamin Header dan Grid Body persis berada dalam 1 garis acuan */}
      <div className="w-full max-w-[1920px] px-4 md:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Header Utama */}
        <Header
          title="Unit & Poli"
          subtitle="Organisasi"
          description="Daftar unit klinik, cara tiap unit melayani pasien, dan penjamin yang bisa dipilih saat pendaftaran."
        />
        <Suspense fallback={null}>
          <Body />
        </Suspense>
      </div>
    </div>
  );
}