/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ArrowRight, Info, Loader2, Lock, RefreshCw, UserPen } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import {
  fetchWilayah,
  loadForEdit,
  resetForm,
  setErrors,
} from '../slices/registrationSlice';
import { fetchPatientDetail, fetchPatientSummary, updatePatient } from '../slices/patientSlice';
import { validatePendaftaran } from '../utils/pendaftaranHelpers';
import PasienForm, { focusFirstError } from './PasienForm';

interface EditPatientModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** ID pasien yang diubah */
  patientId: number | null;
  /** false = sembunyikan "Simpan & Daftarkan Berobat" (mis. di Master Data Pasien). Default true. */
  showDaftarBerobat?: boolean;
  /** Dipanggil setelah perubahan tersimpan. */
  onSaved?: () => void;
}

type SubmitMode = 'simpan' | 'berobat';

export default function EditPatientModal({ isOpen, onClose, patientId, showDaftarBerobat = true, onSaved }: EditPatientModalProps) {
  const dispatch = useAppDispatch();
  const { data: detail, loading, error } = useAppSelector((state) => state.patient.detail);
  const form = useAppSelector((state) => state.registration.form);
  const nikStatus = useAppSelector((state) => state.registration.nikStatus);
  const saving = useAppSelector((state) => state.registration.saving);
  const formReady = useAppSelector(
    (state) => state.registration.mode === 'edit' && state.registration.editingId === patientId,
  );

  const [submitMode, setSubmitMode] = useState<SubmitMode | null>(null);

  // Saat dibuka: ambil data lengkap -> isi form -> muat opsi wilayah sesuai alamat pasien
  useEffect(() => {
    if (!isOpen || patientId == null) return;

    let cancelled = false;
    (async () => {
      try {
        const data = await dispatch(fetchPatientDetail(patientId)).unwrap();
        if (cancelled) return;

        dispatch(loadForEdit(data));
        if (data.provinsi)
          dispatch(fetchWilayah({ level: 'kabupaten', parentKode: data.provinsi }));
        if (data.kabupatenKota)
          dispatch(fetchWilayah({ level: 'kecamatan', parentKode: data.kabupatenKota }));
        if (data.kecamatan)
          dispatch(fetchWilayah({ level: 'desa', parentKode: data.kecamatan }));
      } catch {
        // pesan error ditampilkan lewat state.patient.detail.error
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isOpen, patientId, dispatch]);

  const handleClose = () => {
    if (saving) return;
    dispatch(resetForm());
    onClose();
  };

  // Tutup dengan tombol Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) {
        dispatch(resetForm());
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, saving, dispatch, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (mode: SubmitMode) => {
    if (patientId == null) return;

    const validation = validatePendaftaran(form, { nikTerdaftar: nikStatus === 'exists' });
    dispatch(setErrors(validation));

    if (Object.keys(validation).length > 0) {
      dispatch(
        showNotification({
          title: 'Data Belum Lengkap',
          message: 'Periksa kembali kolom yang ditandai merah.',
          type: 'error',
        }),
      );
      focusFirstError();
      return;
    }

    setSubmitMode(mode);
    try {
      const updated = await dispatch(updatePatient({ id: patientId, data: form })).unwrap();

      dispatch(
        showNotification({
          title: 'Perubahan Tersimpan',
          message: `Data ${updated.namaLengkap} (${updated.nomorRM}) berhasil diperbarui.`,
          type: 'success',
        }),
      );

      // Segarkan baris di hasil pencarian & panel Data Pasien.
      // "Simpan & Daftarkan Berobat" -> pasien ini dijadikan pasien terpilih.
      dispatch(fetchPatientSummary({ id: patientId, select: mode === 'berobat' }));
      onSaved?.();

      dispatch(resetForm());
      onClose();
    } catch (err: any) {
      dispatch(
        showNotification({
          title: 'Gagal Menyimpan',
          message: typeof err?.message === 'string' ? err.message : 'Terjadi kesalahan sistem.',
          type: 'error',
        }),
      );
      focusFirstError();
    } finally {
      setSubmitMode(null);
    }
  };

  const retry = () => patientId != null && dispatch(fetchPatientDetail(patientId));

  const ihs = detail?.satuSehat?.ihsNumber;

  // Dirender ke <body> lewat portal: panel kanan halaman memakai `sticky` (stacking context
  // sendiri), sehingga tanpa portal backdrop modal tertutup topbar & sidebar.
  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm font-sans p-4"
      onMouseDown={(e) => e.target === e.currentTarget && handleClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-pasien-title"
        className="bg-white dark:bg-slate-900 w-full max-w-4xl rounded-2xl shadow-2xl ring-1 ring-slate-900/5 flex flex-col max-h-[92vh] overflow-hidden"
      >
        {/* --- HEADER --- */}
        <header className="px-6 pt-5 pb-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                <UserPen size={20} />
              </div>
              <div>
                <h2 id="edit-pasien-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Ubah Data Pasien
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Sesuaikan dengan dokumen identitas resmi pasien.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              aria-label="Tutup"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <X size={18} />
            </button>
          </div>

          {/* Identitas tetap (tidak bisa diubah) */}
          {detail && formReady && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 px-4 py-2.5 text-xs">
              <span className="font-semibold text-slate-800 dark:text-slate-100">{detail.namaLengkap}</span>
              <LockedItem label="No. RM" value={detail.nomorRM} />
              <LockedItem label="IHS" value={ihs || 'Belum terhubung'} />
              <span className="ml-auto inline-flex items-center gap-1 text-slate-400">
                <Lock size={12} /> Tidak dapat diubah
              </span>
            </div>
          )}
        </header>

        {/* --- KONTEN FORM --- */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-6 py-5 bg-slate-50/60 dark:bg-slate-950/40">
          {error ? (
            <div role="alert" className="py-16 text-center text-sm text-rose-600">
              <p>{error}</p>
              <button
                type="button"
                onClick={retry}
                className="mt-3 inline-flex items-center gap-1.5 px-4 py-2 border border-slate-200 rounded-lg text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw size={14} /> Coba Lagi
              </button>
            </div>
          ) : loading || !formReady ? (
            <FormSkeleton />
          ) : (
            <PasienForm mode="edit" nikTerverifikasi={detail?.nikTerverifikasi} />
          )}
        </div>

        {/* --- FOOTER --- */}
        <footer className="px-6 py-4 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <p className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <Info size={14} className="text-cyan-600 shrink-0" />
            Perubahan NIK perlu diverifikasi ulang sebelum sinkron ke SATUSEHAT.
          </p>

          <div className="flex items-center gap-2 justify-end">
            <button
              type="button"
              onClick={handleClose}
              disabled={saving}
              className="px-4 py-2 rounded-lg text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => handleSubmit('simpan')}
              disabled={saving || !formReady}
              className="px-4 py-2 rounded-lg text-sm font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors disabled:opacity-60 flex items-center gap-2 cursor-pointer"
            >
              {submitMode === 'simpan' && <Loader2 size={14} className="animate-spin" />}
              Simpan
            </button>
{showDaftarBerobat && (
            <button
              type="button"
              onClick={() => handleSubmit('berobat')}
              disabled={saving || !formReady}
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-cyan-600 text-white hover:bg-cyan-700 shadow-sm transition-colors disabled:opacity-60 flex items-center gap-2 cursor-pointer"
            >
              Simpan & Daftarkan Berobat
              {submitMode === 'berobat' ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <ArrowRight size={14} />
              )}
            </button>
            )}
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
}

function LockedItem({ label, value }: { label: string; value: string }) {
  return (
    <span className="text-slate-500 dark:text-slate-400">
      {label} <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">{value}</span>
    </span>
  );
}

function FormSkeleton() {
  return (
    <div aria-busy="true" aria-label="Memuat data pasien" className="space-y-4 animate-pulse">
      {[4, 3, 2].map((n, i) => (
        <div key={i} className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5">
          <div className="h-4 w-40 rounded bg-slate-200 dark:bg-slate-700" />
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: n }).map((_, j) => (
              <div key={j} className="space-y-2">
                <div className="h-3 w-24 rounded bg-slate-100 dark:bg-slate-800" />
                <div className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
