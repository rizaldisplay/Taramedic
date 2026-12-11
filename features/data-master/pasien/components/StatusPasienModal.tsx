'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Archive, Loader2, RotateCcw, X } from 'lucide-react';
import type { AlasanNonaktif, PatientListItem } from '@/types/domain/pasien';
import { pesanError, ubahStatusPasien } from '../services/masterPasienApi';
import { ALASAN_NONAKTIF } from './meta';

type Props = {
  pasien: PatientListItem | null;
  onClose: () => void;
  onDone: (updated: PatientListItem, message: string) => void;
};

/**
 * Nonaktifkan / aktifkan kembali pasien. Tidak ada hapus permanen: rekam medis wajib
 * disimpan (Permenkes 24/2022); pasien nonaktif tidak bisa didaftarkan berobat.
 */
export default function StatusPasienModal({ pasien, onClose, onDone }: Props) {
  const [alasan, setAlasan] = useState<AlasanNonaktif>('duplikat');
  const [catatan, setCatatan] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  if (!pasien) return null;
  const menonaktifkan = pasien.isActive;

  const submit = async () => {
    if (menonaktifkan && alasan === 'lainnya' && catatan.trim() === '') {
      setError('Catatan wajib diisi untuk alasan "Lainnya".');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await ubahStatusPasien(
        pasien.id,
        menonaktifkan ? { aktif: false, alasan, catatan: catatan.trim() || undefined } : { aktif: true },
      );
      onDone(res.data, res.message);
    } catch (e) {
      setError(pesanError(e, 'Gagal mengubah status pasien.'));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 font-sans" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="status-pasien-title" className="bg-white dark:bg-slate-900 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
        <header className="px-5 pt-5 pb-3 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${menonaktifkan ? 'bg-rose-50 text-rose-600' : 'bg-emerald-50 text-emerald-600'}`}>
              {menonaktifkan ? <Archive className="w-5 h-5" /> : <RotateCcw className="w-5 h-5" />}
            </div>
            <div>
              <h2 id="status-pasien-title" className="text-base font-bold text-[#0f3d56] dark:text-slate-100">
                {menonaktifkan ? 'Nonaktifkan Pasien' : 'Aktifkan Kembali Pasien'}
              </h2>
              <p className="text-xs text-slate-500">
                {pasien.namaLengkap} · <span className="font-mono">{pasien.nomorRM}</span>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} disabled={busy} aria-label="Tutup" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer disabled:opacity-50">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="px-5 pb-4 space-y-3">
          {menonaktifkan ? (
            <>
              <p className="text-xs text-slate-500 leading-relaxed">
                Data pasien tidak dihapus. Rekam medis tetap tersimpan, tetapi pasien tidak dapat didaftarkan berobat sampai diaktifkan kembali.
              </p>
              <fieldset className="space-y-2">
                <legend className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Alasan</legend>
                {ALASAN_NONAKTIF.map((a) => (
                  <label
                    key={a.value}
                    className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 cursor-pointer ${alasan === a.value ? 'border-[#009bb8] bg-[#f0f9fb] dark:bg-cyan-950/30' : 'border-slate-200 dark:border-slate-700'}`}
                  >
                    <input type="radio" name="alasan" value={a.value} checked={alasan === a.value} onChange={() => setAlasan(a.value)} className="mt-0.5 accent-[#009bb8]" />
                    <span>
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">{a.label}</span>
                      <span className="block text-[11px] text-slate-400">{a.hint}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <label className="block">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Catatan {alasan === 'lainnya' ? '(wajib)' : '(opsional)'}</span>
                <textarea
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  maxLength={255}
                  rows={2}
                  placeholder={alasan === 'duplikat' ? 'mis. No. RM yang dipakai: RM00000123' : ''}
                  className="mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/30"
                />
              </label>
            </>
          ) : (
            <p className="text-xs text-slate-500 leading-relaxed">
              Pasien dinonaktifkan karena <b>{pasien.nonaktif?.alasanLabel ?? 'alasan tidak tercatat'}</b>
              {pasien.nonaktif?.pada ? ` pada ${pasien.nonaktif.pada}` : ''}. Setelah diaktifkan, pasien dapat didaftarkan berobat lagi.
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </p>
          )}
        </div>

        <footer className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50">
            Batal
          </button>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={busy}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-white text-sm font-semibold cursor-pointer disabled:opacity-60 ${menonaktifkan ? 'bg-rose-600 hover:bg-rose-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            {menonaktifkan ? 'Nonaktifkan' : 'Aktifkan kembali'}
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}
