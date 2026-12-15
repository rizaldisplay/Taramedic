import { Suspense } from 'react';
import PairingPerangkat from '@/features/pelayanan-pasien/antrean-publik/pairing-perangkat/PairingPerangkat';

export const metadata = { title: 'Pairing perangkat | Taramedic' };

export default function PairingPerangkatPage() {
  return (
    <Suspense fallback={null}>
      <PairingPerangkat />
    </Suspense>
  );
}
