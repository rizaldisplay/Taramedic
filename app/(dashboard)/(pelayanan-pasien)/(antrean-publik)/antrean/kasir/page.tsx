import React from 'react';
import { AntreanHeader } from '@/features/pelayanan-pasien/antrean-publik/AntreanHeader';
import { MetricCards } from '@/features/pelayanan-pasien/antrean-publik/MetricCards';
import { QueueTable } from '@/features/pelayanan-pasien/antrean-publik/QueueTabelKasir';
import { ActionPanel } from '@/features/pelayanan-pasien/antrean-publik/ActionPanelKasir';

export default function AntreanPoliPage() {
  return (
    <>
      <AntreanHeader 
        title="Antrean Kasir"
        subtitle="Kasir Rawat Jalan"
        staffName="Petugas Kasir: Budi Santoso"
      />
      <MetricCards />
      
      <div className="flex gap-6 items-start">
        <QueueTable />
        <ActionPanel />
      </div>
    </>
  );
}