'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Loader2, Lock, Plus, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import type { AlurPersetujuan as Alur, OpsiAlur, SimpanAlurPayload } from '@/types/domain/persetujuan';
import { fetchDaftarAlur, fetchOpsiAlur, isForbidden, pesanError, simpanAlur, ubahAktifAlur } from '../../services/persetujuanApi';
import KartuAlur from './KartuAlur';
import RancangAlur from './RancangAlur';

const CARD = 'bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)]';

/** Pengelolaan alur persetujuan (khusus admin; backend menolak peran lain). */
export default function AlurPersetujuan() {
  const [opsi, setOpsi] = useState<OpsiAlur | null>(null);
  const [daftar, setDaftar] = useState<Alur[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [editing, setEditing] = useState<Alur | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toggling, setToggling] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const designerRef = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [o, d] = await Promise.all([fetchOpsiAlur(), fetchDaftarAlur()]);
      setOpsi(o);
      setDaftar(d);
      setLoadError(null);
    } catch (e) {
      if (isForbidden(e)) setForbidden(true);
      else setLoadError(pesanError(e, 'Gagal memuat alur persetujuan.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  const mulaiForm = (alur: Alur | null) => {
    setEditing(alur);
    setFormKey((k) => k + 1);
    setNotice(null);
    designerRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const onSubmit = async (payload: SimpanAlurPayload): Promise<string | null> => {
    setBusy(true);
    try {
      const res = await simpanAlur(editing?.id ?? null, payload);
      setDaftar((prev) => (prev.some((a) => a.id === res.data.id) ? prev.map((a) => (a.id === res.data.id ? res.data : a)) : [res.data, ...prev]));
      setEditing(res.data);
      setFormKey((k) => k + 1);
      setNotice({ type: 'success', text: res.message });
      return null;
    } catch (e) {
      return pesanError(e, 'Gagal menyimpan alur.');
    } finally {
      setBusy(false);
    }
  };

  const onToggle = async (alur: Alur, aktif: boolean) => {
    setToggling(alur.id);
    setNotice(null);
    try {
      const res = await ubahAktifAlur(alur.id, aktif);
      setDaftar((prev) => prev.map((a) => (a.id === res.data.id ? res.data : a)));
      setNotice({ type: 'success', text: res.message });
    } catch (e) {
      setNotice({ type: 'error', text: pesanError(e, 'Gagal mengubah status alur.') });
    } finally {
      setToggling(null);
    }
  };

  if (forbidden) {
    return (
      <div className={`${CARD} p-10 flex flex-col items-center text-center`}>
        <Lock className="w-8 h-8 text-slate-400 mb-3" />
        <p className="text-sm font-bold text-[#0f3d56] dark:text-slate-100">Hanya admin yang dapat mengatur alur persetujuan</p>
        <p className="text-xs text-slate-400 mt-1">Anda tetap dapat meninjau pengajuan di Kotak Persetujuan.</p>
      </div>
    );
  }

  if (loading && !opsi) {
    return (
      <div className={`${CARD} p-10 flex items-center justify-center gap-2 text-xs text-slate-400`}>
        <Loader2 className="w-4 h-4 animate-spin" /> Memuat alur persetujuan...
      </div>
    );
  }

  if (!opsi) {
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 flex items-center justify-between gap-3 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
        <span>{loadError}</span>
        <button type="button" onClick={() => void load()} className="font-bold underline cursor-pointer">
          Coba lagi
        </button>
      </div>
    );
  }

  return (
    <div className="w-full h-full font-sans text-slate-700 dark:text-slate-200 space-y-4">
      <section className={`${CARD} px-5 py-4 sm:px-6 sm:py-5 flex flex-wrap items-center justify-between gap-4`}>
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#f0f9fb] border border-cyan-200/80 text-[#008ba6] flex items-center justify-center shrink-0 dark:bg-cyan-950/40 dark:border-cyan-800">
            <SlidersHorizontal className="w-5 h-5 stroke-[1.8]" />
          </div>
          <div>
            <p className="text-[11px] font-bold tracking-wider uppercase text-slate-400">PENGELOLAAN ALUR</p>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0f3d56] dark:text-slate-100 mt-0.5 leading-snug">Satu Aturan, Satu Rantai yang Jelas.</h1>
            <p className="text-xs text-slate-500 mt-0.5">Atur satu atau beberapa jenis dokumen pada rangkaian tahap bersama. Perubahan tersimpan sebagai draf sampai diterbitkan.</p>
          </div>
        </div>
        <span className="inline-flex items-center px-3.5 py-1.5 rounded-full bg-[#f0f9fb] border border-cyan-200/80 text-xs font-bold text-[#008ba6] shrink-0 dark:bg-cyan-950/40 dark:border-cyan-800">
          {daftar.filter((a) => a.aktif).length} aktif · {daftar.length} alur
        </span>
      </section>

      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
            notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
              : 'bg-[#f0f9fb] border-cyan-200 text-[#007b94] dark:bg-cyan-950/40 dark:border-cyan-800 dark:text-cyan-300'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {notice.type === 'success' && <CheckCircle2 className="w-4 h-4" />}
            {notice.text}
          </span>
          <button type="button" aria-label="Tutup pesan" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-4 items-start">
        <section className={`${CARD} p-5 sm:p-6`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="text-[11px] font-bold tracking-wider uppercase text-slate-400">DAFTAR KONFIGURASI</p>
              <h2 className="text-base sm:text-lg font-extrabold text-[#0f3d56] dark:text-slate-100 mt-0.5">Alur Aktif, Draf &amp; Riwayat</h2>
            </div>
            <button type="button" onClick={() => mulaiForm(null)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white text-xs sm:text-[13px] font-semibold cursor-pointer">
              <Plus className="w-4 h-4 stroke-[2.2]" />
              <span>Alur baru</span>
            </button>
          </div>
          {daftar.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-400">
              Belum ada alur. Selama belum ada alur aktif, modul sumber tidak dapat mengajukan dokumen untuk jenis tersebut.
            </p>
          ) : (
            <div className="space-y-3">
              {daftar.map((a) => (
                <KartuAlur key={a.id} alur={a} busy={toggling === a.id} editing={editing?.id === a.id} onEdit={() => mulaiForm(a)} onToggle={(v) => void onToggle(a, v)} />
              ))}
            </div>
          )}
        </section>

        <aside className={`${CARD} p-5`}>
          <div className="w-9 h-9 rounded-xl bg-[#f0f9fb] border border-cyan-200/80 text-[#008ba6] flex items-center justify-center dark:bg-cyan-950/40 dark:border-cyan-800">
            <ShieldCheck className="w-5 h-5 stroke-[1.8]" />
          </div>
          <h2 className="text-sm sm:text-[15px] font-extrabold text-[#0f3d56] dark:text-slate-100 mt-3">Kontrol yang tidak bisa dilewati</h2>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">Alur hanya menentukan siapa yang memutuskan. Modul pembelian, persediaan, atau rekam medis tetap memvalidasi dan mengeksekusi tindakan akhirnya.</p>
          <ul className="mt-4 space-y-2.5 text-[11px] text-slate-500 leading-relaxed">
            {[
              'Pengaju dikecualikan dari persetujuannya sendiri.',
              'Satu penyetuju yang cocok cukup untuk menyelesaikan tahap.',
              'Satu jenis dokumen hanya dilayani satu alur aktif.',
              'Pengajuan yang berjalan tetap memakai versi alur saat diajukan.',
            ].map((t) => (
              <li key={t} className="rounded-lg bg-[#f8fafc] dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 px-3 py-2.5">
                {t}
              </li>
            ))}
          </ul>
        </aside>
      </div>

      <section ref={designerRef} className={`${CARD} p-5 sm:p-6 scroll-mt-4`}>
        <RancangAlur key={formKey} opsi={opsi} initial={editing} busy={busy} onSubmit={onSubmit} onCancelEdit={() => mulaiForm(null)} />
      </section>
    </div>
  );
}
