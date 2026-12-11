'use client';

import React from 'react';
import { Header } from './components/Header';
import TabRujukan from './components/TabRujukan';

export default function RujukanPasienWorkspace() {
  return (
    <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 flex flex-col items-center">
      {/* Wrapper Utama: Menjamin Header dan Grid Body persis berada dalam 1 garis acuan */}
      <div className="w-full max-w-[1920px] px-4 md:px-6 lg:px-8 py-6 flex flex-col gap-6">
        {/* Header Utama */}
        <Header
          description="Catat rujukan masuk, buat rujukan keluar & rujukan balik sesuai standar SATUSEHAT."
          historyButtonText=""
          auditButtonText=""
        />
        <TabRujukan />
      </div>
    </div>
  );
}