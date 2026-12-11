'use client';

import React, { useState } from 'react';
import { ExternalLink, Save, X } from 'lucide-react';
import type { OpsiRadiologi, PemeriksaanRadiologi, RefRingkas, SimpanPemeriksaanPayload } from '@/types/domain/radiologi';
import { errorField, pesanError, simpanPemeriksaan } from '../services/radiologiApi';
import { loincValid } from '../services/terminologi';
import { ModalRadiologi, PesanField, PesanGagal } from './tampilan';

type Props = {
  initial: PemeriksaanRadiologi | null;
  opsi: OpsiRadiologi;
  urutanAwal: number;
  /** Dibuka dari tab Mapping: tampilkan isian pemetaan SATUSEHAT (LOINC, ICD-9-CM). */
  fokusMapping?: boolean;
  onClose: () => void;
  onSaved: (data: PemeriksaanRadiologi, message: string) => void;
};

const LABEL = 'block text-xs font-semibold text-slate-700 mb-1.5';
const FIELD = 'w-full h-11 border border-slate-300 rounded-lg px-3 text-xs text-slate-700 bg-white focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15 disabled:bg-slate-50 disabled:text-slate-400';
const CEK = 'w-4 h-4 rounded border-slate-300 accent-[#009bb8] cursor-pointer';

// Referensi yang sudah nonaktif tetap ditampilkan agar data lama terbaca.
const denganNilaiLama = (list: RefRingkas[], lama: RefRingkas | null | undefined) =>
  lama && !list.some((x) => x.id === lama.id) ? [...list, { ...lama, nama: `${lama.nama} (nonaktif)` }] : list;

/**
 * Form tambah/ubah pemeriksaan radiologi.
 * Kontras: dicentang = "dengan" (bahan wajib); tidak dicentang + ada bahan = "opsional"; selain itu "tanpa".
 */
