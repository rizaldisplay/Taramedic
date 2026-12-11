'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Lock, X } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import type { PaginationMeta, PatientListItem, PatientSummaryCounts } from '@/types/domain/pasien';
import DetailPasienModal from '@/features/pelayanan-pasien/administrasi/pendaftaran-rajal/components/DetailPasienModal';
import EditPasienModal from '@/features/pelayanan-pasien/administrasi/pendaftaran-rajal/components/EditPasienModal';
import RegistrasiPasienModal from '@/features/pelayanan-pasien/administrasi/pendaftaran-rajal/components/RegistrasiPasienModal';
import { FILTER_AWAL, type FilterMasterPasien, fetchDaftarPasien, isForbidden, pesanError } from '../services/masterPasienApi';
import { Header } from './Header';
import KartuRingkasan from './KartuRingkasan';
import FilterPasien from './FilterPasien';
import TabelPasien from './TabelPasien';
import PanelSatuSehat from './PanelSatuSehat';
import StatusPasienModal from './StatusPasienModal';
import { CARD, bisaKelola as cekBisaKelola } from './meta';

type Notice = { type: 'success' | 'error'; text: string };

/** Master Data Pasien: daftar, filter, kesiapan SATUSEHAT, ubah data, dan aktif/nonaktif. */
export default function MasterPasien() {
  const roles = useAppSelector((s) => s.auth.user?.roles);
  const bisaKelola = cekBisaKelola(roles);

  const [filter, setFilter] = useState<FilterMasterPasien>(FILTER_AWAL);
  const [keyword, setKeyword] = useState('');
  const [rows, setRows] = useState<PatientListItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | null>(null);
  const [ringkasan, setRingkasan] = useState<PatientSummaryCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [detailId, setDetailId] = useState<number | null>(null);
  const [editId, setEditId] = useState<number | null>(null);
  const [tambahOpen, setTambahOpen] = useState(false);
  const [satuSehat, setSatuSehat] = useState<PatientListItem | null>(null);
  const [statusTarget, setStatusTarget] = useState<PatientListItem | null>(null);

  const ubahFilter = useCallback((patch: Partial<FilterMasterPasien>) => setFilter((f) => ({ ...f, ...patch, page: patch.page ?? 1 })), []);
  const muatUlang = useCallback(() => setReloadKey((k) => k + 1), []);

  // Kata kunci dikirim setelah pengguna berhenti mengetik.
  useEffect(() => {
    const t = setTimeout(() => setFilter((f) => (f.query === keyword ? f : { ...f, query: keyword, page: 1 })), 350);
    return () => clearTimeout(t);
  }, [keyword]);

  useEffect(() => {
    let batal = false;
    const t = setTimeout(() => {
      setLoading(true);
      fetchDaftarPasien(filter)
        .then((res) => {
          if (batal) return;
          setRows(res.data);
          setMeta(res.meta);
          setRingkasan(res.ringkasan);
        })
        .catch((e) => {
          if (batal) return;
          if (isForbidden(e)) setForbidden(true);
          else setNotice({ type: 'error', text: pesanError(e, 'Gagal memuat data pasien.') });
        })
        .finally(() => !batal && setLoading(false));
    }, 0);
    return () => {
      batal = true;
      clearTimeout(t);
    };
  }, [filter, reloadKey]);

  const bukaEdit = (p: PatientListItem) => {
    setSatuSehat(null);
    setEditId(p.id);
  };

  if (forbidden) {
    return (
      <div className={`${CARD} p-10 flex flex-col items-center text-center`}>
        <Lock className="w-8 h-8 text-slate-400 mb-3" />
        <p className="text-sm font-bold text-[#0f3d56] dark:text-slate-100">Anda tidak memiliki akses ke master data pasien</p>
        <p className="text-xs text-slate-400 mt-1">Data pasien hanya dapat dibuka oleh admin, dokter, dan perawat.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <Header bisaTambah={bisaKelola} onTambah={() => setTambahOpen(true)} />
      <KartuRingkasan ringkasan={ringkasan} />

      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
            notice.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300'
              : 'bg-[#f0f9fb] border-cyan-200 text-[#007b94] dark:bg-cyan-950/40 dark:border-cyan-800 dark:text-cyan-300'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {notice.type === 'success' && <CheckCircle2 className="w-4 h-4" />}
            {notice.text}
          </span>
          <button type="button" aria-label="Tutup pesan" onClick={() => setNotice(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <section className={`${CARD} p-4 sm:p-5 flex flex-col gap-4`}>
        <FilterPasien
          filter={filter}
          keyword={keyword}
          onKeyword={setKeyword}
          onChange={ubahFilter}
          onReset={() => {
            setKeyword('');
            setFilter(FILTER_AWAL);
          }}
        />
        <TabelPasien
          rows={rows}
          loading={loading}
          bisaKelola={bisaKelola}
          onDetail={(p) => setDetailId(p.id)}
          onSatuSehat={setSatuSehat}
          onEdit={bukaEdit}
          onStatus={setStatusTarget}
        />
        {meta && meta.totalData > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="flex items-center gap-2">
              <span>Tampilkan</span>
              <select
                aria-label="Jumlah per halaman"
                value={filter.limit}
                onChange={(e) => ubahFilter({ limit: Number(e.target.value) })}
                className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 cursor-pointer"
              >
                {[10, 25, 50].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
              <span>
                dari {meta.totalData.toLocaleString('id-ID')} pasien
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Halaman sebelumnya"
                disabled={meta.currentPage <= 1 || loading}
                onClick={() => ubahFilter({ page: meta.currentPage - 1 })}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {meta.currentPage} / {meta.lastPage}
              </span>
              <button
                type="button"
                aria-label="Halaman berikutnya"
                disabled={meta.currentPage >= meta.lastPage || loading}
                onClick={() => ubahFilter({ page: meta.currentPage + 1 })}
                className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 flex items-center justify-center disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      <DetailPasienModal isOpen={detailId !== null} onClose={() => setDetailId(null)} patientId={detailId} />
      <EditPasienModal isOpen={editId !== null} onClose={() => setEditId(null)} patientId={editId} showDaftarBerobat={false} onSaved={muatUlang} />
      <RegistrasiPasienModal
        isOpen={tambahOpen}
        onClose={() => {
          setTambahOpen(false);
          muatUlang();
        }}
        showDaftarBerobat={false}
        onSaved={(p) => {
          setNotice({ type: 'success', text: `Pasien ${p.namaLengkap} berhasil ditambahkan.` });
          muatUlang();
        }}
      />
      {satuSehat && <PanelSatuSehat key={satuSehat.id} pasien={satuSehat} bisaKelola={bisaKelola} onClose={() => setSatuSehat(null)} onEdit={bukaEdit} />}
      {statusTarget && (
        <StatusPasienModal
          key={statusTarget.id}
          pasien={statusTarget}
          onClose={() => setStatusTarget(null)}
          onDone={(updated, message) => {
            setStatusTarget(null);
            setRows((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
            setNotice({ type: 'success', text: message });
            muatUlang();
          }}
        />
      )}
    </div>
  );
}
