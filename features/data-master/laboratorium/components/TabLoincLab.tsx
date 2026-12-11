'use client';

import React, { useEffect, useState } from 'react';
import { Loader2, RotateCcw } from 'lucide-react';
import type { PemeriksaanLab } from '@/types/domain/laboratorium';
import {
  fetchPemeriksaanLab,
  pesanError,
  ubahStatusLoincLab,
} from '../services/laboratoriumApi';
import { PaginasiLab, theadClass, tombolKecilClass, type Notice } from './tampilanLab';

/** Tab Pemetaan LOINC: kode LOINC per item + validasi lokal (SATUSEHAT ServiceRequest/Observation.code). */
export default function TabLoincLab({
  bisaKelola,
  onNotice,
  onBerubah,
}: {
  bisaKelola: boolean;
  onNotice: (n: Notice) => void;
  onBerubah: () => void;
}) {
  const [items, setItems] = useState<PemeriksaanLab[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let batal = false;
    const t = setTimeout(() => {
      setLoading(true);
      fetchPemeriksaanLab({ q: '', status: '', kategori: '', loinc: '', page, limit: pageSize })
        .then((res) => {
          if (batal) return;
          setItems(res.data);
          setTotal(res.meta.totalData);
          setTotalPages(Math.max(1, res.meta.lastPage));
          setLoadError(null);
          if (page > res.meta.lastPage && res.meta.lastPage >= 1) setPage(res.meta.lastPage);
        })
        .catch((e) => !batal && setLoadError(pesanError(e, 'Gagal memuat pemetaan LOINC.')))
        .finally(() => !batal && setLoading(false));
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [page, pageSize, reloadKey]);

  const toggle = async (item: PemeriksaanLab) => {
    if (busyId) return;
    setBusyId(item.id);
    try {
      const res = await ubahStatusLoincLab(
        item.id,
        item.loinc.status === 'perlu_ditinjau' ? 'terpetakan_lokal' : 'perlu_ditinjau',
      );
      setItems((prev) => prev.map((d) => (d.id === item.id ? res.data : d)));
      onNotice({ type: 'success', text: res.message });
      onBerubah();
    } catch (e) {
      onNotice({ type: 'error', text: pesanError(e) });
    } finally {
      setBusyId(null);
    }
  };

  const colSpan = bisaKelola ? 6 : 5;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[780px]">
          <thead className={theadClass}>
            <tr>
              <th className="pl-6 pr-3 py-3.5">Kode internal</th>
              <th className="px-3 py-3.5">Nama pemeriksaan</th>
              <th className="px-3 py-3.5">Kode LOINC</th>
              <th className="px-3 py-3.5">Terminologi LOINC</th>
              <th className={`${bisaKelola ? 'px-3' : 'pl-3 pr-6'} py-3.5`}>Status pemetaan</th>
              {bisaKelola && <th className="pl-3 pr-6 py-3.5 text-right">Aksi</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/70 text-xs">
            {loadError || items.length === 0 ? (
              <tr>
                <td colSpan={colSpan} className="py-12 px-6 text-center text-slate-400">
                  {loadError ? (
                    <>
                      <p className="text-rose-600 font-semibold">{loadError}</p>
                      <button
                        type="button"
                        onClick={() => setReloadKey((k) => k + 1)}
                        className={`${tombolKecilClass} mt-2 inline-flex items-center gap-1`}
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                        <span>Coba lagi</span>
                      </button>
                    </>
                  ) : loading ? (
                    'Memuat…'
                  ) : (
                    'Belum ada item pemeriksaan.'
                  )}
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="pl-6 pr-3 py-4 font-mono font-extrabold text-[#008ba6] whitespace-nowrap">
                    {item.kode}
                  </td>
                  <td className="px-3 py-4 font-bold text-[#0f3d56]">{item.nama}</td>
                  <td className="px-3 py-4 font-mono font-semibold text-slate-700 whitespace-nowrap">
                    {item.loinc.code || 'Belum diisi'}
                  </td>
                  <td className="px-3 py-4 text-slate-500">{item.loinc.display || '-'}</td>
                  <td className={`${bisaKelola ? 'px-3' : 'pl-3 pr-6'} py-4 whitespace-nowrap`}>
                    {item.loinc.status === 'perlu_ditinjau' ? (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-semibold text-amber-700">
                        Perlu ditinjau
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                        Terpetakan lokal
                      </span>
                    )}
                  </td>
                  {bisaKelola && (
                    <td className="pl-3 pr-6 py-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => toggle(item)}
                        disabled={busyId === item.id || (item.loinc.status === 'perlu_ditinjau' && !item.loinc.code)}
                        title={!item.loinc.code ? 'Isi kode LOINC lewat Ubah item terlebih dahulu' : undefined}
                        className={`${tombolKecilClass} inline-flex items-center gap-1`}
                      >
                        {busyId === item.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        {item.loinc.status === 'perlu_ditinjau' ? 'Validasi Lokal' : 'Tandai Tinjau'}
                      </button>
                    </td>
                  )}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <PaginasiLab
        id="per-halaman-loinc"
        page={Math.min(page, totalPages)}
        totalPages={totalPages}
        pageSize={pageSize}
        total={total}
        onPage={setPage}
        onPageSize={(n) => {
          setPageSize(n);
          setPage(1);
        }}
      />
    </>
  );
}