export default function FormPemeriksaan({ initial, opsi, urutanAwal, fokusMapping = false, onClose, onSaved }: Props) {
  const [f, setF] = useState({
    kode: initial?.kode ?? '',
    nama: initial?.nama ?? '',
    kategoriId: initial?.kategori?.id ? String(initial.kategori.id) : '',
    modalitasId: initial?.modalitas?.id ? String(initial.modalitas.id) : '',
    lokasiAnatomiId: initial?.lokasiAnatomi?.id ? String(initial.lokasiAnatomi.id) : '',
    proyeksiId: initial?.proyeksiIds?.[0] ? String(initial.proyeksiIds[0]) : '',
    bahanKontrasId: initial?.bahanKontras?.id ? String(initial.bahanKontras.id) : '',
    butuhKontras: initial?.kontras === 'dengan',
    deskripsi: initial?.deskripsi ?? '',
    urutan: String(initial?.urutan ?? urutanAwal),
    aktif: initial?.aktif ?? true,
    loincCode: initial?.loincCode ?? '',
    loincDisplay: initial?.loincDisplay ?? '',
    icd9cmCode: initial?.icd9cmCode ?? '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [gagal, setGagal] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));

  const loinc = f.loincCode.trim();
  const loincSalah = loinc !== '' && !loincValid(loinc);

  const proyeksiAwal = initial?.proyeksiIds ?? [];
  const proyeksiIds = f.proyeksiId
    ? // Pertahankan proyeksi tambahan lama bila pilihan utama tidak diubah.
      String(proyeksiAwal[0] ?? '') === f.proyeksiId
      ? proyeksiAwal
      : [Number(f.proyeksiId)]
    : [];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const bahan = f.bahanKontrasId ? Number(f.bahanKontrasId) : null;
    const payload: SimpanPemeriksaanPayload = {
      kode: f.kode.trim().toUpperCase().replace(/\s+/g, '-'),
      nama: f.nama.trim(),
      deskripsi: f.deskripsi.trim() || null,
      aktif: f.aktif,
      kategoriId: Number(f.kategoriId) || 0,
      modalitasId: Number(f.modalitasId) || 0,
      lokasiAnatomiId: f.lokasiAnatomiId ? Number(f.lokasiAnatomiId) : null,
      proyeksiIds,
      kontras: f.butuhKontras ? 'dengan' : bahan ? 'opsional' : 'tanpa',
      bahanKontrasId: bahan,
      // Data lain dipertahankan dari nilai yang sudah ada.
      butuhLateralitas: initial?.butuhLateralitas ?? false,
      loincCode: loinc || null,
      loincDisplay: loinc ? f.loincDisplay.trim() || null : null,
      icd9cmCode: f.icd9cmCode.trim() || null,
      persiapan: initial?.persiapan ?? null,
      durasiMenit: initial?.durasiMenit ?? null,
      urutan: Math.max(0, Number(f.urutan) || 0),
    };
    setBusy(true);
    setErrors({});
    setGagal(null);
    try {
      const res = await simpanPemeriksaan(initial?.id ?? null, payload);
      onSaved(res.data, res.message);
    } catch (err) {
      const fe = errorField(err);
      setErrors(fe);
      if (Object.keys(fe).length === 0) setGagal(pesanError(err, 'Gagal menyimpan pemeriksaan.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalRadiologi eyebrow="DATA MASTER" title={initial ? 'Ubah Data' : 'Tambah Data'} onClose={onClose} busy={busy} lebar="max-w-2xl">
      <form onSubmit={submit} className="px-5 pb-5 pt-4 space-y-4 overflow-y-auto">
        <p className="text-sm text-slate-700">
          Unit layanan <span className="text-base font-bold text-[#0f3d56]">Radiologi</span>
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4">
          <div>
            <label htmlFor="rad-kode" className={LABEL}>
              Kode
            </label>
            <input id="rad-kode" type="text" required value={f.kode} onChange={set('kode')} maxLength={30} placeholder="Contoh: XR-THORAX-PA" className={`${FIELD} uppercase`} />
            <PesanField pesan={errors.kode} />
          </div>
          <div className="hidden sm:block" />

          <div className="sm:col-span-2">
            <label htmlFor="rad-nama" className={LABEL}>
              Nama
            </label>
            <input id="rad-nama" type="text" required value={f.nama} onChange={set('nama')} maxLength={150} placeholder="Contoh: Thorax PA Erect" className={FIELD} />
            <PesanField pesan={errors.nama} />
          </div>

          <div>
            <label htmlFor="rad-kategori" className={LABEL}>
              Kategori
            </label>
            <select id="rad-kategori" required value={f.kategoriId} onChange={set('kategoriId')} className={FIELD}>
              <option value="">Pilih kategori</option>
              {denganNilaiLama(opsi.kategori, initial?.kategori).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.kode} · {o.nama}
                </option>
              ))}
            </select>
            <PesanField pesan={errors.kategoriId} />
          </div>
          <div>
            <label htmlFor="rad-modalitas" className={LABEL}>
              Modalitas
            </label>
            <select id="rad-modalitas" required value={f.modalitasId} onChange={set('modalitasId')} className={FIELD}>
              <option value="">Pilih modalitas</option>
              {denganNilaiLama(opsi.modalitas, initial?.modalitas).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.kodeStandar ?? o.kode} · {o.nama}
                </option>
              ))}
            </select>
            <PesanField pesan={errors.modalitasId} />
          </div>

          <div>
            <label htmlFor="rad-lokasi" className={LABEL}>
              Lokasi anatomi
            </label>
            <select id="rad-lokasi" value={f.lokasiAnatomiId} onChange={set('lokasiAnatomiId')} className={FIELD}>
              <option value="">Tidak ditentukan</option>
              {denganNilaiLama(opsi.lokasiAnatomi, initial?.lokasiAnatomi).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.kode} · {o.nama}
                </option>
              ))}
            </select>
            <PesanField pesan={errors.lokasiAnatomiId} />
          </div>
          <div>
            <label htmlFor="rad-proyeksi" className={LABEL}>
              Proyeksi / view
            </label>
            <select id="rad-proyeksi" value={f.proyeksiId} onChange={set('proyeksiId')} className={FIELD}>
              <option value="">Tidak ditentukan</option>
              {opsi.proyeksi.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.kode} · {o.nama}
                </option>
              ))}
            </select>
            <PesanField pesan={errors.proyeksiIds} />
          </div>

          <div>
            <label htmlFor="rad-kontras" className={LABEL}>
              Bahan kontras
            </label>
            <select id="rad-kontras" value={f.bahanKontrasId} onChange={set('bahanKontrasId')} required={f.butuhKontras} className={FIELD}>
              <option value="">Tidak ditentukan</option>
              {denganNilaiLama(opsi.bahanKontras, initial?.bahanKontras).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.kode} · {o.nama}
                </option>
              ))}
            </select>
            <PesanField pesan={errors.bahanKontrasId} />
          </div>
          <label className="flex items-center gap-2.5 sm:pt-6 cursor-pointer select-none">
            <input type="checkbox" checked={f.butuhKontras} onChange={(e) => setF((p) => ({ ...p, butuhKontras: e.target.checked }))} className={CEK} />
            <span className="text-xs font-semibold text-slate-700">Membutuhkan kontras</span>
          </label>

          <div className="sm:col-span-2">
            <label htmlFor="rad-deskripsi" className={LABEL}>
              Deskripsi
            </label>
            <textarea
              id="rad-deskripsi"
              rows={3}
              value={f.deskripsi}
              onChange={set('deskripsi')}
              maxLength={2000}
              placeholder="Contoh: Radiografi abdomen sesuai protokol posisi supine, erect dan/atau decubitus sesuai indikasi dan SOP lokal."
              className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-xs text-slate-700 bg-white focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15 resize-y"
            />
            <PesanField pesan={errors.deskripsi} />
          </div>

          {fokusMapping && (
            <>
              <div>
                <label htmlFor="rad-loinc" className={LABEL}>
                  Kode LOINC <span className="font-normal text-slate-400">(SATUSEHAT)</span>
                </label>
                <input id="rad-loinc" type="text" value={f.loincCode} onChange={set('loincCode')} maxLength={10} placeholder="Contoh: 24648-8" className={`${FIELD} font-mono`} />
                <PesanField pesan={errors.loincCode ?? (loincSalah ? 'Check digit LOINC tidak cocok.' : undefined)} />
              </div>
              <div>
                <label htmlFor="rad-icd9" className={LABEL}>
                  Kode ICD-9-CM <span className="font-normal text-slate-400">(opsional)</span>
                </label>
                <input id="rad-icd9" type="text" value={f.icd9cmCode} onChange={set('icd9cmCode')} maxLength={6} placeholder="Contoh: 87.44" className={`${FIELD} font-mono`} />
                <PesanField pesan={errors.icd9cmCode} />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rad-loinc-display" className={LABEL}>
                  Nama LOINC
                </label>
                <input id="rad-loinc-display" type="text" value={f.loincDisplay} onChange={set('loincDisplay')} disabled={loinc === ''} maxLength={255} placeholder="Contoh: XR Chest PA upright" className={FIELD} />
                <PesanField pesan={errors.loincDisplay} />
                <a href="https://loinc.org/search/" target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 mt-1.5 text-[11px] font-semibold text-[#008ba6] hover:underline">
                  Cari kode di loinc.org <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </>
          )}

          <div>
            <label htmlFor="rad-urutan" className={LABEL}>
              Urutan tampil
            </label>
            <input id="rad-urutan" type="number" min={0} max={9999} value={f.urutan} onChange={set('urutan')} className={`${FIELD} tabular-nums`} />
            <PesanField pesan={errors.urutan} />
          </div>
          <label className="flex items-center gap-2.5 sm:pt-6 cursor-pointer select-none">
            <input type="checkbox" checked={f.aktif} onChange={(e) => setF((p) => ({ ...p, aktif: e.target.checked }))} className={CEK} />
            <span className="text-xs font-semibold text-slate-700">Aktif</span>
          </label>
        </div>

        <PesanGagal pesan={gagal ?? errors.aktif ?? null} />

        <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-50">
            <X className="w-4 h-4" /> Batal
          </button>
          <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 px-4 h-10 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white text-xs font-semibold shadow-2xs cursor-pointer disabled:opacity-60">
            <Save className="w-4 h-4" /> {busy ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      </form>
    </ModalRadiologi>
  );
}
