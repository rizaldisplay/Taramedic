import { redirect } from 'next/navigation';

// Master Penjamin kini menjadi tab di halaman Unit & Poli (mockup lama: features/manajemen-klinik/organisasi/master-penjamin).
export default function MasterPenjaminRedirect() {
  redirect('/organisasi-unit-poli?tab=penjamin');
}
