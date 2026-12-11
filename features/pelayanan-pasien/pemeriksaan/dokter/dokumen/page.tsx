"use client";

import React, { useState } from "react";

// Import Komponent-komponent Form
import { SectionHeader } from "@/features/pelayanan-pasien/pemeriksaan/dokter/components/HeaderDokumen";
import Dokumen  from "@/features/pelayanan-pasien/pemeriksaan/dokter/components/HasilPemeriksaanDokumen";
import ExternalDocument  from "@/features/pelayanan-pasien/pemeriksaan/dokter/components/EksternalDokumen";
import FooterTombol from "@/features/pelayanan-pasien/pemeriksaan/dokter/components/FooterTombol";

export default function InitialExaminationPage() {
  return (
    <div className="bg-white border-b rounded-xl border-slate-200 overflow-hidden">
      <div className="min-h-screen p-4 md:p-6 pb-24 md:pb-28 font-sans text-gray-800">
        {/* Main Dashboard Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Main Form Examination (8 Cols) */}
          <div className="lg:col-span-12 flex flex-col gap-5">
            {/* BARIS 1: Pemeriksaan Awal (Lebar) & Status Pelayanan (Lebih Kecil) */}
            {/* Section Header */}
            <SectionHeader />
            <div className="grid grid-cols-1 gap-6">
              <Dokumen />
            </div>
            <div className="grid grid-cols-1 gap-6">
              <ExternalDocument />
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <FooterTombol />
      </div>
    </div>
  );
}
