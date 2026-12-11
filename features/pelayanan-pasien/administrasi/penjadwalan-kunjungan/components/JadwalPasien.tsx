'use client';

import React from 'react';
import { Calendar, ArrowRight, CalendarClock } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import type { JadwalKunjungan } from '@/types/domain/jadwalKunjungan';
import { formatTanggal } from './BuatJadwal';

/** Kartu ringkasan: jadwal aktif hari ini & berikutnya (status Terjadwal/Hadir). */
export const PatientScheduleSection = ({
  onSeeAll,
  onPickDate,
}: {
  onSeeAll?: () => void;
  onPickDate?: (tanggal: string) => void;
}) => {
  const ringkasan = useAppSelector((s) => s.appointment.ringkasan);

  return (
    <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100">Jadwal Pasien</h2>
          <p className="text-xs text-slate-500 mt-0.5">Jadwal hari ini dan kunjungan hingga 12 bulan ke depan.</p>
        </div>
        <button
          type="button"
          onClick={onSeeAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 self-start sm:self-auto cursor-pointer"
        >
          Lihat Semua Jadwal <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card
          tone="sky"
          icon={<Calendar className="w-4 h-4" />}
          title={`Hari Ini${ringkasan ? ` · ${formatTanggal(ringkasan.tanggal)}` : ''}`}
          total={ringkasan?.totalHariIni}
          items={ringkasan?.hariIni ?? []}
          empty="Belum ada jadwal kunjungan hari ini."
          right={(a) => a.jamMulai}
          onPick={onPickDate}
        />
        <Card
          tone="violet"
          icon={<CalendarClock className="w-4 h-4" />}
          title="Mendatang"
          total={ringkasan?.totalMendatang}
          items={ringkasan?.mendatang ?? []}
          empty="Belum ada jadwal kunjungan mendatang."
          right={(a) => `${formatTanggal(a.tanggal)} · ${a.jamMulai}`}
          onPick={onPickDate}
        />
      </div>
    </section>
  );
};

const TONES = {
  sky: { border: 'border-sky-200 dark:border-sky-900', icon: 'bg-sky-100 text-sky-600', badge: 'bg-sky-100 text-sky-700', time: 'bg-sky-50 text-sky-700 border-sky-200' },
  violet: { border: 'border-violet-200 dark:border-violet-900', icon: 'bg-violet-100 text-violet-600', badge: 'bg-violet-100 text-violet-700', time: 'bg-violet-50 text-violet-700 border-violet-200' },
};

function Card({
  tone,
  icon,
  title,
  total,
  items,
  empty,
  right,
  onPick,
}: {
  tone: keyof typeof TONES;
  icon: React.ReactNode;
  title: string;
  total?: number;
  items: JadwalKunjungan[];
  empty: string;
  right: (a: JadwalKunjungan) => string;
  onPick?: (tanggal: string) => void;
}) {
  const t = TONES[tone];
  return (
    <div className={`border ${t.border} rounded-xl p-4`}>
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${t.icon}`}>{icon}</div>
          <span className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</span>
        </div>
        <span className={`text-xs font-medium px-2.5 py-0.5 rounded-full ${t.badge}`}>
          <strong>{total ?? '–'}</strong> jadwal
        </span>
      </div>
      <div className="mt-3 space-y-2">
        {items.length === 0 ? (
          <p className="bg-slate-50 dark:bg-slate-800/50 rounded-lg p-4 text-center text-xs text-slate-500">{empty}</p>
        ) : (
          items.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => onPick?.(a.tanggal)}
              className="w-full text-left p-3 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded-lg text-xs flex justify-between items-center gap-3 hover:border-cyan-300 cursor-pointer"
            >
              <div className="min-w-0">
                <p className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {a.pasien.nama} <span className="font-normal text-slate-400 font-mono">{a.pasien.nomorRM}</span>
                </p>
                <p className="text-slate-500 truncate">
                  {a.poli.nama} • {a.dokter.nama} • {a.jenisLabel}
                </p>
              </div>
              <span className={`shrink-0 font-mono px-2 py-1 rounded border font-medium ${t.time}`}>{right(a)}</span>
            </button>
          ))
        )}
        {total != null && total > items.length && (
          <p className="text-[11px] text-slate-400 text-right">+{total - items.length} jadwal lainnya</p>
        )}
      </div>
    </div>
  );
}
