'use client';
// Tahap 1 wizard SDMK: identitas pribadi + alamat, identitas sistem, foto profil, kontak darurat.
import React from 'react';
import { ChevronRight, Loader2, Phone, ScanFace, User, UserRound } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import { cekNikSdmk, setIdentitasField, uploadFoto } from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import { FILE_MIME_FOTO, validasiFile } from '@/features/data-master/umum/master-sdmk/utils/sdmkHelpers';
import type { IdentitasForm } from '@/types/domain/sdmk';
import { DateField, FormInput, FormSelect, Label, RadioGroup, Section, inputCls } from './fields';
import RegionFields from './RegionFields';

export default function IdentitasModal() {
  const dispatch = useAppDispatch();
  const { identitas: f, identitasErrors: err, options, nikStatus, nikMessage, wizard, fotoUrl, saving, detail } =
    useAppSelector((s) => s.sdmk);
  const set = (field: keyof IdentitasForm) => (value: string) => dispatch(setIdentitasField({ field, value }));
  const fotoRef = React.useRef<HTMLInputElement>(null);

  // NIK diperiksa otomatis begitu 16 digit (endpoint ber-throttle; hanya mengembalikan nama tersamar).
  const ubahNik = (v: string) => {
    const nik = v.replace(/\D/g, '').slice(0, 16);
    set('nik')(nik);
    if (nik.length === 16 && nik !== detail?.identitas.nik) {
      dispatch(cekNikSdmk({ nik, exceptId: wizard.sdmkId ?? undefined }));
    }
  };

  const onFoto = (file: File) => {
    const bad = validasiFile(file, FILE_MIME_FOTO);
    if (bad) { dispatch(showNotification({ title: 'Foto Ditolak', message: bad, type: 'error' })); return; }
    dispatch(uploadFoto(file)).unwrap().catch((e: { message: string }) =>
      dispatch(showNotification({ title: 'Gagal Mengunggah', message: e.message, type: 'error' })));
  };
  const bisaUnggah = !!wizard.sdmkId && saving !== 'foto';

  return (
    <div className="space-y-4">
      <Section title="Identitas Pribadi" description="Data sesuai dokumen identitas resmi." icon={<User size={20} />}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-5">
          <div className="flex flex-col gap-1.5">
            <Label text="NIK" required htmlFor="sdmk-nik" />
            <input
              id="sdmk-nik" type="text" inputMode="numeric" maxLength={16} placeholder="16 digit NIK" value={f.nik}
              onChange={(e) => ubahNik(e.target.value)} aria-invalid={!!err.nik} aria-describedby="sdmk-nik-info"
              data-sdmk-error={err.nik ? 'true' : undefined} className={inputCls(err.nik)}
            />
            <p id="sdmk-nik-info" role={err.nik || nikStatus === 'exists' ? 'alert' : undefined}
              className={`text-[11px] ${err.nik || nikStatus === 'exists' || nikStatus === 'error' ? 'text-red-500' : nikStatus === 'available' ? 'text-emerald-600' : 'text-slate-400'}`}>
              {err.nik ?? (nikStatus === 'checking' ? 'Memeriksa NIK…' : nikMessage || `${f.nik.length}/16 digit NIK`)}
            </p>
          </div>
          <FormInput label="Nama Lengkap" required placeholder="Nama lengkap sesuai identitas" value={f.namaLengkap} error={err.namaLengkap} onChange={set('namaLengkap')} />
          <FormInput label="Gelar Depan" placeholder="Contoh: dr., apt., Ns." value={f.gelarDepan} error={err.gelarDepan} onChange={set('gelarDepan')} />
          <FormInput label="Gelar Belakang" placeholder="Contoh: Sp.PD, M.Kes" value={f.gelarBelakang} error={err.gelarBelakang} onChange={set('gelarBelakang')} />
          <FormInput label="Tempat Lahir" placeholder="Contoh: Bandung" value={f.tempatLahir} error={err.tempatLahir} onChange={set('tempatLahir')} />
          <DateField label="Tanggal Lahir" required value={f.tanggalLahir} error={err.tanggalLahir} onChange={set('tanggalLahir')} />
          <RadioGroup label="Jenis Kelamin" required name="jenis_kelamin_sdmk" value={f.jenisKelamin} options={['Laki-laki', 'Perempuan'] as const} onChange={set('jenisKelamin') as (v: 'Laki-laki' | 'Perempuan') => void} />
          <FormSelect label="Kewarganegaraan" required placeholder="Pilih kewarganegaraan" value={f.kewarganegaraan} options={options?.kewarganegaraan ?? []} loading={!options} error={err.kewarganegaraan} onChange={set('kewarganegaraan')} />
          <FormInput label="No. HP" required placeholder="08xxxxxxxxxx" inputMode="tel" maxLength={16} value={f.nomorHP} error={err.nomorHP} onChange={(v) => set('nomorHP')(v.replace(/[^\d+]/g, ''))} />
          <FormInput label="Email" placeholder="nama@email.com" type="email" value={f.email} error={err.email} onChange={set('email')} />
          <div className="sm:col-span-2 flex flex-col gap-1.5">
            <Label text="Alamat Lengkap" required htmlFor="sdmk-alamat" />
            <textarea
              id="sdmk-alamat" rows={3} placeholder="Nama jalan, nomor, RT/RW, kelurahan/desa" value={f.alamatLengkap}
              onChange={(e) => set('alamatLengkap')(e.target.value)} aria-invalid={!!err.alamatLengkap}
              data-sdmk-error={err.alamatLengkap ? 'true' : undefined} className={`${inputCls(err.alamatLengkap)} resize-y`}
            />
            {err.alamatLengkap && <p role="alert" className="text-[11px] text-red-500">{err.alamatLengkap}</p>}
          </div>
          <div className="sm:col-span-2">
            <RegionFields target="identitas" values={f} errors={err} onChange={(field, value) => dispatch(setIdentitasField({ field, value }))} />
          </div>
          <FormInput label="Kode Pos" placeholder="Contoh: 40123" maxLength={5} inputMode="numeric" value={f.kodePos} error={err.kodePos} onChange={(v) => set('kodePos')(v.replace(/\D/g, ''))} />
          <div className="hidden sm:block" />
          <FormInput label="RT" placeholder="Masukkan nomor RT" maxLength={3} inputMode="numeric" value={f.rt} error={err.rt} onChange={(v) => set('rt')(v.replace(/\D/g, ''))} />
          <FormInput label="RW" placeholder="Masukkan nomor RW" maxLength={3} inputMode="numeric" value={f.rw} error={err.rw} onChange={(v) => set('rw')(v.replace(/\D/g, ''))} />
        </div>
      </Section>

      <Section title="Identitas Sistem" icon={<UserRound size={20} />}>
        <div className="flex flex-col gap-1.5">
          <Label text="SDMK ID" htmlFor="sdmk-id" />
          <input id="sdmk-id" type="text" readOnly value={detail?.sdmkId ?? 'Akan dibuat otomatis setelah disimpan'}
            className="w-full border border-slate-200 bg-slate-50 rounded-lg px-3.5 py-2.5 text-sm text-slate-600 outline-none" />
          <p className="text-[11px] text-slate-400">Dibuat otomatis oleh sistem</p>
        </div>
      </Section>

      <Section title="Foto Profil" description="JPEG/PNG, maksimum 2 MiB" icon={<ScanFace size={20} />}>
        <button
          type="button" disabled={!bisaUnggah} onClick={() => fotoRef.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); const file = e.dataTransfer.files?.[0]; if (file && bisaUnggah) onFoto(file); }}
          className="w-full flex items-center gap-5 rounded-xl border border-dashed border-slate-300 p-4 sm:p-5 text-left hover:bg-slate-50 disabled:cursor-not-allowed disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6fb8]/40"
        >
          {fotoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={fotoUrl} alt="Foto profil SDMK" className="w-24 h-24 rounded-full object-cover border border-slate-200 shrink-0" />
          ) : (
            <span className="w-24 h-24 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center shrink-0">
              {saving === 'foto' ? <Loader2 size={28} className="animate-spin" /> : <User size={44} strokeWidth={1.5} />}
            </span>
          )}
          <span className="flex-1 min-w-0 space-y-1">
            <span className="block text-sm font-bold text-[#0b6fb8]">{fotoUrl ? 'Ganti foto' : 'Unggah foto'}</span>
            <span className="block text-xs text-slate-500">
              {wizard.sdmkId ? 'Pilih file dari perangkat atau seret file ke sini' : 'Simpan identitas terlebih dahulu untuk mengunggah foto'}
            </span>
            <span className="block text-xs text-slate-500">Format: JPEG, PNG (maks. 2 MiB)</span>
          </span>
          <ChevronRight size={18} className="text-slate-500 shrink-0" />
        </button>
        <input ref={fotoRef} type="file" accept="image/png,image/jpeg" className="hidden"
          onChange={(e) => { const file = e.target.files?.[0]; if (file) onFoto(file); e.target.value = ''; }} />
      </Section>

      <Section title="Kontak Darurat" description="Kontak yang dapat dihubungi dalam kondisi darurat" icon={<Phone size={20} />}>
        <FormInput label="Nama Kontak" required placeholder="Masukkan nama kontak" value={f.namaKontakDarurat} error={err.namaKontakDarurat} onChange={set('namaKontakDarurat')} />
        <FormSelect label="Hubungan" required placeholder="Pilih hubungan (suami, istri, orang tua, anak, dll.)" value={f.hubunganKontakDarurat} options={options?.hubungan ?? []} loading={!options} error={err.hubunganKontakDarurat} onChange={set('hubunganKontakDarurat')} />
        <FormInput label="No. HP Kontak" required placeholder="Masukkan nomor HP" inputMode="tel" maxLength={16} value={f.nomorHPKontakDarurat} error={err.nomorHPKontakDarurat} onChange={(v) => set('nomorHPKontakDarurat')(v.replace(/[^\d+]/g, ''))} />
      </Section>
    </div>
  );
}
