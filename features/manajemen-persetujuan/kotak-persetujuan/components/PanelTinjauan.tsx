'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  CornerUpLeft,
  ExternalLink,
  FileText,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Undo2,
  User,
  XCircle,
} from 'lucide-react';
import type { DetailPengajuan, Keputusan } from '@/types/domain/persetujuan';
import { formatWaktu } from '../../services/persetujuanApi';
import { STATUS_PENGAJUAN_CLASS, STATUS_TAHAP_CLASS } from './statusMeta';

type Aksi = Keputusan | 'tarik' | 'ajukan_ulang';

const TOMBOL: Record<Keputusan, { Icon: React.ElementType; className: string }> = {
  tolak: {
    Icon: XCircle,
    className: 'border border-rose-200 bg-rose-50/60 hover:bg-rose-100/70 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300',
  },
  kembalikan: {
    Icon: CornerUpLeft,
    className: 'border border-cyan-200 bg-white hover:bg-cyan-50 text-[#008ba6] dark:bg-slate-900 dark:border-cyan-800 dark:text-cyan-300',
  },
  setuju: {
    Icon: CheckCircle2,
    className: 'bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] text-white shadow-2xs',
  },
};

/** Panel kanan: detail pengajuan, rantai persetujuan, linimasa, dan aksi. */
export default function PanelTinjauan({
  detail,
  loading,
  busy,
  onAction,
  onOpenSource,
}: {
  detail: DetailPengajuan | null;
  loading: boolean;
  busy: boolean;
  /** Mengembalikan pesan error, atau null bila berhasil. */
  onAction: (aksi: Aksi, catatan: string) => Promise<string | null>;
  onOpenSource: (tautan: string) => void;
}) {
  const [catatan, setCatatan] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [konfirmasiTarik, setKonfirmasiTarik] = useState(false);

  if (loading && !detail) {
    return (
      <div className="flex-1 flex items-center justify-center p-10 text-xs text-slate-400 gap-2">
        <Loader2 className="w-4 h-4 animate-spin" /> Memuat dokumen...
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center text-center p-6 sm:p-10">
        <div className="w-14 h-14 rounded-full bg-[#f0f9fb] border border-cyan-100 text-[#008ba6] flex items-center justify-center mb-4 dark:bg-cyan-950/40 dark:border-cyan-900">
          <FileText className="w-6 h-6 stroke-[1.75]" />
        </div>
        <h3 className="text-base sm:text-[17px] font-bold text-[#0f3d56] dark:text-slate-100">Pilih Dokumen Untuk Ditinjau</h3>
        <p className="text-xs text-slate-400 mt-1.5 max-w-xs leading-relaxed">
          Ringkasan, pengaju, rantai persetujuan, dan catatan keputusan akan tampil di sini.
        </p>
        <div className="mt-5 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200/90 bg-slate-50/60 text-xs font-medium text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400">
          <ShieldCheck className="w-4 h-4 text-[#008ba6] shrink-0" />
          <span>Tindakan akhir tetap melalui modul sumber</span>
        </div>
      </div>
    );
  }

  const { izin } = detail;
  const wajibCatatan = (k: Keputusan) => izin.keputusan.find((x) => x.value === k)?.wajibCatatan ?? false;

  const jalankan = async (aksi: Aksi) => {
    if (aksi !== 'tarik' && aksi !== 'ajukan_ulang' && wajibCatatan(aksi) && catatan.trim().length < 3) {
      setError('Catatan wajib diisi (minimal 3 karakter) untuk menolak atau mengembalikan pengajuan.');
      return;
    }
    setError(null);
    const err = await onAction(aksi, catatan);
    if (err) {
      setError(err);
    } else {
      setCatatan('');
      setKonfirmasiTarik(false);
    }
  };

  const bisaCatat = izin.keputusan.length > 0 || izin.bisaAjukanUlang || izin.bisaTarik;

  return (
    <div className="flex-1 flex flex-col justify-between p-5 sm:p-7 overflow-y-auto">
      <div>
        {/* Header dokumen */}
        <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-[#f0f9fb] border border-cyan-200/70 text-[#008ba6] text-xs font-extrabold dark:bg-cyan-950/40 dark:border-cyan-800">
                {detail.nomorDokumen}
              </span>
              <span className="text-xs font-medium text-slate-400">
                {detail.nomor} · {detail.jenisDokumen.label} · {detail.jenisDokumen.modul}
              </span>
            </div>
            <h3 className="text-lg font-extrabold text-[#0f3d56] dark:text-slate-100 mt-2">{detail.judul}</h3>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-bold ${STATUS_PENGAJUAN_CLASS[detail.status]}`}>{detail.statusLabel}</span>
        </div>

        {/* Pengaju & waktu */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 my-4 p-4 rounded-xl bg-[#f8fafc] border border-slate-200/80 text-xs dark:bg-slate-800/60 dark:border-slate-700">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-[#f0f9fb] border border-cyan-100 text-[#008ba6] flex items-center justify-center shrink-0 dark:bg-cyan-950/40 dark:border-cyan-900">
              <User className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Pengaju</p>
              <p className="font-bold text-[#0f3d56] dark:text-slate-100">{detail.pengaju?.nama ?? '-'}</p>
              {detail.unitPengaju && <p className="text-[11px] text-slate-500">{detail.unitPengaju}</p>}
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-white border border-slate-200/80 text-slate-500 flex items-center justify-center shrink-0 dark:bg-slate-900 dark:border-slate-700">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[11px] text-slate-400">Waktu Pengajuan</p>
              <p className="font-bold text-slate-700 dark:text-slate-200">{formatWaktu(detail.diajukanPada)}</p>
              <p className="text-[11px] text-slate-500">
                {detail.namaAlur ?? 'Alur'} · versi {detail.versiAlur}
              </p>
            </div>
          </div>
        </div>

        {detail.ringkasan && (
          <div className="mb-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">Ringkasan Dokumen</h4>
            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-900 rounded-xl border border-slate-200/80 dark:border-slate-700 p-3.5 whitespace-pre-line">
              {detail.ringkasan}
            </p>
          </div>
        )}

        {/* Rantai persetujuan */}
        <div className="mb-5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">Rantai Persetujuan</h4>
          <ol className="space-y-2.5">
            {detail.rantai.map((step) => (
              <li
                key={step.urutan}
                className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                  step.status === 'aktif' ? 'border-amber-300 bg-amber-50/40 dark:bg-amber-950/20 dark:border-amber-800' : 'border-slate-200/80 dark:border-slate-700'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-[#f0f9fb] border border-cyan-200/80 text-[#008ba6] font-extrabold text-[11px] flex items-center justify-center shrink-0 mt-0.5 dark:bg-cyan-950/40 dark:border-cyan-800">
                    {step.urutan}
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-[#0f3d56] dark:text-slate-100">{step.namaTahap}</p>
                    <p className="text-slate-500 mt-0.5">{step.penyetuju.map((p) => p.label).join(' · ')}</p>
                    {step.diputuskanOleh && <p className="text-slate-600 dark:text-slate-300 mt-0.5">Oleh {step.diputuskanOleh}</p>}
                    {step.catatan && <p className="text-[11px] text-slate-500 italic mt-1">&ldquo;{step.catatan}&rdquo;</p>}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_TAHAP_CLASS[step.status]}`}>{step.statusLabel}</span>
                  {step.diputuskanPada && <p className="text-[10px] text-slate-400 mt-1">{formatWaktu(step.diputuskanPada)}</p>}
                </div>
              </li>
            ))}
          </ol>
        </div>

        {/* Linimasa */}
        <div className="mb-5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Jejak Aktivitas</h4>
          <ul className="border-l-2 border-slate-200 dark:border-slate-700 ml-1.5 space-y-2.5">
            {detail.riwayat.map((log, i) => (
              <li key={i} className="pl-3.5 relative text-xs">
                <span className="absolute -left-[5px] top-1.5 w-2 h-2 rounded-full bg-[#009bb8]" />
                <p className="text-slate-700 dark:text-slate-200">
                  <span className="font-bold">{log.label}</span>
                  {log.tahap ? ` · ${log.tahap}` : ''}
                  {log.oleh ? ` — ${log.oleh}` : ''}
                </p>
                {log.catatan && <p className="text-[11px] text-slate-500 italic">&ldquo;{log.catatan}&rdquo;</p>}
                <p className="text-[10px] text-slate-400">{formatWaktu(log.waktu)}</p>
              </li>
            ))}
          </ul>
        </div>

        {izin.pengajuSendiri && detail.status === 'menunggu' && (
          <p className="mb-4 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-3 py-2 text-[11px] text-slate-500">
            Ini pengajuan Anda. Pengaju tidak dapat memutuskan pengajuannya sendiri.
          </p>
        )}

        {bisaCatat && (
          <div className="mb-4">
            <label htmlFor="catatan-keputusan" className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Catatan {izin.keputusan.length > 0 ? '(wajib untuk Tolak / Kembalikan)' : '(opsional)'}
            </label>
            <textarea
              id="catatan-keputusan"
              rows={2}
              maxLength={500}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder={izin.bisaAjukanUlang ? 'Jelaskan revisi yang sudah dilakukan...' : 'Tambahkan catatan audit sebelum menyimpan keputusan...'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 p-3 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
            />
          </div>
        )}

        {error && (
          <p role="alert" className="mb-3 rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
            {error}
          </p>
        )}
      </div>

      {/* Aksi */}
      <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        {detail.tautan ? (
          <button
            type="button"
            onClick={() => onOpenSource(detail.tautan!)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition-colors cursor-pointer dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#008ba6]" />
            <span>Buka Modul Sumber</span>
          </button>
        ) : (
          <span />
        )}

        <div className="flex flex-wrap items-center gap-2">
          {izin.bisaTarik &&
            (konfirmasiTarik ? (
              <>
                <span className="text-[11px] text-slate-500">Tarik pengajuan ini?</span>
                <button type="button" disabled={busy} onClick={() => setKonfirmasiTarik(false)} className="px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer disabled:opacity-50 dark:border-slate-700 dark:text-slate-300">
                  Batal
                </button>
                <button type="button" disabled={busy} onClick={() => void jalankan('tarik')} className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50">
                  Ya, tarik
                </button>
              </>
            ) : (
              <button type="button" disabled={busy} onClick={() => setKonfirmasiTarik(true)} className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 cursor-pointer disabled:opacity-50 dark:bg-slate-900 dark:border-slate-700 dark:text-slate-300">
                <Undo2 className="w-3.5 h-3.5" />
                <span>Tarik Pengajuan</span>
              </button>
            ))}

          {izin.bisaAjukanUlang && (
            <button type="button" disabled={busy} onClick={() => void jalankan('ajukan_ulang')} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-xs font-bold text-white shadow-2xs cursor-pointer disabled:opacity-50">
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Ajukan Ulang</span>
            </button>
          )}

          {izin.keputusan.map((k) => {
            const { Icon, className } = TOMBOL[k.value];
            return (
              <button
                key={k.value}
                type="button"
                disabled={busy}
                onClick={() => void jalankan(k.value)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:pointer-events-none ${className}`}
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Icon className="w-3.5 h-3.5" />}
                <span>{k.value === 'setuju' ? 'Setujui' : k.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
