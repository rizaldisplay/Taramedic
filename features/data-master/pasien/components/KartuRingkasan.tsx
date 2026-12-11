'use client';

import React from 'react';
import { CheckCircle2, Link2, UserPlus, UserX, Users } from 'lucide-react';
import type { PatientSummaryCounts } from '@/types/domain/pasien';
import { CARD } from './meta';

/** Ringkasan seluruh data pasien (tidak terpengaruh filter). */
export default function KartuRingkasan({ ringkasan }: { ringkasan: PatientSummaryCounts | null }) {
  const persenTerhubung = ringkasan && ringkasan.total > 0 ? Math.round((ringkasan.terhubungSatuSehat / ringkasan.total) * 100) : 0;
  const items = [
    { label: 'Total Pasien', value: ringkasan?.total, icon: Users, tone: 'bg-cyan-50 text-cyan-600' },
    { label: 'Pasien Aktif', value: ringkasan?.aktif, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600' },
    { label: 'Baru Bulan Ini', value: ringkasan?.baruBulanIni, icon: UserPlus, tone: 'bg-sky-50 text-sky-600' },
    { label: 'Tidak Aktif', value: ringkasan?.tidakAktif, icon: UserX, tone: 'bg-slate-100 text-slate-500' },
    {
      label: 'Terhubung SATUSEHAT',
      value: ringkasan?.terhubungSatuSehat,
      icon: Link2,
      tone: 'bg-teal-50 text-teal-600',
      sub: ringkasan ? `${persenTerhubung}% memiliki IHS` : undefined,
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
      {items.map(({ label, value, icon: Icon, tone, sub }) => (
        <div key={label} className={`${CARD} p-4 flex items-center gap-3`}>
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tone}`}>
            <Icon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500 truncate">{label}</p>
            <p className="text-xl font-extrabold text-[#0f3d56] dark:text-slate-100 leading-tight">
              {value === undefined ? '—' : value.toLocaleString('id-ID')}
            </p>
            {sub && <p className="text-[10px] text-slate-400">{sub}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
