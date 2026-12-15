'use client';
// Tahap 6 wizard SDMK: status SATUSEHAT (IHS), mapping terminologi, status BPJS, dan log pengiriman.
import React from 'react';
import { ClipboardList, Link2, Loader2, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import { fetchSdmkDetail, setIntegrasiField, verifyIhs } from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import type { IntegrasiForm } from '@/types/domain/sdmk';
import { Catatan, FormSelect, Label, Section, StatusBadge, kelasTombolGaris } from './fields';

const ro = 'w-full border border-slate-200 bg-slate-50 rounded-lg px-3.5 py-2.5 text-sm text-slate-600 outline-none placeholder:text-slate-400';

function PilStatus({ teks, nada }: { teks: string; nada: 'netral' | 'baik' }) {
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${nada === 'baik' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${nada === 'baik' ? 'bg-emerald-500' : 'bg-amber-500'}`} />{teks}
    </span>
  );
}

export default function IntegrasiModal() {
  const dispatch = useAppDispatch();
  const { integrasi: f, detail, options, saving, wizard } = useAppSelector((s) => s.sdmk);
  const server = detail?.integrasi;
  const terhubung = server?.statusIhs === 'terhubung';
  const set = (field: keyof IntegrasiForm) => (value: string) => dispatch(setIntegrasiField({ field, value }));
  // SDMK draf (pendaftaran ringkas) belum punya identitas lengkap; backend menolak verifikasi.
  const identitasLengkap = !!detail && !!detail.identitas.tanggalLahir && !!detail.identitas.alamatLengkap && !!detail.identitas.nomorHP;

  const verifikasi = async () => {
    try {
      const d = await dispatch(verifyIhs()).unwrap();
      dispatch(showNotification({
        title: d.integrasi.statusIhs === 'terhubung' ? 'IHS Terverifikasi' : 'IHS Belum Terhubung',
        message: d.integrasi.ihsNumber ? `Practitioner IHS: ${d.integrasi.ihsNumber}` : 'Data praktisi belum ditemukan di SATUSEHAT.',
        type: d.integrasi.statusIhs === 'terhubung' ? 'success' : 'warning',
      }));
    } catch (e) {
      dispatch(showNotification({ title: 'Verifikasi IHS Gagal', message: (e as { message: string }).message, type: 'error' }));
    }
  };
  const muatUlang = () => { if (wizard.sdmkId) dispatch(fetchSdmkDetail(wizard.sdmkId)); };

  return (
    <div className="space-y-4">
      <Catatan nada="peringatan">
        <Lock size={15} className="shrink-0 mt-px" />
        Verifikasi SATUSEHAT memakai NIK SDMK dan hanya berjalan bila kredensial SATUSEHAT sudah dikonfigurasi di server. Integrasi BPJS Kesehatan belum tersedia.
      </Catatan>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
        <Section title="Integrasi SATUSEHAT (IHS)" icon={<Link2 size={20} />}>
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">SATUSEHAT IHS</span>
              <PilStatus teks={terhubung ? 'Terhubung' : server?.statusIhs === 'gagal' ? 'Gagal verifikasi' : 'Belum tersinkronisasi'} nada={terhubung ? 'baik' : 'netral'} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label text="Nomor IHS" />
                <input readOnly value={server?.ihsNumber ?? ''} placeholder="Terisi setelah verifikasi" className={ro} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label text="Organization ID" />
                <input readOnly value={server?.organizationId ?? ''} placeholder="Mengikuti konfigurasi fasyankes" className={ro} />
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span>Sinkron terakhir: {server?.terakhirSinkron ?? 'belum pernah'}</span>
              <button type="button" aria-label="Muat ulang status" onClick={muatUlang} className="p-1.5 rounded-lg hover:bg-slate-100"><RefreshCw size={14} /></button>
            </div>
          </div>
          <button type="button" onClick={verifikasi} disabled={!detail || !identitasLengkap || saving === 'verifyIhs'} className={kelasTombolGaris}
            title={detail && !identitasLengkap ? 'Lengkapi identitas (tanggal lahir, alamat, nomor HP) terlebih dahulu' : undefined}>
            {saving === 'verifyIhs' ? <Loader2 size={14} className="animate-spin" /> : <ShieldCheck size={14} />} Sinkronisasi sekarang
          </button>
          {detail && !identitasLengkap && <p className="text-[11px] text-amber-700">Lengkapi identitas di tahap 1 sebelum sinkronisasi.</p>}
        </Section>

        <Section title="Integrasi BPJS Kesehatan" icon={<Link2 size={20} />}>
          <div className="rounded-lg border border-slate-200 bg-slate-50/50 p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">Provider information</span>
              <PilStatus teks="Belum dikonfigurasi" nada="netral" />
            </div>
            <p className="text-xs text-slate-500">Nomor provider dan kredensial BPJS akan tersedia setelah integrasi BPJS Kesehatan dibangun.</p>
          </div>
        </Section>
      </div>

      <Section title="Mapping Terminologi" description="Dipakai saat mengirim Practitioner ke SATUSEHAT." icon={<ClipboardList size={20} />}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5">
          <FormSelect label="Mapping Spesialisasi Kemenkes" placeholder="Pilih mapping spesialisasi" value={f.mappingSpesialisasi} options={options?.mappingSpesialisasi ?? []} loading={!options} onChange={set('mappingSpesialisasi')} />
          <FormSelect label="Tipe Praktisi SATUSEHAT" placeholder="Pilih tipe praktisi" value={f.mappingTipePraktisi} options={options?.tipePraktisi ?? []} loading={!options} onChange={set('mappingTipePraktisi')} />
        </div>
      </Section>

      <Section title="Ringkasan Integrasi" description="Riwayat pengiriman ke layanan luar." icon={<ClipboardList size={20} />}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-50 text-slate-500 font-semibold">
              <tr><th className="px-3 py-2.5">Waktu</th><th className="px-3 py-2.5">Aksi</th><th className="px-3 py-2.5">Status</th><th className="px-3 py-2.5">Pesan</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(server?.logs ?? []).length === 0 && <tr><td colSpan={4} className="px-3 py-6 text-center text-slate-400">Belum ada riwayat pengiriman.</td></tr>}
              {(server?.logs ?? []).map((l) => (
                <tr key={l.id}>
                  <td className="px-3 py-2.5 text-slate-600">{l.waktu}</td>
                  <td className="px-3 py-2.5 font-medium text-[#0f3d56]">{l.aksi}</td>
                  <td className="px-3 py-2.5"><StatusBadge status={l.status} /></td>
                  <td className="px-3 py-2.5 text-slate-600">{l.pesan ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </div>
  );
}
