'use client';

import React from 'react';
import { FarmasiPageShell } from '../components/FarmasiPageShell';
import Body from './components/Racikan';

export default function RacikanWorkspace() {
  return (
    <FarmasiPageShell
      title="Racikan"
      description="Kelola template racikan sebagai titik awal, resep tetap menyimpan snapshot bahan aktual"
    >
      <Body />
    </FarmasiPageShell>
  );
}
