'use client'; // Jangan lupa tambahkan ini karena kita menggunakan useState

import React, { useState } from 'react';
import Ringkasan from '@/features/pelayanan-pasien/pemeriksaan/dokter/ringkasan/page';
import Anamnesis from '@/features/pelayanan-pasien/pemeriksaan/dokter/anamnesis/page';
import Pemeriksaan from '@/features/pelayanan-pasien/pemeriksaan/dokter/pemeriksaan/page';
import AsesmenDanDiagnosis from '@/features/pelayanan-pasien/pemeriksaan/dokter/assesmen-diagnosis/page';
import Penunjang from '@/features/pelayanan-pasien/pemeriksaan/dokter/penunjang/page';
import TindakanDanRencana from '@/features/pelayanan-pasien/pemeriksaan/dokter/tindakan-rencana/page';
import CPPT from '@/features/pelayanan-pasien/pemeriksaan/dokter/cppt/page';
import Resep from '@/features/pelayanan-pasien/pemeriksaan/dokter/resep/page';
import Dokumen from '@/features/pelayanan-pasien/pemeriksaan/dokter/dokumen/page';
import TopHeader from '@/features/pelayanan-pasien/pemeriksaan/dokter/components/TopHeaderInfo';

export default function PemeriksaanPage() {
  // Pindahkan state ke sini. Set default tab yang terbuka pertama kali
  const [activeTab, setActiveTab] = useState('Ringkasan');

  // Fungsi untuk me-render komponen berdasarkan tab yang aktif
  const renderContent = () => {
    switch (activeTab) {
      case 'Anamnesis':
        return <Anamnesis/>
      case 'Pemeriksaan':
        return <Pemeriksaan/>;
      case 'Asesmen & Diagnosis':
        return <AsesmenDanDiagnosis/>;
      case 'Penunjang':
        return <Penunjang/>;
      case 'Tindakan & Rencana':
        return <TindakanDanRencana/>;
      case 'Resep':
        return <Resep/>;
      case 'CPPT':
        return <CPPT/>;
      case 'Dokumen':
        return <Dokumen/>
      default:
        return <Ringkasan/>;
    }
  };

  return (
    <>
        {/* Kirim state dan setter-nya ke header sebagai props */}
        <TopHeader activeTab={activeTab} onTabChange={setActiveTab} />
        
        {/* Area Konten Dinamis */}
        <div className="mt-4 md:mt-6">
          {renderContent()}
        </div>
    </>
  );
}