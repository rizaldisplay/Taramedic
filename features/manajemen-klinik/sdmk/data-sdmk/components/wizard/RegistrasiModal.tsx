'use client';
// Tahap 3 wizard SDMK: STR, daftar SIP, sertifikat lain, dan ringkasan registrasi.
import React from 'react';
import { BadgeCheck, ClipboardList, Edit2, FileBadge, Info, Loader2, Plus, ShieldCheck, Trash2, TriangleAlert } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import { deleteSip, openSip, setSertifikatLain, setStrField, verifyStr } from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import type { StrForm } from '@/types/domain/sdmk';
import { Catatan, DateField, FormInput, FormSelect, Label, Section, StatusBadge, kelasTombolGaris, kelasTombolKartu } from './fields';
import AddSipModal from './SIPModal';

function Ubin({ label, nilai }: { label: string; nilai: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/60 px-3 py-2.5">
      <dt className="text-[11px] text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-bold text-[#0f3d56]">{nilai}</dd>
    </div>
  );
}

export default function RegistrasiModal() {
  const dispatch = useAppDispatch();
  const { str: f, strErrors: err, options, detail, sertifikatLain, saving } = useAppSelector((s) => s.sdmk);
  const set = (field: keyof StrForm) => (value: string) => dispatch(setStrField({ field, value }));
  const sip = detail?.sip ?? [];
  const strServer = detail?.str ?? null;
  const statusStr = strServer?.status ?? 'Menunggu verifikasi';

  const verifikasi = async () => {
    try {
      const d = await dispatch(verifyStr()).unwrap();
      dispatch(showNotification({
        title: d.str?.status === 'Valid' ? 'STR Valid' : 'STR Perlu Perhatian',
        message: `Status STR: ${d.str?.status ?? '-'}`, type: d.str?.status === 'Valid' ? 'success' : 'warning',
      }));
    } catch (e) {
      dispatch(showNotification({ title: 'Verifikasi Gagal', message: (e as { message: string }).message, type: 'error' }));
    }
  };

  const hapus = async (id: number, nomor: string) => {
    if (!window.confirm(`Hapus SIP ${nomor}?`)) return;
    try { await dispatch(deleteSip(id)).unwrap(); }
    catch (e) { dispatch(showNotification({ title: 'Gagal Menghapus SIP', message: (e as { message: string }).message, type: 'error' })); }
  };

  const aktif = sip.filter((x) => x.status === 'Aktif').length;
  const berdokumen = sip.length; // dokumen wajib untuk setiap SIP

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-4 items-start">
      <div className="space-y-4 min-w-0">
        <Section
          title="STR (Surat Tanda Registrasi)" icon={<BadgeCheck size={20} />}
          right={<span className="px-2.5 py-1 rounded-full bg-sky-50 text-[11px] font-bold text-[#0b6fb8] whitespace-nowrap">{statusStr}</span>}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5">
            <FormInput label="Nomor STR" required placeholder="Masukkan nomor STR" value={f.nomorStr} error={err.nomorStr} onChange={set('nomorStr')} />
            <DateField label="Tanggal Terbit" required value={f.tanggalTerbit} error={err.tanggalTerbit} onChange={set('tanggalTerbit')} />
            <DateField label="Berlaku Hingga" required value={f.berlakuHingga} error={err.berlakuHingga} onChange={set('berlakuHingga')} />
            <FormSelect label="Organisasi Penerbit" required placeholder="Pilih organisasi penerbit" value={f.organisasiPenerbit} options={options?.organisasiPenerbitStr ?? []} loading={!options} error={err.organisasiPenerbit} onChange={set('organisasiPenerbit')} />
            <div className="flex flex-col gap-1.5">
              <Label text="Status STR" />
              <div className="flex items-center justify-between gap-2 border border-slate-200 bg-slate-50 rounded-lg px-3.5 py-2">
                <StatusBadge status={statusStr} />
                <button type="button" onClick={verifikasi} disabled={!strServer || saving === 'verifyStr'}
                  title={strServer ? undefined : 'Simpan STR terlebih dahulu'} className={`${kelasTombolGaris} py-1.5`}>
                  {saving === 'verifyStr' ? <Loader2 size={13} className="animate-spin" /> : <ShieldCheck size={13} />} Verifikasi
                </button>
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label text="Tanggal Verifikasi" />
              <p className="border border-slate-200 bg-slate-50 rounded-lg px-3.5 py-2.5 text-sm text-slate-600">{strServer?.tanggalVerifikasi || 'Belum diverifikasi'}</p>
            </div>
          </div>
        </Section>

        <Section
          title="SIP (Surat Izin Praktik)" icon={<BadgeCheck size={20} />}
          right={
            <button type="button" disabled={!detail} onClick={() => dispatch(openSip(undefined))} className={kelasTombolKartu}>
              <Plus size={14} /> Tambah
            </button>
          }
        >
          <Catatan><Info size={15} className="shrink-0 mt-px text-[#0b6fb8]" /> SDMK dapat memiliki lebih dari satu SIP sesuai tempat praktik. Setiap SIP dicatat terpisah beserta dokumennya.</Catatan>
          {sip.length === 0 ? (
            <div className="py-8 text-center">
              <ShieldCheck size={22} className="mx-auto text-slate-400" />
              <p className="mt-2 text-xs font-bold text-slate-600">Belum ada SIP</p>
              <p className="text-xs text-slate-400">{detail ? 'Tambahkan SIP setelah dokumen resmi tersedia.' : 'Simpan identitas terlebih dahulu untuk menambah SIP.'}</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {sip.map((x) => (
                <li key={x.id} className="flex items-center gap-3 px-3.5 py-3 text-xs">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-[#0f3d56]">{x.nomorSip}</p>
                    <p className="text-slate-500 truncate">{x.tempatPraktik} · {x.wilayah}</p>
                    <p className="text-slate-500">{x.tanggalTerbit} s/d {x.berlakuHingga}</p>
                  </div>
                  <StatusBadge status={x.status} />
                  <button type="button" aria-label={`Ubah SIP ${x.nomorSip}`} onClick={() => dispatch(openSip(x.id))} className="p-1.5 text-[#0b6fb8] hover:bg-sky-50 rounded-lg"><Edit2 size={16} /></button>
                  <button type="button" aria-label={`Hapus SIP ${x.nomorSip}`} onClick={() => hapus(x.id, x.nomorSip)} disabled={saving === 'sip'} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg disabled:opacity-40"><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Sertifikat Lain" description="Opsional. Disimpan bersama STR." icon={<FileBadge size={20} />}>
          <FormInput label="Daftar sertifikat" placeholder="Contoh: ACLS, ATLS, Sertifikat Kompetensi" value={sertifikatLain} onChange={(v) => dispatch(setSertifikatLain(v))} maxLength={500} />
        </Section>
      </div>

      <div className="space-y-4 min-w-0 lg:sticky lg:top-0">
        <Section title="Ringkasan Registrasi" icon={<ClipboardList size={20} />}>
          <dl className="grid grid-cols-2 gap-2.5">
            <Ubin label="Status STR" nilai={statusStr} />
            <Ubin label="Jumlah SIP aktif" nilai={aktif} />
            <Ubin label="Total SIP" nilai={sip.length} />
            <Ubin label="Dokumen SIP terlampir" nilai={berdokumen} />
          </dl>
        </Section>
        <Catatan nada="peringatan">
          <TriangleAlert size={15} className="shrink-0 mt-px" />
          Verifikasi menandai bahwa petugas sudah mencocokkan dokumen STR; sistem hanya memeriksa masa berlakunya. Pengecekan ke KKI/SATUSEHAT belum tersedia, jadi status ini catatan lokal.
        </Catatan>
      </div>

      <AddSipModal />
    </div>
  );
}
