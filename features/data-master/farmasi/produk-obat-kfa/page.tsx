'use client';

import React from 'react';
import { FarmasiPageShell } from '../components/FarmasiPageShell';
import Body from './components/ProdukObat';

export default function ProdukObatKfaWorkspace() {
  return (
    <FarmasiPageShell
      title="Produk Obat KFA"
      description="Kelola identitas produk dan alkes yang digunakan klinis dan inventori"
    >
      <Body />
    </FarmasiPageShell>
  );
}
