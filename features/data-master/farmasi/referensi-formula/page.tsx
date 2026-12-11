'use client';

import React from 'react';
import { FarmasiPageShell } from '../components/FarmasiPageShell';
import Body from './components/ReferensiFormula';

export default function ReferensiFarmasiWorkspace() {
  return (
    <FarmasiPageShell
      title="Referensi Farmasi"
      description="Kelola referensi kanonis yang digunakan oleh produk, resep, dan proses farmasi"
    >
      <Body />
    </FarmasiPageShell>
  );
}
