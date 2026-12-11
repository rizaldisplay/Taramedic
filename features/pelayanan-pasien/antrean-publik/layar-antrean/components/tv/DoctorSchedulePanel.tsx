'use client';

import { useEffect, useState } from 'react';
import { Calendar, Info } from 'lucide-react';
import {
  fetchPublicDoctorSchedule,
  type DoctorScheduleItem,
  type PublicDoctorSchedule,
} from '../../services/queueDisplayApi';

const TIME_ZONE = 'Asia/Jakarta';
/** Jadwal jarang berubah; muat ulang berkala (juga saat ganti hari). */
const REFRESH_MS = 5 * 60_000;
/** Baris per halaman; bila lebih, halaman bergulir otomatis. */
const PAGE_SIZE = 6;
const PAGE_ROTATE_MS = 12_000;

type Status = DoctorScheduleItem['status'];

const STATUS: Record<Status, { label: string; className: string }> = {
  praktik: { label: 'Sedang Praktik', className: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  akan_praktik: { label: 'Akan Praktik', className: 'bg-cyan-50 text-cyan-700 border-cyan-200' },
  selesai: { label: 'Selesai', className: 'bg-slate-100 text-slate-500 border-slate-200' },
};

function nowHHmm(): string {
  return new Date()
    .toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TIME_ZONE })
    .replace('.', ':');
}

/** Status dihitung ulang tiap menit di layar, tidak menunggu muat ulang server. */
function statusAt(item: DoctorScheduleItem, jam: string | null): Status {
  if (!jam) return item.status;
  if (jam < item.jamMulai) return 'akan_praktik';
  if (jam >= item.jamSelesai) return 'selesai';
  return 'praktik';
}

function initials(nama: string): string {
  const words = nama
    .replace(/^(dr|drg|prof|ns|bd)\.?\s+/i, '')
    .split(/[\s,]+/)
    .filter((w) => /^[A-Za-z]/.test(w) && !w.includes('.'));
  return (words[0]?.[0] ?? '') + (words[1]?.[0] ?? '');
}

/** Jadwal praktik dokter hari ini (data SDMK) untuk panel kanan layar TV. */
export default function DoctorSchedulePanel({ unitId }: { unitId: string }) {
  const [schedule, setSchedule] = useState<PublicDoctorSchedule | null>(null);
  const [failed, setFailed] = useState(false);
  const [jam, setJam] = useState<string | null>(null);
  const [page, setPage] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchPublicDoctorSchedule(unitId)
        .then((data) => {
          if (cancelled) return;
          setSchedule(data);
          setFailed(false);
        })
        // Gagal sementara: pertahankan jadwal terakhir.
        .catch(() => !cancelled && setFailed(true));

    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [unitId]);

  useEffect(() => {
    const tick = () => setJam(nowHHmm());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  const rows = schedule?.data ?? [];
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));

  useEffect(() => {
    if (pages <= 1) return;
    const timer = setInterval(() => setPage((p) => (p + 1) % pages), PAGE_ROTATE_MS);
    return () => clearInterval(timer);
  }, [pages]);

  const current = page % pages;
  const visible = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);

  return (
    <div className="flex-1 min-h-0 bg-white rounded-[1.5rem] shadow-sm border border-slate-100 p-6 flex flex-col overflow-hidden">
      <div className="flex items-center gap-3 mb-5 shrink-0">
        <Calendar className="w-6 h-6 text-cyan-600" />
        <h3 className="text-lg font-bold text-slate-800 tracking-wide uppercase">Jadwal Dokter Hari Ini</h3>
        {schedule && <span className="text-sm text-slate-400">{schedule.hari}</span>}
        {pages > 1 && (
          <span className="ml-auto text-xs font-semibold text-slate-400 tabular-nums">
            {current + 1} / {pages}
          </span>
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-hidden">
        {rows.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-400 gap-2">
            <Calendar className="w-10 h-10" />
            <p className="text-sm">
              {!schedule ? (failed ? 'Jadwal dokter belum dapat dimuat.' : 'Memuat jadwal dokter…') : 'Tidak ada jadwal praktik dokter hari ini.'}
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-slate-100 text-xs text-slate-500 uppercase tracking-wider">
                <th className="pb-3 font-semibold">Dokter</th>
                <th className="pb-3 font-semibold">Poli</th>
                <th className="pb-3 font-semibold text-center">Jam Praktik</th>
                <th className="pb-3 font-semibold text-center">Status</th>
              </tr>
            </thead>
            <tbody key={current} className="divide-y divide-slate-50">
              {visible.map((doc) => {
                const status = STATUS[statusAt(doc, jam)];
                return (
                  <tr key={doc.id}>
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden
                          className="w-11 h-11 rounded-full bg-cyan-50 text-cyan-700 border border-cyan-100 flex items-center justify-center text-sm font-bold uppercase shrink-0"
                        >
                          {initials(doc.nama) || 'dr'}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 text-sm truncate">{doc.nama}</p>
                          {doc.spesialisasi && <p className="text-xs text-slate-500 truncate">{doc.spesialisasi}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3">
                      <span className="text-sm font-semibold text-cyan-700 bg-cyan-50 px-3 py-1 rounded-full border border-cyan-100 whitespace-nowrap">
                        {doc.poli ?? '-'}
                      </span>
                    </td>
                    <td className="py-3 text-center">
                      <span className="text-sm font-bold text-slate-700 tabular-nums whitespace-nowrap">
                        {doc.jamMulai.replace(':', '.')} – {doc.jamSelesai.replace(':', '.')}
                      </span>
                      {doc.istirahatMulai && doc.istirahatSelesai && (
                        <p className="text-[11px] text-slate-400 tabular-nums">
                          Istirahat {doc.istirahatMulai.replace(':', '.')}–{doc.istirahatSelesai.replace(':', '.')}
                        </p>
                      )}
                    </td>
                    <td className="py-3 text-center">
                      <span className={`text-xs font-semibold px-3 py-1 rounded-full border whitespace-nowrap ${status.className}`}>
                        {status.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-4 pt-4 border-t border-slate-100 flex justify-between items-center text-xs shrink-0">
        <div className="flex items-center gap-2 text-slate-500">
          <Info className="w-4 h-4" />
          <span>Jadwal dapat berubah sewaktu-waktu.</span>
        </div>
        <span className="text-cyan-600 font-medium">Layanan profesional untuk kesehatan Anda</span>
      </div>
    </div>
  );
}
