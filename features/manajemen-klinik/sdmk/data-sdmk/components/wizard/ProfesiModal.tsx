'use client';
// Tahap 2 wizard SDMK: profesi, kompetensi utama, pendidikan & kompetensi tambahan.
import React, { useRef, useState } from 'react';
import { FileText, GraduationCap, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import { addKompetensi, deleteKompetensi, setKompetensiField, setProfesiField } from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import { FILE_MIME_DOKUMEN, OPSI_STATUS_SDMK, validasiFile } from '@/features/data-master/umum/master-sdmk/utils/sdmkHelpers';
import type { KompetensiForm, ProfesiForm } from '@/types/domain/sdmk';
import { DateField, FormInput, FormSelect, Label, Section, kelasTombolGaris, kelasTombolKartu } from './fields';

const OPSI_STATUS = OPSI_STATUS_SDMK.map((s) => ({ value: s, label: s }));

export default function ProfesiModal() {
  const dispatch = useAppDispatch();
  const { profesi: f, profesiErrors: err, options, detail, kodeProfesi, kompetensiForm: kf, kompetensiErrors: kerr, saving } =
    useAppSelector((s) => s.sdmk);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string>();
  const fileRef = useRef<HTMLInputElement>(null);

  const set = (field: keyof ProfesiForm) => (value: string) => dispatch(setProfesiField({ field, value }));
  const setK = (field: keyof KompetensiForm) => (value: string) => dispatch(setKompetensiField({ field, value }));

  const profesiOpts = (options?.profesi ?? []).filter((p) => !f.jenisSdmk || p.jenisSdmk === f.jenisSdmk);
  const subOpts = (options?.subSpesialisasi ?? []).filter((x) => !f.spesialisasi || x.spesialisasi === f.spesialisasi);
  const kode = options?.profesi.find((p) => p.value === f.profesi)?.kode ?? kodeProfesi;
  const kompetensi = detail?.kompetensi ?? [];

  const onPickFile = (picked: File) => {
    const bad = validasiFile(picked, FILE_MIME_DOKUMEN);
    setFileError(bad ?? undefined);
    setFile(bad ? null : picked);
  };

  const tambah = async () => {
    try {
      await dispatch(addKompetensi(file)).unwrap();
      setFile(null); setFileError(undefined);
      dispatch(showNotification({ title: 'Kompetensi Ditambahkan', message: 'Kompetensi tambahan tersimpan.', type: 'success' }));
    } catch (e) {
      dispatch(showNotification({ title: 'Gagal Menambah Kompetensi', message: (e as { message: string }).message, type: 'error' }));
    }
  };

  const hapus = async (id: number) => {
    if (!window.confirm('Hapus kompetensi ini?')) return;
    try { await dispatch(deleteKompetensi(id)).unwrap(); }
    catch (e) { dispatch(showNotification({ title: 'Gagal Menghapus', message: (e as { message: string }).message, type: 'error' })); }
  };

  return (
    <Section title="Profesi & Kompetensi" description="Klasifikasi profesi digunakan untuk pelaporan dan layanan klinis." icon={<GraduationCap size={20} />}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5">
        <FormSelect label="Jenis SDMK" required placeholder="Pilih jenis SDMK" value={f.jenisSdmk} options={options?.jenisSdmk ?? []} loading={!options} error={err.jenisSdmk} onChange={set('jenisSdmk')} />
        <div className="flex flex-col gap-1.5">
          <Label text="Kode Profesi Internal" htmlFor="sdmk-kode-profesi" />
          <input id="sdmk-kode-profesi" type="text" readOnly value={kode} placeholder="Terisi otomatis setelah memilih profesi"
            className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3.5 py-2.5 text-sm text-slate-600 outline-none placeholder:text-slate-400" />
        </div>
        <FormSelect label="Profesi" required placeholder={f.jenisSdmk ? 'Pilih profesi' : 'Pilih jenis SDMK dahulu'} value={f.profesi} options={profesiOpts} disabled={!f.jenisSdmk} error={err.profesi} onChange={set('profesi')} />
        <FormSelect label="Pendidikan Terakhir" required placeholder="Pilih tingkat pendidikan" value={f.tingkatPendidikan} options={options?.tingkatPendidikan ?? []} loading={!options} error={err.tingkatPendidikan} onChange={set('tingkatPendidikan')} />
        <FormSelect label="Kompetensi Utama" required placeholder="Pilih kompetensi utama" value={f.kompetensiUtama} options={options?.kompetensiUtama ?? []} loading={!options} error={err.kompetensiUtama} onChange={set('kompetensiUtama')} />
        <FormInput label="Institusi Pendidikan" placeholder="Masukkan nama institusi" value={f.institusi} error={err.institusi} onChange={set('institusi')} />
        <FormSelect label="Spesialisasi" placeholder="Pilih spesialisasi (jika ada)" value={f.spesialisasi} options={options?.spesialisasi ?? []} loading={!options} error={err.spesialisasi} onChange={set('spesialisasi')} />
        <FormInput label="Tahun Lulus" placeholder="Contoh: 2012" inputMode="numeric" maxLength={4} value={f.tahunLulus} error={err.tahunLulus} onChange={(v) => set('tahunLulus')(v.replace(/\D/g, ''))} />
        <FormSelect label="Sub Spesialisasi" placeholder="Pilih sub spesialisasi (jika ada)" value={f.subSpesialisasi} options={subOpts} disabled={!f.spesialisasi} error={err.subSpesialisasi} onChange={set('subSpesialisasi')} />
        <FormSelect label="Status SDMK" required value={f.status} options={OPSI_STATUS} error={err.status} onChange={set('status')} />
      </div>

      {/* Kompetensi tambahan: disimpan per baris (butuh SDMK tersimpan) */}
      <div className="pt-5 border-t border-slate-100 space-y-4">
        <h4 className="text-sm font-bold text-slate-700">Kompetensi Tambahan (Sertifikat / Pelatihan / Kompetensi Lain)</h4>

        {kompetensi.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {kompetensi.map((k) => (
              <li key={k.id} className="flex items-center gap-3 px-3.5 py-2.5 text-xs">
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-[#0f3d56] truncate">{k.nama}</p>
                  <p className="text-slate-500">{k.penyelenggara} · {k.tanggalPeroleh}{k.berlakuHingga ? ` s/d ${k.berlakuHingga}` : ''}</p>
                </div>
                {k.dokumenUrl && (
                  <a href={k.dokumenUrl} target="_blank" rel="noopener noreferrer" className={kelasTombolGaris}>
                    <FileText size={14} /> Lihat
                  </a>
                )}
                <button type="button" aria-label={`Hapus ${k.nama}`} onClick={() => hapus(k.id)} disabled={saving === 'kompetensi'}
                  className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg disabled:opacity-40"><Trash2 size={16} /></button>
              </li>
            ))}
          </ul>
        )}

        <fieldset disabled={!detail} className="space-y-4 disabled:opacity-60">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-end">
            <FormInput label="Nama Kompetensi" placeholder={detail ? 'Masukkan nama kompetensi' : 'Simpan identitas terlebih dahulu'} value={kf.nama} error={kerr.nama} onChange={setK('nama')} />
            <button type="button" onClick={tambah} disabled={!detail || !kf.nama.trim() || saving === 'kompetensi'} className={`${kelasTombolKartu} h-[42px]`}>
              {saving === 'kompetensi' ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Tambah
            </button>
          </div>
          {kf.nama.trim() && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormInput label="Penyelenggara" required value={kf.penyelenggara} error={kerr.penyelenggara} onChange={setK('penyelenggara')} />
              <DateField label="Tanggal Peroleh" required value={kf.tanggalPeroleh} error={kerr.tanggalPeroleh} onChange={setK('tanggalPeroleh')} />
              <DateField label="Berlaku Hingga" value={kf.berlakuHingga} error={kerr.berlakuHingga} onChange={setK('berlakuHingga')} />
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <Label text="Bukti Kompetensi" />
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => fileRef.current?.click()} className={`${kelasTombolGaris} text-[#0b6fb8] border-sky-200`}>
                <Upload size={14} /> Unggah Berkas
              </button>
              <span className="text-xs text-slate-500 truncate">{file ? file.name : 'PDF/JPEG/PNG, maks. 2 MiB (opsional)'}</span>
            </div>
            {fileError && <p role="alert" className="text-[11px] text-red-500">{fileError}</p>}
            <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png" className="hidden"
              onChange={(e) => { const picked = e.target.files?.[0]; if (picked) onPickFile(picked); e.target.value = ''; }} />
          </div>
        </fieldset>
      </div>
    </Section>
  );
}
