'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Loader2, Pencil, Plus, RotateCcw, Search } from 'lucide-react';
import type {
  KategoriLab,
  OpsiLab,
  PaketLab,
  SpesimenLab,
} from '@/types/domain/laboratorium';
import {
  errorField,
  fetchReferensiLab,
  pesanError,
  simpanReferensiLab,
  ubahStatusReferensiLab,
} from '../services/laboratoriumApi';
import {
  ErrorField,
  ModalLab,
  StatusBadge,
  TombolSimpan,
  inputClass,
  theadClass,
  tombolKecilClass,
  tombolUtamaClass,
  type Notice,
} from './tampilanLab';

export type JenisReferensiLab = 'paket' | 'kategori' | 'spesimen';

type Baris = PaketLab | KategoriLab | SpesimenLab;

/** Form gabungan (field yang tidak dipakai jenis tertentu diabaikan). */
interface FormRef {
  kode: string;
  nama: string;
  deskripsi: string;
  tabungWadah: string;
  volumeMinimal: string;
  snomedCode: string;
  snomedDisplay: string;
  estimasiMenit: string;
  pemeriksaan: number[];
}

const FORM_KOSONG: FormRef = {
  kode: '',
  nama: '',
  deskripsi: '',
  tabungWadah: '',
  volumeMinimal: '',
  snomedCode: '',
  snomedDisplay: '',
  estimasiMenit: '',
  pemeriksaan: [],
};

const JUDUL: Record<JenisReferensiLab, string> = {
  paket: 'Paket Pemeriksaan',
  kategori: 'Kategori',
  spesimen: 'Spesimen',
};

const kosong = (s: string) => s.trim() || null;

function formDari(jenis: JenisReferensiLab, b: Baris): FormRef {
  const f: FormRef = { ...FORM_KOSONG, kode: b.kode, nama: b.nama };
  if (jenis === 'kategori') {
    f.deskripsi = (b as KategoriLab).deskripsi ?? '';
  } else if (jenis === 'spesimen') {
    const s = b as SpesimenLab;
    f.tabungWadah = s.tabungWadah ?? '';
    f.volumeMinimal = s.volumeMinimal ?? '';
    f.snomedCode = s.snomedCode ?? '';
    f.snomedDisplay = s.snomedDisplay ?? '';
  } else {
    const p = b as PaketLab;
    f.deskripsi = p.deskripsi ?? '';
    f.estimasiMenit = p.estimasiMenit === null ? '' : String(p.estimasiMenit);
    f.pemeriksaan = p.pemeriksaan.map((t) => t.id);
  }
  return f;
}

