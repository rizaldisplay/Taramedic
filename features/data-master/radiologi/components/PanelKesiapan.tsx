'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronRight, XCircle } from 'lucide-react';
import type { KesiapanPemeriksaan, PemeriksaanRadiologi } from '@/types/domain/radiologi';
import { fetchKesiapan, pesanError } from '../services/radiologiApi';
import { BADGE_AKTIF, BADGE_NONAKTIF, ModalRadiologi } from './tampilan';

type Props = {
  item: PemeriksaanRadiologi;
  bisaKelola: boolean;
  onClose: () => void;
  onEdit: () => void;
};

/** Kesiapan satu pemeriksaan untuk order radiologi SATUSEHAT + template FHIR. */
export default function PanelKesiapan({ item, bisaKelola, onClose, onEdit }: Props) {
  const [data, setData] = useState<KesiapanPemeriksaan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fhirOpen, setFhirOpen] = useState(false);

  useEffect(() => {
    let batal = false;
    fetchKesiapan(item.id)
      .then((d) => !batal && setData(d))
      .catch((e) => !batal && setError(pesanError(e, 'Gagal memuat kesiapan SATUSEHAT.')));
    return () => {
      batal = true;
    };
  }, [item.id]);

  const baris: [string, string | null][] = [
    ['LOINC · ServiceRequest.code', item.loincCode ? `${item.loincCode} · ${item.loincDisplay ?? ''}` : null],
    ['DICOM · ImagingStudy.modality', item.modalitas ? `${item.modalitas.kodeStandar} · ${item.modalitas.nama}` : null],
    ['SNOMED CT · bodySite', item.lokasiAnatomi ? `${item.lokasiAnatomi.kodeStandar} · ${item.lokasiAnatomi.nama}` : null],
    ['ICD-9-CM · Procedure', item.icd9cmCode],
  ];

  return (
    <ModalRadiologi eyebrow={item.kode} title="Kesiapan SATUSEHAT" onClose={onClose} lebar="max-w-lg">
      <div className="p-5 space-y-3.5 text-xs overflow-y-auto">
        {error ? (
          <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] text-rose-700">
            {error}
          </p>
        ) : !data ? (
          <p className="py-8 text-center text-slate-400">Memeriksa pemetaan...</p>
        ) : (
          <>
            <div className="flex items-center justify-between gap-3">
              <p className="font-bold text-[#0f3d56]">{item.nama}</p>
              <span className={data.status === 'siap' ? BADGE_AKTIF : BADGE_NONAKTIF}>{data.status === 'siap' ? 'Siap SATUSEHAT' : 'Perlu dilengkapi'}</span>
            </div>

            <div className="divide-y divide-slate-200/70 border border-slate-200/80 rounded-xl overflow-hidden">
              {baris.map(([k, v]) => (
                <div key={k} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <span className="text-[11px] text-slate-500">{k}</span>
                  <span className={`text-right font-semibold ${v ? 'text-[#0f3d56]' : 'text-amber-700'}`}>{v ?? 'Belum diisi'}</span>
                </div>
              ))}
            </div>

            {data.kendala.length === 0 ? (
              <p className="flex items-center gap-2 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-4 h-4" /> Pemetaan wajib sudah lengkap.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {data.kendala.map((k) => (
                  <li key={k} className="flex items-start gap-2 text-rose-700">
                    <XCircle className="w-4 h-4 shrink-0" /> {k}
                  </li>
                ))}
              </ul>
            )}
            {data.peringatan.length > 0 && (
              <ul className="space-y-1.5">
                {data.peringatan.map((k) => (
                  <li key={k} className="flex items-start gap-2 text-amber-700">
                    <AlertTriangle className="w-4 h-4 shrink-0" /> {k}
                  </li>
                ))}
              </ul>
            )}

            <div className="pt-3 border-t border-slate-100">
              <button type="button" onClick={() => setFhirOpen((v) => !v)} aria-expanded={fhirOpen} className="inline-flex items-center gap-1.5 font-semibold text-[#0f3d56] hover:text-[#008ba6] cursor-pointer">
                <ChevronRight className={`w-3.5 h-3.5 transition-transform ${fhirOpen ? 'rotate-90' : ''}`} />
                Template FHIR (ServiceRequest + ImagingStudy)
              </button>
              {fhirOpen && <pre className="mt-2 max-h-72 overflow-auto rounded-lg bg-slate-900 text-slate-100 text-[11px] leading-relaxed p-3">{JSON.stringify(data.fhir, null, 2)}</pre>}
              <p className="text-[11px] text-slate-400 mt-2">Nilai dalam &lt;…&gt; diisi saat order dibuat. Belum ada pengiriman otomatis.</p>
            </div>
          </>
        )}

        <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 font-semibold text-slate-600 cursor-pointer">
            Tutup
          </button>
          {bisaKelola && data && data.kendala.length + data.peringatan.length > 0 && (
            <button type="button" onClick={onEdit} className="px-4 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] text-white font-semibold cursor-pointer">
              Lengkapi Pemetaan
            </button>
          )}
        </div>
      </div>
    </ModalRadiologi>
  );
}
