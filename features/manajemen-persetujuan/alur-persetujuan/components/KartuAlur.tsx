'use client';

import React, { useState } from 'react';
import { SlidersHorizontal } from 'lucide-react';
import type { AlurPersetujuan } from '@/types/domain/persetujuan';
import { formatWaktu } from '../../services/persetujuanApi';

/** Satu alur tersimpan: jenis dokumen, tahapan, saklar aktif, dan riwayat versi. */
export default function KartuAlur({
  alur,
  busy,
  editing,
  onEdit,
  onToggle,
}: {
  alur: AlurPersetujuan;
  busy: boolean;
  editing: boolean;
  onEdit: () => void;
  onToggle: (aktif: boolean) => void;
}) {
  const [historyOpen, setHistoryOpen] = useState(false);
  const totalTarget = alur.tahapan.reduce((n, t) => n + t.targets.length, 0);
  const bisaAktif = alur.versiTerbit !== null;

  return (
    <div className={`rounded-xl border p-4 transition-all bg-white dark:bg-slate-900 ${editing ? 'border-[#009bb8]' : 'border-slate-200/90 dark:border-slate-700'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${alur.aktif ? 'bg-[#009bb8]' : 'bg-slate-300'}`} />
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-[#0f3d56] dark:text-slate-100 leading-snug">{alur.nama}</h3>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {alur.statusLabel} · diperbarui {formatWaktu(alur.diperbaruiPada)}
              {alur.diperbaruiOleh ? ` oleh ${alur.diperbaruiOleh}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onEdit}
          title="Sunting alur"
          aria-label={`Sunting alur ${alur.nama}`}
          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 flex items-center justify-center text-slate-500 hover:text-[#008ba6] cursor-pointer shrink-0"
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 mt-3">
        {alur.jenisDokumen.map((j) => (
          <span key={j.kode} className="inline-flex items-center px-2.5 py-1 rounded-md bg-[#f0f9fb] border border-cyan-200/80 text-[11px] font-semibold text-[#008ba6] dark:bg-cyan-950/40 dark:border-cyan-800">
            {j.label}
          </span>
        ))}
      </div>

      <ol className="mt-3 space-y-1.5">
        {alur.tahapan.map((t, i) => (
          <li key={i} className="rounded-lg border border-slate-200/80 dark:border-slate-700 bg-[#f8fafc] dark:bg-slate-800/60 px-3 py-2 flex items-start gap-2.5 text-xs">
            <span className="w-5 h-5 rounded-full bg-[#e6f6fa] text-[#008ba6] text-[11px] font-bold flex items-center justify-center shrink-0">{i + 1}</span>
            <div className="min-w-0">
              <p className="font-semibold text-slate-700 dark:text-slate-200">{t.nama}</p>
              <p className="text-[11px] text-slate-400">{t.targets.map((x) => x.label).join(' · ')}</p>
            </div>
          </li>
        ))}
      </ol>

      <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>
          {alur.tahapan.length} tahap · {totalTarget} penyetuju
        </span>
        <label className={`inline-flex items-center gap-2 select-none ${bisaAktif ? 'cursor-pointer' : 'cursor-not-allowed'}`} title={bisaAktif ? undefined : 'Terbitkan alur terlebih dahulu'}>
          <button
            type="button"
            role="switch"
            aria-checked={alur.aktif}
            aria-label={`${alur.aktif ? 'Nonaktifkan' : 'Aktifkan'} alur ${alur.nama}`}
            disabled={busy || !bisaAktif}
            onClick={() => onToggle(!alur.aktif)}
            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              alur.aktif ? 'bg-[#009bb8]' : 'bg-slate-200 dark:bg-slate-700'
            }`}
          >
            <span className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition ${alur.aktif ? 'translate-x-4' : 'translate-x-0'}`} />
          </button>
          <span className={`font-semibold ${alur.aktif ? 'text-slate-700 dark:text-slate-200' : 'text-slate-400'}`}>{alur.aktif ? 'Aktif' : 'Nonaktif'}</span>
        </label>
      </div>

      <div className="border-t border-slate-100 dark:border-slate-800 mt-3 pt-2.5">
        <button
          type="button"
          onClick={() => setHistoryOpen((v) => !v)}
          aria-expanded={historyOpen}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:text-[#008ba6] cursor-pointer"
        >
          <span className={`inline-block transition-transform ${historyOpen ? 'rotate-90' : ''}`}>▸</span>
          <span>Riwayat versi · {alur.riwayatVersi.length}</span>
        </button>
        {historyOpen && (
          <div className="mt-2 space-y-1.5 pl-3">
            {alur.riwayatVersi.length === 0 && <p className="text-[11px] text-slate-400">Belum pernah diterbitkan.</p>}
            {alur.riwayatVersi.map((v) => (
              <div key={v.versi} className="rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div>
                  <span className="font-bold text-[#0f3d56] dark:text-slate-100">v{v.versi}</span>
                  <span className="text-slate-400 ml-2">
                    {formatWaktu(v.diterbitkanPada)}
                    {v.diterbitkanOleh ? ` · ${v.diterbitkanOleh}` : ''}
                  </span>
                </div>
                <span className="px-2 py-0.5 rounded bg-[#f0f9fb] dark:bg-cyan-950/40 text-[#008ba6] font-semibold">
                  {v.jumlahTahap} tahap{v.versi === alur.versiTerbit ? ' · berlaku' : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
