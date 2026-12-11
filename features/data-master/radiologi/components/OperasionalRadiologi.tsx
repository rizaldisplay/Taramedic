'use client';

import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Pencil, Plus, Wrench } from 'lucide-react';
import type { OpsiRadiologi, ReferensiRadiologi, RingkasanRadiologi } from '@/types/domain/radiologi';
import { fetchReferensi, pesanError, ubahStatusReferensi } from '../services/radiologiApi';
import { KARTU } from './tampilan';
import FormReferensi from './FormReferensi';
import type { Notice } from './KatalogRadiologi';

type Props = {
  opsi: OpsiRadiologi;
  ringkasan: RingkasanRadiologi | null;
  bisaKelola: boolean;
  onNotice: (n: Notice) => void;
  onChanged: () => void;
};

type SubTab = 'perangkat' | 'parameter';

const ICON_BTN = 'p-1.5 rounded-lg text-slate-400 transition-colors cursor-pointer disabled:opacity-50';

/** Kartu Konfigurasi Operasional: perangkat (alat + AE Title) & definisi parameter teknis akuisisi. */
export default function OperasionalRadiologi({ opsi, ringkasan, bisaKelola, onNotice, onChanged }: Props) {
  const [operationalTab, setOperationalTab] = useState<SubTab>('perangkat');
  const [items, setItems] = useState<ReferensiRadiologi[]>([]);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const [form, setForm] = useState<{ item: ReferensiRadiologi | null } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const jenis = operationalTab === 'perangkat' ? 'alat' : 'parameter';

  useEffect(() => {
    let batal = false;
    const t = setTimeout(() => {
      setLoading(true);
      fetchReferensi(jenis, { q: '', status: '', page: 1, limit: 100 })
        .then((r) => !batal && setItems(r.data))
        .catch((e) => !batal && onNotice({ type: 'error', text: pesanError(e, 'Gagal memuat konfigurasi operasional.') }))
        .finally(() => !batal && setLoading(false));
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [jenis, reload, onNotice]);

  const toggle = async (r: ReferensiRadiologi) => {
    setBusyId(r.id);
    try {
      const res = await ubahStatusReferensi(r.id, !r.aktif);
      setItems((prev) => prev.map((x) => (x.id === r.id ? res.data : x)));
      onNotice({ type: 'success', text: res.message });
      onChanged();
    } catch (e) {
      onNotice({ type: 'error', text: pesanError(e, 'Gagal mengubah status.') });
    } finally {
      setBusyId(null);
    }
  };

  const subTab = (key: SubTab, label: string, count: number | undefined) => {
    const aktif = operationalTab === key;
    return (
      <button
        type="button"
        onClick={() => setOperationalTab(key)}
        className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${aktif ? 'bg-[#e6f6f9] text-[#008ba6] font-bold' : 'text-slate-600 font-semibold hover:bg-slate-50'}`}
      >
        <span>{label}</span>
        <span className={`px-1.5 py-0.2 rounded-full text-[11px] tabular-nums ${aktif ? 'bg-white/90 text-[#008ba6]' : 'bg-slate-100 text-slate-500'}`}>{count ?? 0}</span>
      </button>
    );
  };

  const perangkat = operationalTab === 'perangkat';

  return (
    <section className={`${KARTU} overflow-hidden`}>
      {/* Header Kartu */}
      <div className="px-5 py-4 flex items-center gap-3.5">
        <div className="w-10 h-10 rounded-xl bg-[#e6f6f9] border border-cyan-100 text-[#008ba6] flex items-center justify-center shrink-0">
          <Wrench className="w-4 h-4" />
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">KONFIGURASI OPERASIONAL</p>
          <h2 className="text-base font-extrabold text-[#0f3d56] leading-snug">Perangkat &amp; Parameter Teknis</h2>
          <p className="text-xs text-slate-400">Referensi perangkat dan formulir pengukuran yang digunakan saat akuisisi.</p>
        </div>
      </div>

      {/* Bar Sub-Tab Perangkat & Definisi Parameter */}
      <div className="px-5 py-3 border-t border-slate-100 flex flex-wrap items-center gap-2">
        {subTab('perangkat', 'Perangkat', ringkasan?.referensi.alat.total)}
        {subTab('parameter', 'Definisi parameter', ringkasan?.referensi.parameter.total)}
      </div>

      {/* Konten Sub-Tab */}
      <div className="px-5 py-4 border-t border-slate-100">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {perangkat ? 'Daftar alat terdaftar beserta AE Title DICOM untuk pengiriman citra ke SATUSEHAT' : 'Formulir parameter eksposi & teknis akuisisi citra'}
          </p>
          {bisaKelola && (
            <button type="button" onClick={() => setForm({ item: null })} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer">
              <Plus className="w-3.5 h-3.5" />
              <span>{perangkat ? 'Tambah Perangkat' : 'Tambah Parameter'}</span>
            </button>
          )}
        </div>

        {loading && items.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400">Memuat data...</p>
        ) : items.length === 0 ? (
          <div className="py-12 text-center">
            <p className="text-xs sm:text-sm font-bold text-[#0f3d56]">{perangkat ? 'Belum ada perangkat radiologi' : 'Belum ada definisi parameter teknis'}</p>
            <p className="text-xs text-slate-400 mt-1">
              {perangkat
                ? 'Tambahkan data master agar penjadwalan dan pencatatan teknis konsisten.'
                : 'Tambahkan parameter seperti kVp, mAs, DLP, atau dosis kontras untuk pencatatan akuisisi.'}
            </p>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-slate-200/70 border border-slate-200/80 rounded-xl overflow-hidden text-xs">
            {items.map((r) => (
              <div key={r.id} className={`px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-white hover:bg-slate-50/70 ${r.aktif ? '' : 'opacity-60'}`}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#008ba6]">{r.kode}</span>
                    <span className="font-bold text-[#0f3d56]">{r.nama}</span>
                    {!r.aktif && <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200/80 text-[10px] font-semibold text-amber-700">Nonaktif</span>}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {perangkat ? (
                      <>
                        {r.modalitas ? `${r.modalitas.nama} (${r.modalitas.kode})` : '—'} · {r.merkTipe ?? 'Merk belum diisi'}
                        {r.nomorSeri ? ` · SN: ${r.nomorSeri}` : ''}
                        {r.aeTitle ? <span className="text-[#008ba6] font-semibold"> · AE Title: {r.aeTitle}</span> : <span className="text-amber-700"> · AE Title belum diisi</span>}
                      </>
                    ) : (
                      <>
                        Tipe: {r.tipeInput} · Satuan: {r.satuan}
                        {r.keterangan ? ` · ${r.keterangan}` : ''}
                      </>
                    )}
                  </p>
                </div>

                {bisaKelola && (
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => setForm({ item: r })} aria-label={`Ubah ${r.nama}`} title="Ubah" className={`${ICON_BTN} hover:text-[#008ba6] hover:bg-[#e6f6f9]`}>
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void toggle(r)}
                      disabled={busyId === r.id}
                      aria-label={`${r.aktif ? 'Nonaktifkan' : 'Aktifkan'} ${r.nama}`}
                      title={r.aktif ? 'Nonaktifkan' : 'Aktifkan'}
                      className={`${ICON_BTN} ${r.aktif ? 'hover:text-rose-600 hover:bg-rose-50' : 'hover:text-[#008ba6] hover:bg-[#e6f6f9]'}`}
                    >
                      {r.aktif ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {form && (
        <FormReferensi
          jenis={jenis}
          initial={form.item}
          opsi={opsi}
          urutanAwal={items.length + 1}
          onClose={() => setForm(null)}
          onSaved={(_, message) => {
            setForm(null);
            onNotice({ type: 'success', text: message });
            setReload((k) => k + 1);
            onChanged();
          }}
        />
      )}
    </section>
  );
}