export default function TabReferensiLab({
  jenis,
  bisaKelola,
  opsi,
  onNotice,
  onBerubah,
}: {
  jenis: JenisReferensiLab;
  bisaKelola: boolean;
  opsi: OpsiLab | null;
  onNotice: (n: Notice) => void;
  /** Dipanggil setelah simpan/ubah status (muat ulang ringkasan & opsi). */
  onBerubah: () => void;
}) {
  const [rows, setRows] = useState<Baris[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [modal, setModal] = useState<{ item: Baris | null } | null>(null);
  const [form, setForm] = useState<FormRef>(FORM_KOSONG);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [cariItem, setCariItem] = useState('');

  useEffect(() => {
    let batal = false;
    const t = setTimeout(() => {
      setLoading(true);
      fetchReferensiLab(jenis)
        .then((d) => {
          if (batal) return;
          setRows(d);
          setLoadError(null);
        })
        .catch((e) => !batal && setLoadError(pesanError(e, `Gagal memuat ${JUDUL[jenis].toLowerCase()}.`)))
        .finally(() => !batal && setLoading(false));
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [jenis, reloadKey]);

  const buka = (item: Baris | null) => {
    setForm(item ? formDari(jenis, item) : FORM_KOSONG);
    setErrors({});
    setFormMessage(null);
    setCariItem('');
    setModal({ item });
  };

  const tutup = () => {
    if (!saving) setModal(null);
  };

  const set = <K extends keyof FormRef>(k: K, v: FormRef[K]) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modal || saving) return;
    setSaving(true);
    setErrors({});
    setFormMessage(null);
    const baru = !modal.item;
    const kode = baru ? { kode: form.kode } : {};
    try {
      const res =
        jenis === 'kategori'
          ? await simpanReferensiLab('kategori', modal.item?.id ?? null, {
              ...kode,
              nama: form.nama,
              deskripsi: kosong(form.deskripsi),
            })
          : jenis === 'spesimen'
            ? await simpanReferensiLab('spesimen', modal.item?.id ?? null, {
                ...kode,
                nama: form.nama,
                tabungWadah: kosong(form.tabungWadah),
                volumeMinimal: kosong(form.volumeMinimal),
                snomedCode: kosong(form.snomedCode),
                snomedDisplay: kosong(form.snomedDisplay),
              })
            : await simpanReferensiLab('paket', modal.item?.id ?? null, {
                ...kode,
                nama: form.nama,
                deskripsi: kosong(form.deskripsi),
                estimasiMenit: form.estimasiMenit.trim() === '' ? null : Number(form.estimasiMenit),
                pemeriksaan: form.pemeriksaan,
              });
      setModal(null);
      onNotice({ type: 'success', text: res.message });
      setReloadKey((k) => k + 1);
      onBerubah();
    } catch (err) {
      setErrors(errorField(err));
      setFormMessage(pesanError(err, 'Gagal menyimpan.'));
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (b: Baris) => {
    if (busyId) return;
    setBusyId(b.id);
    try {
      const res = await ubahStatusReferensiLab(jenis, b.id, b.status !== 'aktif');
      setRows((prev) => prev.map((r) => (r.id === b.id ? (res.data as Baris) : r)));
      onNotice({ type: 'success', text: res.message });
      onBerubah();
    } catch (e) {
      onNotice({ type: 'error', text: pesanError(e) });
    } finally {
      setBusyId(null);
    }
  };

  // Pilihan item paket: item aktif dari opsi + item yang sudah ada di paket (mungkin nonaktif).
  const pilihanItem = useMemo(() => {
    const peta = new Map<number, { id: number; kode: string; nama: string; aktif: boolean }>();
    (opsi?.pemeriksaan ?? []).forEach((t) => peta.set(t.id, { ...t, aktif: true }));
    if (jenis === 'paket' && modal?.item) {
      (modal.item as PaketLab).pemeriksaan.forEach((t) => {
        if (!peta.has(t.id)) peta.set(t.id, t);
      });
    }
    const q = cariItem.trim().toLowerCase();
    return [...peta.values()].filter(
      (t) => !q || t.kode.toLowerCase().includes(q) || t.nama.toLowerCase().includes(q),
    );
  }, [opsi, jenis, modal, cariItem]);

  const kolomAksi = bisaKelola ? 1 : 0;
  const colSpan = 5 + kolomAksi;

  const aksi = (b: Baris) =>
    bisaKelola ? (
      <td className="pl-3 pr-6 py-4 text-right whitespace-nowrap">
        <div className="inline-flex items-center gap-1.5">
          <button type="button" onClick={() => buka(b)} className={`${tombolKecilClass} inline-flex items-center gap-1`}>
            <Pencil className="w-3.5 h-3.5 text-slate-500" />
            <span>Ubah</span>
          </button>
          <button
            type="button"
            onClick={() => toggleStatus(b)}
            disabled={busyId === b.id}
            className={`${tombolKecilClass} inline-flex items-center gap-1`}
          >
            {busyId === b.id ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
            ) : b.status === 'aktif' ? (
              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <Eye className="w-3.5 h-3.5 text-[#008ba6]" />
            )}
            <span>{b.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}</span>
          </button>
        </div>
      </td>
    ) : null;

  const barisKosong = (teks: string) => (
    <tr>
      <td colSpan={colSpan} className="py-12 px-6 text-center text-slate-400">
        {loadError ? (
          <>
            <p className="text-rose-600 font-semibold">{loadError}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className={`${tombolKecilClass} mt-2 inline-flex items-center gap-1`}
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
              <span>Coba lagi</span>
            </button>
          </>
        ) : loading ? (
          'Memuat…'
        ) : (
          teks
        )}
      </td>
    </tr>
  );

  const thAksi = bisaKelola ? <th className="pl-3 pr-6 py-3.5 text-right">Aksi</th> : null;

  return (
    <>
      {bisaKelola && (
        <div className="px-6 py-4 flex justify-end">
          <button type="button" onClick={() => buka(null)} className={tombolUtamaClass}>
            <Plus className="w-3.5 h-3.5" />
            <span>
              Tambah {jenis === 'paket' ? 'paket' : jenis === 'kategori' ? 'kategori' : 'spesimen'}
            </span>
          </button>
        </div>
      )}

      {/* TAB PAKET PEMERIKSAAN */}
      {jenis === 'paket' && (
        <div className="overflow-x-auto border-t border-slate-200/80">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead className={theadClass}>
              <tr>
                <th className="pl-6 pr-3 py-3.5">Kode paket</th>
                <th className="px-3 py-3.5">Nama paket pemeriksaan</th>
                <th className="px-3 py-3.5">Komponen parameter</th>
                <th className="px-3 py-3.5">Estimasi waktu</th>
                <th className={`pl-3 ${bisaKelola ? 'pr-3' : 'pr-6'} py-3.5`}>Status</th>
                {thAksi}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 text-xs">
              {rows.length === 0 || loadError
                ? barisKosong('Belum ada paket pemeriksaan.')
                : (rows as PaketLab[]).map((pkg) => (
                    <tr key={pkg.id} className="hover:bg-slate-50/70">
                      <td className="pl-6 pr-3 py-4 font-mono font-extrabold text-[#008ba6] whitespace-nowrap">
                        {pkg.kode}
                      </td>
                      <td className="px-3 py-4">
                        <p className="font-bold text-[#0f3d56]">{pkg.nama}</p>
                        <p className="text-[11px] text-slate-400 mt-0.5">{pkg.deskripsi}</p>
                      </td>
                      <td className="px-3 py-4 text-slate-600">
                        <span className="font-bold text-[#0f3d56]">{pkg.pemeriksaan.length} item:</span>{' '}
                        <span className="font-mono text-[11px]">
                          {pkg.pemeriksaan.map((t) => t.kode).join(', ')}
                        </span>
                      </td>
                      <td className="px-3 py-4 text-slate-600 tabular-nums whitespace-nowrap">
                        {pkg.estimasiMenit === null ? '-' : `${pkg.estimasiMenit} menit`}
                      </td>
                      <td className={`pl-3 ${bisaKelola ? 'pr-3' : 'pr-6'} py-4 whitespace-nowrap`}>
                        <StatusBadge status={pkg.status} />
                      </td>
                      {aksi(pkg)}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB KATEGORI */}
      {jenis === 'kategori' && (
        <div className="overflow-x-auto border-t border-slate-200/80">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead className={theadClass}>
              <tr>
                <th className="pl-6 pr-3 py-3.5">Kode kategori</th>
                <th className="px-3 py-3.5">Nama kategori</th>
                <th className="px-3 py-3.5">Deskripsi</th>
                <th className="px-3 py-3.5">Jumlah item</th>
                <th className={`pl-3 ${bisaKelola ? 'pr-3' : 'pr-6'} py-3.5`}>Status</th>
                {thAksi}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 text-xs">
              {rows.length === 0 || loadError
                ? barisKosong('Belum ada kategori.')
                : (rows as KategoriLab[]).map((cat) => (
                    <tr key={cat.id} className="hover:bg-slate-50/70">
                      <td className="pl-6 pr-3 py-4 font-mono font-extrabold text-[#008ba6] whitespace-nowrap">
                        {cat.kode}
                      </td>
                      <td className="px-3 py-4 font-bold text-[#0f3d56] whitespace-nowrap">{cat.nama}</td>
                      <td className="px-3 py-4 text-slate-500">{cat.deskripsi}</td>
                      <td className="px-3 py-4 font-bold text-[#0f3d56] tabular-nums whitespace-nowrap">
                        {cat.jumlahItem} pemeriksaan
                      </td>
                      <td className={`pl-3 ${bisaKelola ? 'pr-3' : 'pr-6'} py-4 whitespace-nowrap`}>
                        <StatusBadge status={cat.status} />
                      </td>
                      {aksi(cat)}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB SPESIMEN */}
      {jenis === 'spesimen' && (
        <div className="overflow-x-auto border-t border-slate-200/80">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead className={theadClass}>
              <tr>
                <th className="pl-6 pr-3 py-3.5">Kode spesimen</th>
                <th className="px-3 py-3.5">Jenis spesimen</th>
                <th className="px-3 py-3.5">Tabung / wadah koleksi</th>
                <th className="px-3 py-3.5">Volume minimal</th>
                <th className={`pl-3 ${bisaKelola ? 'pr-3' : 'pr-6'} py-3.5`}>Status</th>
                {thAksi}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 text-xs">
              {rows.length === 0 || loadError
                ? barisKosong('Belum ada spesimen.')
                : (rows as SpesimenLab[]).map((spc) => (
                    <tr key={spc.id} className="hover:bg-slate-50/70">
                      <td className="pl-6 pr-3 py-4 font-mono font-extrabold text-[#008ba6] whitespace-nowrap">
                        {spc.kode}
                      </td>
                      <td className="px-3 py-4 whitespace-nowrap">
                        <p className="font-bold text-[#0f3d56]">{spc.nama}</p>
                        <p className="text-[11px] mt-0.5">
                          {spc.snomedCode ? (
                            <span className="font-mono text-slate-400">
                              SNOMED {spc.snomedCode}
                            </span>
                          ) : (
                            <span className="text-amber-600 font-medium">SNOMED CT belum diisi</span>
                          )}
                        </p>
                      </td>
                      <td className="px-3 py-4 text-slate-600">{spc.tabungWadah}</td>
                      <td className="px-3 py-4 font-semibold text-slate-600 whitespace-nowrap">
                        {spc.volumeMinimal}
                      </td>
                      <td className={`pl-3 ${bisaKelola ? 'pr-3' : 'pr-6'} py-4 whitespace-nowrap`}>
                        <StatusBadge status={spc.status} />
                      </td>
                      {aksi(spc)}
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}

      {/* MODAL TAMBAH / UBAH */}
      {modal && (
        <ModalLab
          label={modal.item ? modal.item.kode : 'MASTER DATA LABORATORIUM'}
          judul={`${modal.item ? 'Ubah' : 'Tambah'} ${JUDUL[jenis]}`}
          lebar={jenis === 'paket' ? 'max-w-xl' : 'max-w-lg'}
          onClose={tutup}
        >
          <form onSubmit={submit} className="p-5 space-y-3.5 text-xs">
            {formMessage && Object.keys(errors).length === 0 && (
              <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700">
                {formMessage}
              </div>
            )}

            <div className="grid grid-cols-3 gap-3">
              {!modal.item && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Kode <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={40}
                    value={form.kode}
                    onChange={(e) => set('kode', e.target.value)}
                    placeholder={jenis === 'paket' ? 'PKT-MCU' : jenis === 'kategori' ? 'CAT-HEM' : 'SPC-EDTA'}
                    className={`${inputClass} font-mono uppercase`}
                  />
                  <ErrorField pesan={errors.kode} />
                </div>
              )}
              <div className={modal.item ? 'col-span-3' : 'col-span-2'}>
                <label className="block font-bold text-slate-700 mb-1">
                  Nama <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  maxLength={jenis === 'paket' ? 200 : 100}
                  value={form.nama}
                  onChange={(e) => set('nama', e.target.value)}
                  className={inputClass}
                />
                <ErrorField pesan={errors.nama} />
              </div>
            </div>

            {jenis === 'spesimen' && (
              <>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Tabung / wadah koleksi</label>
                    <input
                      type="text"
                      maxLength={150}
                      value={form.tabungWadah}
                      onChange={(e) => set('tabungWadah', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Volume minimal</label>
                    <input
                      type="text"
                      maxLength={50}
                      value={form.volumeMinimal}
                      onChange={(e) => set('volumeMinimal', e.target.value)}
                      placeholder="3 mL"
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">SNOMED CT</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={18}
                      value={form.snomedCode}
                      onChange={(e) => set('snomedCode', e.target.value)}
                      placeholder="119297000"
                      className={`${inputClass} font-mono`}
                    />
                    <ErrorField pesan={errors.snomedCode} />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-bold text-slate-700 mb-1">Display SNOMED CT</label>
                    <input
                      type="text"
                      maxLength={150}
                      value={form.snomedDisplay}
                      onChange={(e) => set('snomedDisplay', e.target.value)}
                      placeholder="Blood specimen"
                      className={inputClass}
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  Kode SNOMED CT dikirim sebagai Specimen.type ke SATUSEHAT.
                </p>
              </>
            )}

            {jenis === 'paket' && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Estimasi waktu (menit)</label>
                <input
                  type="number"
                  min={0}
                  max={10080}
                  value={form.estimasiMenit}
                  onChange={(e) => set('estimasiMenit', e.target.value)}
                  className={`${inputClass} w-40 tabular-nums`}
                />
              </div>
            )}

            {jenis !== 'spesimen' && (
              <div>
                <label className="block font-bold text-slate-700 mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  maxLength={2000}
                  value={form.deskripsi}
                  onChange={(e) => set('deskripsi', e.target.value)}
                  className={inputClass}
                />
              </div>
            )}

            {jenis === 'paket' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">
                    Komponen pemeriksaan <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-slate-400">{form.pemeriksaan.length} dipilih</span>
                </div>
                <div className="relative mb-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={cariItem}
                    onChange={(e) => setCariItem(e.target.value)}
                    placeholder="Cari kode atau nama item"
                    className={`${inputClass} pl-8`}
                  />
                </div>
                <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
                  {pilihanItem.length === 0 ? (
                    <p className="px-3 py-4 text-center text-slate-400">Tidak ada item.</p>
                  ) : (
                    pilihanItem.map((t) => (
                      <label key={t.id} className="flex items-center gap-2 px-3 py-2 hover:bg-slate-50 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.pemeriksaan.includes(t.id)}
                          onChange={(e) =>
                            set(
                              'pemeriksaan',
                              e.target.checked
                                ? [...form.pemeriksaan, t.id]
                                : form.pemeriksaan.filter((id) => id !== t.id),
                            )
                          }
                          className="rounded border-slate-300 text-[#009bb8] focus:ring-[#009bb8]"
                        />
                        <span className="font-mono font-bold text-[#008ba6]">{t.kode}</span>
                        <span className="text-slate-600 truncate">{t.nama}</span>
                        {!t.aktif && <span className="ml-auto text-[11px] text-slate-400">nonaktif</span>}
                      </label>
                    ))
                  )}
                </div>
                <ErrorField pesan={errors.pemeriksaan} />
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
              <button
                type="button"
                onClick={tutup}
                disabled={saving}
                className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-60 font-semibold text-slate-600 cursor-pointer"
              >
                Batal
              </button>
              <TombolSimpan saving={saving}>{modal.item ? 'Simpan Perubahan' : 'Simpan'}</TombolSimpan>
            </div>
          </form>
        </ModalLab>
      )}
    </>
  );
}
