'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Loader2, Plus, Clock, Info } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import PatientPicker, { type PasienRingkas } from '@/features/pelayanan-pasien/administrasi/shared/PatientPicker';
import type { JadwalForm, JadwalFormErrors, SlotJadwal } from '@/types/domain/jadwalKunjungan';
import {
  createJadwal,
  fetchSlots,
  resetJadwalForm,
  setJadwalErrors,
  setJadwalField,
} from '../slices/appointmentSlice';

const todayIso = () => new Date().toLocaleDateString('en-CA');
const addDaysIso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
};

function validate(form: JadwalForm): JadwalFormErrors {
  const e: JadwalFormErrors = {};
  if (!form.patientId) e.patientId = 'Pilih pasien';
  if (!form.poliId) e.poliId = 'Pilih poli';
  if (!form.dokterId) e.dokterId = 'Pilih dokter';
  if (!form.jenis) e.jenis = 'Pilih jenis kunjungan';
  if (!form.tanggal) e.tanggal = 'Pilih tanggal';
  if (!form.jamMulai) e.jamMulai = 'Pilih slot waktu';
  return e;
}

export const CreateVisitScheduleSection = ({ onSaved }: { onSaved?: () => void }) => {
  const dispatch = useAppDispatch();
  const { options, optionsError, form, errors, slots, slotsLoading, slotsError, saving } = useAppSelector(
    (s) => s.appointment,
  );

  // Nama & No. RM pasien terpilih hanya disimpan di memori komponen.
  const [pasien, setPasien] = useState<PasienRingkas | null>(null);

  const dokterOptions = useMemo(
    () => (options?.dokter ?? []).filter((d) => String(d.poliId) === form.poliId),
    [options, form.poliId],
  );
  const lokasiOptions = useMemo(
    () => (options?.lokasi ?? []).filter((l) => l.poliId == null || String(l.poliId) === form.poliId),
    [options, form.poliId],
  );

  // Muat slot saat dokter & tanggal lengkap
  useEffect(() => {
    if (form.dokterId && form.tanggal) {
      dispatch(fetchSlots({ dokterId: form.dokterId, tanggal: form.tanggal }));
    }
  }, [dispatch, form.dokterId, form.tanggal]);

  const set = <K extends keyof JadwalForm>(field: K, value: JadwalForm[K]) =>
    dispatch(setJadwalField({ field, value }));

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = validate(form);
    dispatch(setJadwalErrors(v));
    if (Object.keys(v).length > 0) return;

    try {
      const jadwal = await dispatch(createJadwal(form)).unwrap();
      dispatch(
        showNotification({
          title: 'Jadwal Tersimpan',
          message: `${jadwal.pasien.nama} dijadwalkan ${formatTanggal(jadwal.tanggal)} pukul ${jadwal.jamMulai} (${jadwal.kode}).`,
          type: 'success',
        }),
      );
      dispatch(resetJadwalForm());
      setPasien(null);
      onSaved?.();
    } catch (err) {
      const message = (err as { message?: string })?.message ?? 'Gagal menyimpan jadwal';
      dispatch(showNotification({ title: 'Gagal Menyimpan', message, type: 'error' }));
      // Slot mungkin baru diambil orang lain: muat ulang.
      if (form.dokterId && form.tanggal) dispatch(fetchSlots({ dokterId: form.dokterId, tanggal: form.tanggal }));
    }
  };

  const horizon = options?.horizonHari ?? 365;

  return (
    <section className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-5">
      <div className="flex items-center gap-2">
        <div className="p-1.5 bg-cyan-50 dark:bg-cyan-950 text-cyan-600 rounded-lg">
          <CalendarPlus className="w-4 h-4" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-slate-800 dark:text-slate-100">Buat Jadwal Kunjungan</h2>
          <p className="text-xs text-slate-500">Slot diambil dari jadwal praktik dokter di master SDMK.</p>
        </div>
      </div>

      {optionsError && (
        <p role="alert" className="text-xs text-rose-600">
          {optionsError}
        </p>
      )}

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-start">
          <Field label="Pasien" required error={errors.patientId} className="xl:col-span-1">
            <PatientPicker
              value={pasien}
              invalid={!!errors.patientId}
              onChange={(p) => {
                setPasien(p);
                set('patientId', p?.id ?? null);
              }}
            />
          </Field>

          <Field label="Poli" required error={errors.poliId}>
            <Select value={form.poliId} invalid={!!errors.poliId} onChange={(v) => set('poliId', v)}>
              <option value="">Pilih poli</option>
              {(options?.poli ?? []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Dokter" required error={errors.dokterId}>
            <Select
              value={form.dokterId}
              invalid={!!errors.dokterId}
              disabled={!form.poliId}
              onChange={(v) => set('dokterId', v)}
            >
              <option value="">{form.poliId ? 'Pilih dokter' : 'Pilih poli dahulu'}</option>
              {dokterOptions.map((d) => (
                <option key={d.id} value={d.id} disabled={!d.punyaJadwal}>
                  {d.nama}
                  {d.punyaJadwal ? '' : ' (belum ada jadwal praktik)'}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Jenis Kunjungan" required error={errors.jenis}>
            <Select
              value={form.jenis}
              invalid={!!errors.jenis}
              onChange={(v) => set('jenis', v as JadwalForm['jenis'])}
            >
              {(options?.jenis ?? []).map((j) => (
                <option key={j.value} value={j.value}>
                  {j.label}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Tanggal" required error={errors.tanggal}>
            <input
              type="date"
              value={form.tanggal}
              min={todayIso()}
              max={addDaysIso(horizon)}
              aria-invalid={!!errors.tanggal}
              onChange={(e) => set('tanggal', e.target.value)}
              className={inputClass(!!errors.tanggal)}
            />
          </Field>

          <Field label="Lokasi Pelayanan" error={errors.lokasiId}>
            <Select
              value={form.lokasiId}
              disabled={!form.poliId}
              onChange={(v) => set('lokasiId', v)}
            >
              <option value="">Opsional</option>
              {lokasiOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.nama}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {/* Slot waktu (FHIR Slot) */}
        <Field label="Slot Waktu" required error={errors.jamMulai}>
          <SlotPicker
            ready={Boolean(form.dokterId && form.tanggal)}
            loading={slotsLoading}
            error={slotsError}
            slots={slots?.slots ?? []}
            jadwal={slots?.jadwal ?? null}
            hari={slots?.hari}
            terisi={slots?.terisi ?? 0}
            value={form.jamMulai}
            onChange={(v) => set('jamMulai', v)}
          />
        </Field>

        <Field label="Catatan" error={errors.catatan}>
          <textarea
            rows={2}
            maxLength={255}
            value={form.catatan}
            onChange={(e) => set('catatan', e.target.value)}
            placeholder="Contoh: kontrol 1 minggu pasca tindakan"
            className={`${inputClass(false)} h-auto py-2 resize-none`}
          />
        </Field>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={() => {
              dispatch(resetJadwalForm());
              setPasien(null);
            }}
            className="px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            Kosongkan
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 rounded-lg shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Simpan Jadwal
          </button>
        </div>
      </form>
    </section>
  );
};

// ----------------------------------------------------------------------
// Pilihan slot
// ----------------------------------------------------------------------
function SlotPicker({
  ready,
  loading,
  error,
  slots,
  jadwal,
  hari,
  terisi,
  value,
  onChange,
}: {
  ready: boolean;
  loading: boolean;
  error: string | null;
  slots: SlotJadwal[];
  jadwal: { jamMulai: string; jamSelesai: string; durasi: number; kuota: number | null } | null;
  hari?: string;
  terisi: number;
  value: string;
  onChange: (v: string) => void;
}) {
  const box = 'rounded-lg border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-500';

  if (!ready) return <div className={box}>Pilih dokter dan tanggal untuk melihat slot yang tersedia.</div>;
  if (loading)
    return (
      <div className={`${box} flex items-center gap-2`}>
        <Loader2 className="w-4 h-4 animate-spin text-cyan-600" /> Memuat slot…
      </div>
    );
  if (error) return <div className={`${box} text-rose-600`}>{error}</div>;
  if (!jadwal)
    return <div className={box}>Dokter tidak praktik pada hari {hari ?? 'tersebut'}. Pilih tanggal lain.</div>;

  const free = slots.filter((s) => s.status === 'free').length;

  return (
    <div className="space-y-2">
      <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Clock className="w-3.5 h-3.5" /> {hari}, {jadwal.jamMulai}–{jadwal.jamSelesai}
        </span>
        <span>{jadwal.durasi} menit/slot</span>
        {jadwal.kuota != null && (
          <span>
            Kuota {terisi}/{jadwal.kuota}
          </span>
        )}
        <span className="font-medium text-emerald-600">{free} slot tersedia</span>
      </p>
      {slots.length === 0 ? (
        <div className={box}>Tidak ada slot pada jam praktik ini.</div>
      ) : (
        <div role="radiogroup" aria-label="Slot waktu" className="flex flex-wrap gap-2">
          {slots.map((s) => {
            const selected = value === s.jamMulai;
            const free = s.status === 'free';
            return (
              <button
                key={s.jamMulai}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!free}
                title={s.status === 'busy' ? 'Sudah dipesan' : !free ? 'Tidak tersedia' : undefined}
                onClick={() => onChange(s.jamMulai)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
                  selected
                    ? 'bg-cyan-600 border-cyan-600 text-white'
                    : free
                      ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-cyan-400 cursor-pointer'
                      : s.status === 'busy'
                        ? 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-800 text-slate-300 line-through cursor-not-allowed'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-100 dark:border-slate-800 text-slate-300 cursor-not-allowed'
                }`}
              >
                {s.jamMulai}
              </button>
            );
          })}
        </div>
      )}
      <p className="flex items-center gap-1 text-[11px] text-slate-400">
        <Info className="w-3.5 h-3.5" /> Coret = sudah dipesan; abu-abu = waktu lewat atau kuota penuh.
      </p>
    </div>
  );
}

// ----------------------------------------------------------------------
// Kontrol kecil
// ----------------------------------------------------------------------
const inputClass = (invalid: boolean) =>
  `w-full h-10 px-3 text-xs rounded-lg border bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 outline-none focus:ring-4 disabled:bg-slate-50 dark:disabled:bg-slate-800 disabled:text-slate-400 disabled:cursor-not-allowed ${
    invalid
      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/10'
      : 'border-slate-200 dark:border-slate-700 focus:border-cyan-500 focus:ring-cyan-500/15'
  }`;

function Field({
  label,
  required,
  error,
  className = '',
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </span>
      {children}
      {error && (
        <p role="alert" className="text-[11px] text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Select({
  value,
  onChange,
  invalid = false,
  disabled,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <select
      value={value}
      disabled={disabled}
      aria-invalid={invalid}
      onChange={(e) => onChange(e.target.value)}
      className={`${inputClass(invalid)} cursor-pointer`}
    >
      {children}
    </select>
  );
}

export function formatTanggal(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}
