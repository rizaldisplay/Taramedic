'use client';

import React from 'react';
import { FarmasiPageShell } from '../components/FarmasiPageShell';
import Body from './components/TarifObat';

export default function TarifObatWorkspace() {
  return (
    <FarmasiPageShell
      title="Tarif Obat"
      description="Kelola tarif internal menurut penjamin, satuan, dan masa berlaku. Tarif ini bukan nilai klaim"
    >
      <Body />
    </FarmasiPageShell>
  );
}
