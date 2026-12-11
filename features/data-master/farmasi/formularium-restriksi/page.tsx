'use client';

import React from 'react';
import { FarmasiPageShell } from '../components/FarmasiPageShell';
import Body from './components/FormulariumRestriksi';

export default function FormulariumRestriksiWorkspace() {
  return (
    <FarmasiPageShell
      title="Formularium & Restriksi"
      description="Kelola formularium dan restriksi obat, termasuk kebutuhan persetujuan sebelum obat diproses"
    >
      <Body />
    </FarmasiPageShell>
  );
}
