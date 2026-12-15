'use client';
// Tahap 4 wizard SDMK: penempatan di fasyankes/unit/ruangan (disimpan per baris).
import React, { useState } from 'react';
import { Building2, Check, Edit2, Info, Loader2, Plus, Trash2, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import {
  deletePenempatan, editPenempatan, resetPenempatanForm, savePenempatan, setPenempatanField,
} from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import { OPSI_STATUS_AKTIF } from '@/features/data-master/umum/master-sdmk/utils/sdmkHelpers';
import type { PenempatanForm } from '@/types/domain/sdmk';
import { Catatan, DateField, FormSelect, Label, Section, StatusBadge, focusFirstError, inputCls, kelasTombolGaris, kelasTombolKartu } from './fields';

const PER_PAGE = 5;

export default function PenempatanModal() {
  const dispatch = useAppDispatch();
  const { penempatanForm: f, penempatanErrors: err, penempatanEditingId: editingId, options, detail, saving } = useAppSelector((s) => s.sdmk);
  const [page, setPage] = useState(1);
  const set = (field: keyof PenempatanForm) => (value: string) => dispatch(setPenempatanField({ field, value }));

  const poliOpts = (options?.poli ?? []).filter((p) => !f.fasyankes || !p.fasyankes || p.fasyankes === f.fasyankes);
  const ruanganOpts = (options?.ruangan ?? []).filter((r) => !f.poli || !r.poli || r.poli === f.poli);
  const semua = detail?.penempatan ?? [];
  const lastPage = Math.max(1, Math.ceil(semua.length / PER_PAGE));
  const aktifPage = Math.min(page, lastPage);
  const tampil = semua.slice((aktifPage - 1) * PER_PAGE, aktifPage * PER_PAGE);
  const busy = saving === 'penempatan';

  const simpan = async () => {
    try {
      await dispatch(savePenempatan()).unwrap();
      dispatch(showNotification({ title: 'Penempatan Tersimpan', message: 'Data penempatan berhasil disimpan.', type: 'success' }));
    } catch (e) {
      dispatch(showNotification({ title: 'Penempatan Belum Tersimpan', message: (e as { message: string }).message, type: 'error' }));
      focusFirstError();
    }
  };

  const hapus = async (id: number) => {
    if (!window.confirm('Hapus penempatan ini?')) return;
    try { await dispatch(deletePenempatan(id)).unwrap(); }
    catch (e) { dispatch(showNotification({ title: 'Gagal Menghapus', message: (e as { message: string }).message, type: 'error' })); }
  };

  return (
    <div className="space-y-4">
      <Section title={editingId ? 'Ubah Penempatan' : 'Tambah Penempatan'} description="Satu SDMK dapat memiliki lebih dari satu penempatan." icon={<Building2 size={20} />}>
        <Catatan><Info size={15} className="shrink-0 mt-px text-[#0b6fb8]" /> Penempatan menentukan unit/poli tempat SDMK bertugas dan dipakai untuk jadwal praktik serta panggilan pasien.</Catatan>
        <Catatan><Info size={15} className="shrink-0 mt-px text-[#0b6fb8]" /> Setiap penempatan langsung tersimpan saat menekan Tambah; tombol Simpan &amp; lanjut di bawah hanya berpindah tahap.</Catatan>
        {!detail && <Catatan nada="peringatan">Simpan identitas terlebih dahulu untuk menambah penempatan.</Catatan>}

        <fieldset disabled={!detail} className="space-y-4">
          <FormSelect label="Fasyankes" required placeholder="Pilih fasyankes" value={f.fasyankes} options={options?.fasyankes ?? []} loading={!options} error={err.fasyankes} onChange={set('fasyankes')} />
          <FormSelect label="Unit / Poli" required placeholder={f.fasyankes ? 'Pilih unit / poli' : 'Pilih fasyankes dahulu'} value={f.poli} options={poliOpts} disabled={!f.fasyankes} error={err.poli} onChange={set('poli')} />
          <FormSelect label="Jabatan" placeholder="Pilih jabatan (jika ada)" value={f.jabatan} options={(options?.jabatan ?? []).map((o) => ({ value: o.value, label: o.divisi ? `${o.label} (${o.divisi})` : o.label }))} loading={!options} error={err.jabatan} onChange={set('jabatan')} />
          <div className="space-y-1.5">
            <FormSelect label="Lokasi / Ruangan" placeholder="Tidak memilih lokasi (opsional)" value={f.ruangan} options={ruanganOpts} disabled={!f.poli} error={err.ruangan} onChange={set('ruangan')} />
            <p className="text-[11px] text-slate-400">Opsional. Pilih ruangan yang dipakai; bisa ditautkan kemudian.</p>
          </div>
          <div className="space-y-1.5">
            <FormSelect label="Peran di Unit" required placeholder="Pilih peran (mis. DPJP, pelaksana, koordinator)" value={f.peran} options={options?.peranUnit ?? []} loading={!options} error={err.peran} onChange={set('peran')} />
            <p className="text-[11px] text-slate-400">Fungsi atau tanggung jawab di unit, berbeda dari jabatan.</p>
          </div>
          <FormSelect label="Status Penempatan" required value={f.status} options={OPSI_STATUS_AKTIF} error={err.status} onChange={set('status')} />
          <DateField label="Tanggal Mulai" required value={f.tanggalMulai} error={err.tanggalMulai} onChange={set('tanggalMulai')} />
          <DateField label="Tanggal Berakhir" value={f.tanggalBerakhir} error={err.tanggalBerakhir} onChange={set('tanggalBerakhir')} />
          <div className="flex flex-col gap-1.5">
            <Label text="Penanggung Jawab Unit" />
            <label className="inline-flex items-center gap-3 cursor-pointer w-fit">
              <button type="button" role="switch" aria-checked={f.penanggungJawabUnit}
                onClick={() => dispatch(setPenempatanField({ field: 'penanggungJawabUnit', value: !f.penanggungJawabUnit }))}
                className={`relative w-11 h-6 rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6fb8]/40 ${f.penanggungJawabUnit ? 'bg-[#0b6fb8]' : 'bg-slate-300'}`}>
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${f.penanggungJawabUnit ? 'translate-x-5' : ''}`} />
              </button>
              <span className="text-sm text-slate-700">SDMK ini penanggung jawab unit</span>
            </label>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label text="Catatan" htmlFor="sdmk-penempatan-catatan" />
            <textarea id="sdmk-penempatan-catatan" rows={3} maxLength={255} value={f.catatan} onChange={(e) => set('catatan')(e.target.value)}
              data-sdmk-error={err.catatan ? 'true' : undefined} className={`${inputCls(err.catatan)} resize-y`} />
            <div className="flex justify-between text-[11px]"><span className="text-red-500">{err.catatan}</span><span className="text-slate-400">{f.catatan.length}/255</span></div>
          </div>
          <div className="flex justify-end gap-2.5">
            <button type="button" onClick={() => dispatch(resetPenempatanForm())} className={kelasTombolGaris}><X size={14} /> Batal</button>
            <button type="button" onClick={simpan} disabled={busy || !detail} className={kelasTombolKartu}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : editingId ? <Check size={14} /> : <Plus size={14} />} {editingId ? 'Simpan perubahan' : 'Tambah'}
            </button>
          </div>
        </fieldset>
      </Section>

      <Section title="Penempatan Tersimpan" icon={<Building2 size={20} />}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs whitespace-nowrap">
            <thead className="bg-slate-50 text-slate-500 font-semibold">
              <tr>
                <th className="px-3 py-2.5">Fasyankes</th><th className="px-3 py-2.5">Unit / Poli</th><th className="px-3 py-2.5">Jabatan</th>
                <th className="px-3 py-2.5">Lokasi</th><th className="px-3 py-2.5">Peran di Unit</th><th className="px-3 py-2.5">Status / Periode</th>
                <th className="px-3 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tampil.length === 0 && (
                <tr><td colSpan={7} className="px-3 py-8 text-center text-slate-400">Belum ada penempatan tersimpan. Isi formulir di atas untuk menambahkan.</td></tr>
              )}
              {tampil.map((p) => (
                <tr key={p.id} className={p.id === editingId ? 'bg-sky-50/60' : undefined}>
                  <td className="px-3 py-3 font-semibold text-[#0f3d56]">{p.fasyankesNama}</td>
                  <td className="px-3 py-3 text-slate-600">{p.poliNama}{p.penanggungJawabUnit && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-sky-50 text-[10px] font-bold text-[#0b6fb8]">PJ</span>}</td>
                  <td className="px-3 py-3 text-slate-600">{options?.jabatan.find((o) => o.value === p.jabatan)?.label ?? (p.jabatan || '—')}</td>
                  <td className="px-3 py-3 text-slate-600">{p.ruanganNama || '—'}</td>
                  <td className="px-3 py-3 text-slate-600">{p.peran}</td>
                  <td className="px-3 py-3 text-slate-600"><StatusBadge status={p.status} /> <span className="ml-1">{p.tanggalMulai}{p.tanggalBerakhir ? ` – ${p.tanggalBerakhir}` : ''}</span></td>
                  <td className="px-3 py-3 text-right">
                    <button type="button" aria-label="Ubah penempatan" onClick={() => dispatch(editPenempatan(p.id))} className="p-1.5 text-[#0b6fb8] hover:bg-sky-50 rounded-lg"><Edit2 size={16} /></button>
                    <button type="button" aria-label="Hapus penempatan" onClick={() => hapus(p.id)} disabled={busy} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg disabled:opacity-40"><Trash2 size={16} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {semua.length > PER_PAGE && (
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{(aktifPage - 1) * PER_PAGE + 1}–{(aktifPage - 1) * PER_PAGE + tampil.length} dari {semua.length} penempatan</span>
            <div className="flex gap-2">
              <button type="button" disabled={aktifPage <= 1} onClick={() => setPage(aktifPage - 1)} className={kelasTombolGaris}>Sebelumnya</button>
              <button type="button" disabled={aktifPage >= lastPage} onClick={() => setPage(aktifPage + 1)} className={kelasTombolGaris}>Berikutnya</button>
            </div>
          </div>
        )}
      </Section>
    </div>
  );
}
