'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, ChevronRight, Loader2, Pencil, ShieldCheck, X, XCircle } from 'lucide-react';
import type { PatientListItem, SatuSehatReadiness } from '@/types/domain/pasien';
import { fetchKesiapanSatuSehat, pesanError } from '../services/masterPasienApi';
import { KESIAPAN_META } from './meta';

type Props = {
  pasien: PatientListItem | null;
  bisaKelola: boolean;
  onClose: () => void;
  onEdit: (p: PatientListItem) => void;
};

/**
 * Kesiapan data pasien untuk SATUSEHAT: kendala (pasti gagal), peringatan, dan
 * pratinjau resource FHIR Patient. Data hanya disimpan di state komponen.
 */
export default function PanelSatuSehat({ pasien, bisaKelola, onClose, onEdit }: Props) {
  const [data, setData] = useState<SatuSehatReadiness | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fhirOpen, setFhirOpen] = useState(false);
  const id = pasien?.id;

  useEffect(() => {
    if (id == null) return;
    let batal = false;
    fetchKesiapanSatuSehat(id)
      .then((d) => !batal && setData(d))
      .catch((e) => !batal && setError(pesanError(e, 'Gagal memuat kesiapan SATUSEHAT.')));
    return () => {
      batal = true;
    };
  }, [id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!pasien) return null;
  const meta = data ? KESIAPAN_META[data.status] : null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4 font-sans" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-labelledby="satusehat-title" className="bg-white dark:bg-slate-900 w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[90vh] overflow-hidden">
        <header className="px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#f0f9fb] border border-cyan-200/80 text-[#008ba6] flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 id="satusehat-title" className="text-base font-bold text-[#0f3d56] dark:text-slate-100">Kesiapan SATUSEHAT</h2>
              <p className="text-xs text-slate-500">
                {pasien.namaLengkap} · <span className="font-mono">{pasien.nomorRM}</span>
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {error ? (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">{error}</p>
          ) : !data || !meta ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" /> Memeriksa data pasien...
            </div>
          ) : (
            <>
              <div className={`rounded-xl border px-4 py-3 ${meta.className}`}>
                <p className="text-sm font-bold">{meta.label}</p>
                <p className="text-xs mt-0.5 opacity-90">{meta.hint}</p>
                <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[11px]">
                  <span>
                    IHS: <span className="font-mono font-semibold">{data.ihsNumber ?? 'belum ada'}</span>
                  </span>
                  <span>Sinkron terakhir: {data.lastSyncAt ?? '—'}</span>
                  <span>NIK {data.nikTerverifikasi ? 'sudah' : 'belum'} diverifikasi</span>
                </div>
              </div>

              <section>
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Kendala (wajib diperbaiki)</h3>
                {data.kendala.length === 0 ? (
                  <p className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" /> Data wajib SATUSEHAT sudah lengkap dan valid.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {data.kendala.map((k) => (
                      <li key={k} className="flex items-start gap-2 text-xs text-rose-700 dark:text-rose-300">
                        <XCircle className="w-4 h-4 shrink-0 mt-px" /> {k}
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {data.peringatan.length > 0 && (
                <section>
                  <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">Peringatan</h3>
                  <ul className="space-y-1.5">
                    {data.peringatan.map((k) => (
                      <li key={k} className="flex items-start gap-2 text-xs text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-px" /> {k}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              <section className="border-t border-slate-100 dark:border-slate-800 pt-3">
                <button
                  type="button"
                  onClick={() => setFhirOpen((v) => !v)}
                  aria-expanded={fhirOpen}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-[#008ba6] cursor-pointer"
                >
                  <ChevronRight className={`w-3.5 h-3.5 transition-transform ${fhirOpen ? 'rotate-90' : ''}`} />
                  Pratinjau resource FHIR Patient
                </button>
                {fhirOpen && (
                  <pre className="mt-2 max-h-80 overflow-auto rounded-lg bg-slate-950 text-slate-100 text-[11px] leading-relaxed p-3">
                    {JSON.stringify(data.resource, null, 2)}
                  </pre>
                )}
                <p className="text-[10px] text-slate-400 mt-2">
                  Payload belum dikirim otomatis. Pencarian NIK ke SATUSEHAT dan pengisian nomor IHS dilakukan oleh proses sinkronisasi.
                </p>
              </section>
            </>
          )}
        </div>

        <footer className="px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer">
            Tutup
          </button>
          {bisaKelola && data && data.kendala.length + data.peringatan.length > 0 && (
            <button type="button" onClick={() => onEdit(pasien)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white text-sm font-semibold cursor-pointer">
              <Pencil className="w-3.5 h-3.5" /> Lengkapi data
            </button>
          )}
        </footer>
      </div>
    </div>,
    document.body,
  );
}
