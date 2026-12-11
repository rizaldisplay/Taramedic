'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, CheckCircle2, CloudOff, CornerUpLeft, RefreshCw } from 'lucide-react';
import { useAppDispatch } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import type { Rujukan, StatusRujukan } from '@/types/domain/rujukan';
import { fetchRujukanDetail, updateRujukanStatus } from '../slices/referralSlice';
import { STATUS_STYLE, formatTanggal } from './DaftarRujukan';

const PERLU_ALASAN: StatusRujukan[] = ['ditolak', 'dibatalkan'];

/** Panel detail rujukan: data lengkap, alur status, rujukan balik, kesiapan SATUSEHAT. */
export default function DetailRujukan({
  id,
  onClose,
  onChanged,
  onRujukanBalik,
}: {
  id: number;
  onClose: () => void;
  onChanged: () => void;
  onRujukanBalik: (asal: Rujukan) => void;
}) {
  const dispatch = useAppDispatch();
  const [data, setData] = useState<Rujukan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<StatusRujukan | null>(null);
  const [alasan, setAlasan] = useState('');
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let cancelled = false;
    dispatch(fetchRujukanDetail(id))
      .unwrap()
      .then((r) => !cancelled && (setData(r), setError(null)))
      .catch((e) => !cancelled && setError(typeof e === 'string' ? e : 'Gagal memuat detail rujukan'));
    return () => {
      cancelled = true;
    };
  }, [dispatch, id, reload]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const ubahStatus = async (status: StatusRujukan) => {
    if (PERLU_ALASAN.includes(status) && alasan.trim().length < 3) {
      setError('Isi alasan minimal 3 karakter.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const r = await dispatch(updateRujukanStatus({ id, status, alasan })).unwrap();
      setData(r);
      setTarget(null);
      setAlasan('');
      dispatch(showNotification({ title: 'Status Diperbarui', message: `${r.nomor}: ${r.statusLabel}`, type: 'success' }));
      onChanged();
    } catch (err) {
      setError((err as { message?: string })?.message ?? 'Gagal mengubah status');
    } finally {
      setBusy(false);
    }
  };

  // Rujukan balik dibuat dari rujukan yang sudah diterima dan belum punya balasan.
  const bisaRujukBalik = data && data.status === 'diterima' && !data.isRujukanBalik && (data.rujukanBalik ?? []).length === 0;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex justify-end bg-slate-900/40 backdrop-blur-[1px]" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <aside role="dialog" aria-modal="true" aria-labelledby="detail-rujukan-title" className="w-full max-w-lg h-full bg-white dark:bg-slate-900 shadow-2xl flex flex-col">
        <header className="flex items-start justify-between gap-3 px-6 py-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-[11px] uppercase tracking-wide text-slate-400">{data?.arah === 'keluar' ? 'Rujukan Keluar' : data ? 'Rujukan Masuk' : 'Rujukan'}</p>
            <h2 id="detail-rujukan-title" className="text-base font-semibold text-slate-900 dark:text-slate-100 font-mono">
              {data?.nomor ?? '…'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 text-xs">
          {!data ? (
            error ? (
              <div role="alert" className="text-rose-600 space-y-2">
                <p>{error}</p>
                <button type="button" onClick={() => setReload((n) => n + 1)} className="inline-flex items-center gap-1 underline cursor-pointer">
                  <RefreshCw className="w-3.5 h-3.5" /> Coba lagi
                </button>
              </div>
            ) : (
              <Loader2 className="w-5 h-5 animate-spin text-cyan-600" />
            )
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${STATUS_STYLE[data.status]}`}>{data.statusLabel}</span>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[11px]">Prioritas: {data.prioritasLabel}</span>
                {data.isRujukanBalik && <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[11px]">Rujukan balik dari {data.rujukanAsal?.nomor}</span>}
              </div>
              {data.alasanStatus && <p className="text-slate-500">Keterangan status: {data.alasanStatus}</p>}

              <Group title="Pasien">
                <Row k="Nama" v={data.pasien.nama} />
                <Row k="No. RM" v={data.pasien.nomorRM} mono />
                <Row k="Kunjungan" v={data.nomorKunjungan} mono />
              </Group>

              <Group title={data.arah === 'keluar' ? 'Tujuan' : 'Pengirim'}>
                <Row k="Faskes" v={data.faskes.nama} />
                <Row k="Kode faskes" v={data.faskes.kode} mono />
                <Row k="ID SATUSEHAT" v={data.faskes.ihs} mono />
                <Row k={data.arah === 'keluar' ? 'Dokter tujuan' : 'Dokter pengirim'} v={data.dokterEksternal} />
                <Row k="Layanan tujuan" v={data.layananTujuan} />
                <Row k="No. surat asal" v={data.nomorSuratAsal} mono />
              </Group>

              <Group title="Klinik">
                <Row k={data.arah === 'keluar' ? 'Poli asal' : 'Unit penerima'} v={data.poli?.nama} />
                <Row k="Dokter perujuk" v={data.dokter?.nama} />
                <Row k="Tanggal rujukan" v={formatTanggal(data.tanggalRujukan)} />
                <Row k="Tanggal diterima" v={data.tanggalDiterima && formatTanggal(data.tanggalDiterima)} />
                <Row k="Rencana layanan" v={data.tanggalRencana && formatTanggal(data.tanggalRencana)} />
              </Group>

              <Group title="Klinis">
                <Row k="Diagnosis" v={data.diagnosis ? `${data.diagnosis.kode} · ${data.diagnosis.nama ?? ''}` : null} />
                <div className="pt-1">
                  <p className="text-slate-400 mb-1">Alasan / ringkasan</p>
                  <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-200">{data.alasan}</p>
                </div>
                {data.catatan && (
                  <div className="pt-1">
                    <p className="text-slate-400 mb-1">Catatan</p>
                    <p className="whitespace-pre-wrap text-slate-700 dark:text-slate-200">{data.catatan}</p>
                  </div>
                )}
              </Group>

              {(data.rujukanBalik ?? []).length > 0 && (
                <Group title="Rujukan balik">
                  {data.rujukanBalik!.map((b) => (
                    <Row key={b.id} k={b.nomor} v={b.status} mono />
                  ))}
                </Group>
              )}

              <Group title="SATUSEHAT">
                {!data.satuSehat.dikirimKlinik ? (
                  <p className="text-slate-500">Rujukan masuk dikirim ke SATUSEHAT oleh faskes pengirim; di sini hanya dicatat.</p>
                ) : data.satuSehat.siap ? (
                  <p className="inline-flex items-center gap-1 text-emerald-600">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Data lengkap untuk ServiceRequest
                  </p>
                ) : (
                  <ul className="space-y-1">
                    {data.satuSehat.kendala.map((k) => (
                      <li key={k} className="flex items-center gap-1 text-amber-600">
                        <CloudOff className="w-3.5 h-3.5" /> {k}
                      </li>
                    ))}
                  </ul>
                )}
              </Group>

              <p className="text-[11px] text-slate-400">
                Dicatat {data.dibuatPada} oleh {data.dibuatOleh ?? '-'}
              </p>
            </>
          )}
        </div>

        {data && (data.statusBerikutnya.length > 0 || bisaRujukBalik) && (
          <footer className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
            {target && PERLU_ALASAN.includes(target) && (
              <textarea
                rows={2}
                maxLength={255}
                autoFocus
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder={`Alasan ${target === 'ditolak' ? 'penolakan' : 'pembatalan'}`}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none focus:border-cyan-500 focus:ring-4 focus:ring-cyan-500/15"
              />
            )}
            {error && (
              <p role="alert" className="text-xs text-rose-600">
                {error}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              {bisaRujukBalik && (
                <button type="button" onClick={() => onRujukanBalik(data)} disabled={busy} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-teal-700 border border-teal-200 rounded-lg hover:bg-teal-50 cursor-pointer">
                  <CornerUpLeft className="w-3.5 h-3.5" /> Buat Rujukan Balik
                </button>
              )}
              {data.statusBerikutnya.map((s) => {
                const danger = PERLU_ALASAN.includes(s.value);
                const confirming = target === s.value;
                return (
                  <button
                    key={s.value}
                    type="button"
                    disabled={busy}
                    onClick={() => (danger && !confirming ? (setTarget(s.value), setError(null)) : ubahStatus(s.value))}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg disabled:opacity-60 cursor-pointer ${
                      danger ? 'text-rose-600 border border-rose-200 hover:bg-rose-50' : 'text-white bg-cyan-600 hover:bg-cyan-700'
                    }`}
                  >
                    {busy && confirming && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {confirming ? `Konfirmasi ${s.label}` : s.label === 'Diterima' ? 'Tandai Diterima' : s.label === 'Selesai' ? 'Tandai Selesai' : s.label === 'Ditolak' ? 'Tolak' : 'Batalkan'}
                  </button>
                );
              })}
            </div>
          </footer>
        )}
      </aside>
    </div>,
    document.body,
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-1.5">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{title}</h3>
      <div className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 space-y-1.5">{children}</div>
    </section>
  );
}

function Row({ k, v, mono }: { k: string; v?: string | null; mono?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-slate-400 shrink-0">{k}</span>
      <span className={`text-right text-slate-700 dark:text-slate-200 ${mono ? 'font-mono' : 'font-medium'}`}>{v || '-'}</span>
    </div>
  );
}
