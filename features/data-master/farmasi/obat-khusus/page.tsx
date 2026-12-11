'use client';

import React from 'react';
import { FarmasiPageShell } from '../components/FarmasiPageShell';
import Body from './components/ObatKhusus';

export default function ObatKhususWorkspace() {
  return (
    <FarmasiPageShell
      title="Obat Khusus"
      description="Kelola klasifikasi obat yang memerlukan kontrol tambahan, persetujuan, atau double check"
    >
      <Body />
    </FarmasiPageShell>
  );
}
