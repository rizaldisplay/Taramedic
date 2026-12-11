'use client';

import React from 'react';
import { FarmasiPageShell } from '../components/FarmasiPageShell';
import Body from './components/Produsen';

export default function ProdusenWorkspace() {
  return (
    <FarmasiPageShell
      title="Produsen"
      description="Kelola identitas produsen dan perusahaan pembuat produk farmasi"
    >
      <Body />
    </FarmasiPageShell>
  );
}
