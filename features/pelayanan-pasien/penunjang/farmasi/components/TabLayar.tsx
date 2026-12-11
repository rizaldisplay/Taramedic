'use client'; // Jangan lupa tambahkan ini karena kita menggunakan useState

import React, { useState } from 'react';
import DashboardLayout from '@/components/layouts/DashboardLayout';
import RingkasanPage from '@/features/pelayanan-pasien/penunjang/farmasi/ringkasan/page';
import ResepPage from '@/features/pelayanan-pasien/penunjang/farmasi/resep/page';
import VerifikasiPage from '@/features/pelayanan-pasien/penunjang/farmasi/verifikasi/page';
import DispensingPage from '@/features/pelayanan-pasien/penunjang/farmasi/dispensing/page';
import SerahObatPage from '@/features/pelayanan-pasien/penunjang/farmasi/serah-obat/page';
import RiwayatPage from '@/features/pelayanan-pasien/penunjang/farmasi/riwayat/page';
import TopHeader from '@/features/pelayanan-pasien/penunjang/farmasi/components/TopHeaderInfo';

export default function FarmasiPage() {
  // Pindahkan state ke sini. Set default tab yang terbuka pertama kali
  const [activeTab, setActiveTab] = useState('Ringkasan');

  // Fungsi untuk me-render komponen berdasarkan tab yang aktif
  const renderContent = () => {
    switch (activeTab) {
      case 'Ringkasan':
        return <RingkasanPage />
      case 'Resep':
        return <ResepPage />;
      case 'Verifikasi':
        return <VerifikasiPage />;
      case 'Dispensing':
        return <DispensingPage />;
      case 'Serah Obat':
        return <SerahObatPage />;
      default:
        return <RiwayatPage />;
    }
  };

  return (
    <DashboardLayout>
        {/* Kirim state dan setter-nya ke header sebagai props */}
        <TopHeader activeTab={activeTab} onTabChange={setActiveTab} />
        
        {/* Area Konten Dinamis */}
        <div className="mt-4 md:mt-6">
          {renderContent()}
        </div>
    </DashboardLayout>
  );
}