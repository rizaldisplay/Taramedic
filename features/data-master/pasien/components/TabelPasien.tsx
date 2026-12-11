'use client';

import React from 'react';
import { Eye, Loader2, Pencil, Power, ShieldCheck } from 'lucide-react';
import type { PatientListItem } from '@/types/domain/pasien';
import { KESIAPAN_META } from './meta';

type Props = {
  rows: PatientListItem[];
  loading: boolean;
  bisaKelola: boolean;
  onDetail: (p: PatientListItem) => void;
  onSatuSehat: (p: PatientListItem) => void;
  onEdit: (p: PatientListItem) => void;
  onStatus: (p: PatientListItem) => void;
};

const ICON_BTN =
  'w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-500 cursor-pointer';

export default function TabelPasien({ rows, loading, bisaKelola, onDetail, onSatuSehat, onEdit, onStatus }: Props) {
  if (loading && rows.length === 0) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-xs text-slate-400">
        <Loader2 className="w-4 h-4 animate-spin" /> Memuat data pasien...
      </div>
    );
  }
  if (rows.length === 0) {
    return <p className="py-16 text-center text-xs text-slate-400">Tidak ada pasien yang cocok dengan pencarian/filter.</p>;
  }

  return (
    <div className={`overflow-x-auto transition-opacity ${loading ? 'opacity-60' : ''}`}>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-left text-[11px] uppercase tracking-wider text-slate-400 border-b border-slate-100 dark:border-slate-800">
            <th className="py-2.5 pr-3 font-bold">Pasien</th>
            <th className="py-2.5 px-3 font-bold">Identitas</th>
            <th className="py-2.5 px-3 font-bold">JK / Usia</th>
            <th className="py-2.5 px-3 font-bold">Kontak &amp; Alamat</th>
            <th className="py-2.5 px-3 font-bold">SATUSEHAT</th>
            <th className="py-2.5 px-3 font-bold">Status</th>
            <th className="py-2.5 pl-3 font-bold text-right">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map((p) => {
            const kesiapan = KESIAPAN_META[p.satuSehat.kesiapan ?? (p.satuSehat.statusTerhubung ? 'terhubung' : 'perlu_dilengkapi')];
            return (
              <tr key={p.id} className={`align-top ${p.isActive ? '' : 'bg-slate-50/70 dark:bg-slate-800/30'}`}>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-full bg-[#e6f6fa] text-[#008ba6] text-[11px] font-bold flex items-center justify-center shrink-0">{p.inisial}</span>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-800 dark:text-slate-100">{p.namaLengkap}</p>
                      <p className="text-[11px] text-slate-400 font-mono">{p.nomorRM}</p>
                    </div>
                  </div>
                </td>
                <td className="py-3 px-3">
                  <p className="font-mono text-slate-600 dark:text-slate-300">{p.nik || '—'}</p>
                  <p className="text-[11px] text-slate-400">Lahir {p.tanggalLahir}</p>
                </td>
                <td className="py-3 px-3 whitespace-nowrap">
                  <p className="text-slate-700 dark:text-slate-200">{p.jenisKelamin}</p>
                  <p className="text-[11px] text-slate-400">{p.usiaString}</p>
                </td>
                <td className="py-3 px-3 max-w-[260px]">
                  <p className="text-slate-700 dark:text-slate-200">{p.nomorHP || '—'}</p>
                  <p className="text-[11px] text-slate-400 truncate" title={p.alamatRingkas}>
                    {p.alamatRingkas || '—'}
                  </p>
                </td>
                <td className="py-3 px-3">
                  <span title={kesiapan.hint} className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold ${kesiapan.className}`}>
                    {kesiapan.label}
                  </span>
                  {p.satuSehat.ihsNumber && <p className="text-[10px] text-slate-400 font-mono mt-1">IHS {p.satuSehat.ihsNumber}</p>}
                </td>
                <td className="py-3 px-3">
                  {p.isActive ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800">Aktif</span>
                  ) : (
                    <div>
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 border border-slate-200 text-[11px] font-semibold dark:bg-slate-800 dark:border-slate-700">Tidak aktif</span>
                      {p.nonaktif?.alasanLabel && <p className="text-[10px] text-slate-400 mt-1">{p.nonaktif.alasanLabel}</p>}
                    </div>
                  )}
                </td>
                <td className="py-3 pl-3">
                  <div className="flex items-center justify-end gap-1.5">
                    <button type="button" className={`${ICON_BTN} hover:text-[#008ba6]`} title="Detail" aria-label={`Detail ${p.namaLengkap}`} onClick={() => onDetail(p)}>
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button type="button" className={`${ICON_BTN} hover:text-[#008ba6]`} title="Kesiapan SATUSEHAT" aria-label={`Kesiapan SATUSEHAT ${p.namaLengkap}`} onClick={() => onSatuSehat(p)}>
                      <ShieldCheck className="w-3.5 h-3.5" />
                    </button>
                    {bisaKelola && (
                      <>
                        <button type="button" className={`${ICON_BTN} hover:text-[#008ba6]`} title="Ubah data" aria-label={`Ubah ${p.namaLengkap}`} onClick={() => onEdit(p)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          className={`${ICON_BTN} ${p.isActive ? 'hover:text-rose-600' : 'hover:text-emerald-600'}`}
                          title={p.isActive ? 'Nonaktifkan' : 'Aktifkan kembali'}
                          aria-label={`${p.isActive ? 'Nonaktifkan' : 'Aktifkan kembali'} ${p.namaLengkap}`}
                          onClick={() => onStatus(p)}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
