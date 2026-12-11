'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileInput, FileOutput, Loader2, Save, X, Info } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import PatientPicker, { type PasienRingkas } from '@/features/pelayanan-pasien/administrasi/shared/PatientPicker';
import type { ArahRujukan, Rujukan, RujukanForm, RujukanFormErrors } from '@/types/domain/rujukan';
import { createRujukan } from '../slices/referralSlice';

const todayIso = () => new Date().toLocaleDateString('en-CA');
const REGEX_ICD10 = /^[A-Z][0-9]{2}(\.[0-9A-Z]{1,4})?$/;

const emptyForm = (arah: ArahRujukan): RujukanForm => ({
  arah,
  patientId: null,
  poliId: '',
  dokterId: '',
  faskesNama: '',
  faskesKode: '',
  faskesIhs: '',
  dokterEksternal: '',
  layananTujuan: '',
  nomorSuratAsal: '',
  tanggalRujukan: todayIso(),
  tanggalDiterima: arah === 'masuk' ? todayIso() : '',
  tanggalRencana: '',
  prioritas: 'routine',
  diagnosisKode: '',
  diagnosisNama: '',
  alasan: '',
  catatan: '',
  rujukanAsalId: null,
});

/** Validasi UX; backend tetap satu-satunya validator yang dipercaya. */
function validate(f: RujukanForm): RujukanFormErrors {
  const e: RujukanFormErrors = {};
  const keluar = f.arah === 'keluar';
  if (!f.patientId) e.patientId = 'Pilih pasien';
  if (!f.faskesNama.trim()) e.faskesNama = keluar ? 'Isi faskes tujuan' : 'Isi faskes pengirim';
  if (keluar && !f.dokterId) e.dokterId = 'Pilih dokter perujuk';
  if (keluar && !f.layananTujuan.trim()) e.layananTujuan = 'Isi layanan/spesialis tujuan';
  if (!keluar && !f.poliId) e.poliId = 'Pilih unit penerima';
  if (!f.tanggalRujukan) e.tanggalRujukan = 'Isi tanggal rujukan';
  if (!keluar && !f.tanggalDiterima) e.tanggalDiterima = 'Isi tanggal diterima';
  if (keluar && !f.diagnosisKode.trim()) e.diagnosisKode = 'Kode ICD-10 wajib untuk rujukan keluar';
  if (f.diagnosisKode.trim() && !REGEX_ICD10.test(f.diagnosisKode.trim().toUpperCase()))
    e.diagnosisKode = 'Format ICD-10 tidak valid (contoh: J18.9)';
  if (f.diagnosisKode.trim() && !f.diagnosisNama.trim()) e.diagnosisNama = 'Isi nama diagnosis';
  if (f.alasan.trim().length < 5) e.alasan = 'Alasan / ringkasan klinis minimal 5 karakter';
  return e;
}

export default function ModalRujukan({
  arah,
  asal,
  onClose,
  onSaved,
}: {
  arah: ArahRujukan;
  /** Diisi bila membuat rujukan balik */
  asal?: Rujukan | null;
  onClose: () => void;
  onSaved: (r: Rujukan) => void;
}) {
  const dispatch = useAppDispatch();
  const options = useAppSelector((s) => s.referral.options);

  const [form, setForm] = useState<RujukanForm>(() => {
    const f = emptyForm(arah);
    if (!asal) return f;
    // Rujukan balik: pasien, faskes, & diagnosis dari rujukan asal
    return {
      ...f,
      patientId: asal.pasien.id,
      rujukanAsalId: asal.id,
      faskesNama: asal.faskes.nama,
      faskesKode: asal.faskes.kode ?? '',
      faskesIhs: asal.faskes.ihs ?? '',
      poliId: asal.poli ? String(asal.poli.id) : '',
      diagnosisKode: asal.diagnosis?.kode ?? '',
      diagnosisNama: asal.diagnosis?.nama ?? '',
    };
  });
  const [pasien, setPasien] = useState<PasienRingkas | null>(
    asal ? { id: asal.pasien.id, namaLengkap: asal.pasien.nama, nomorRM: asal.pasien.nomorRM } : null,
  );
  const [errors, setErrors] = useState<RujukanFormErrors>({});
  const [saving, setSaving] = useState(false);

  const keluar = arah === 'keluar';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !saving && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [saving, onClose]);

  const dokterOptions = useMemo(
    () => (options?.dokter ?? []).filter((d) => !form.poliId || String(d.poliId) === form.poliId),
    [options, form.poliId],
  );

  const set = <K extends keyof RujukanForm>(k: K, v: RujukanForm[K]) => {
    setForm((f) => ({ ...f, [k]: v, ...(k === 'poliId' ? { dokterId: '' } : {}) }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length > 0) return;

    setSaving(true);
    try {
      const r = await dispatch(createRujukan(form)).unwrap();
      dispatch(
        showNotification({
          title: 'Rujukan Tersimpan',
          message: `${r.nomor} · ${r.pasien.nama}${r.isRujukanBalik ? ' (rujukan balik)' : ''}`,
          type: 'success',
        }),
      );
      onSaved(r);
    } catch (err) {
      const rej = err as { message?: string; fieldErrors?: RujukanFormErrors };
      if (rej?.fieldErrors) setErrors(rej.fieldErrors);
      dispatch(showNotification({ title: 'Gagal Menyimpan', message: rej?.message ?? 'Gagal menyimpan rujukan', type: 'error' }));
    } finally {
      setSaving(false);
    }
  };

  const title = asal ? 'Buat Rujukan Balik' : keluar ? 'Buat Rujukan Keluar' : 'Catat Rujukan Masuk';
  const Icon = keluar ? FileOutput : FileInput;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-3 sm:p-5"
      onMouseDown={(e) => e.target === e.currentTarget && !saving && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-rujukan-title"
        className="w-full max-w-4xl max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden"
      >
        <header className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950 text-cyan-700 flex items-center justify-center">
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <h2 id="modal-rujukan-title" className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {title}
              </h2>
              <p className="text-xs text-slate-500">
                {asal
                  ? `Menjawab ${asal.nomor} dari/ke ${asal.faskes.nama}.`
                  : keluar
                    ? 'Rujukan dari klinik ke faskes lain (dikirim ke SATUSEHAT sebagai ServiceRequest).'
                    : 'Catat surat rujukan dari faskes lain. Diterima otomatis saat pasien didaftarkan di unit penerima.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <form onSubmit={submit} noValidate className="flex-1 overflow-y-auto px-6 py-5 space-y-5 bg-slate-50/60 dark:bg-slate-950/40">
          <Section title="Pasien & Unit">
            <Field label="Pasien" required error={errors.patientId}>
              {asal ? (
                <div className="h-10 px-3 flex items-center rounded-lg border border-slate-200 bg-slate-50 text-xs">
                  <span className="font-semibold">{asal.pasien.nama}</span>
                  <span className="ml-2 text-slate-400 font-mono">{asal.pasien.nomorRM}</span>
                </div>
              ) : (
                <PatientPicker
                  value={pasien}
                  invalid={!!errors.patientId}
                  onChange={(p) => {
                    setPasien(p);
                    set('patientId', p?.id ?? null);
                  }}
                />
              )}
            </Field>
            <Field label={keluar ? 'Poli asal' : 'Unit penerima'} required={!keluar} error={errors.poliId}>
              <Select value={form.poliId} invalid={!!errors.poliId} onChange={(v) => set('poliId', v)}>
                <option value="">{keluar ? 'Opsional' : 'Pilih unit penerima'}</option>
                {(options?.poli ?? []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
              </Select>
            </Field>
            {keluar && (
              <Field label="Dokter perujuk" required error={errors.dokterId}>
                <Select value={form.dokterId} invalid={!!errors.dokterId} onChange={(v) => set('dokterId', v)}>
                  <option value="">Pilih dokter</option>
                  {dokterOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nama}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Prioritas" required>
              <Select value={form.prioritas} onChange={(v) => set('prioritas', v as RujukanForm['prioritas'])}>
                {(options?.prioritas ?? [{ value: 'routine', label: 'Biasa' }]).map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
          </Section>

          <Section title={keluar ? 'Faskes Tujuan' : 'Faskes Pengirim'}>
            <Field label="Nama fasilitas" required error={errors.faskesNama}>
              <Input value={form.faskesNama} maxLength={150} invalid={!!errors.faskesNama} onChange={(v) => set('faskesNama', v)} placeholder={keluar ? 'Contoh: RSUD Kota' : 'Contoh: Puskesmas Cibinong'} />
            </Field>
            <Field label="Kode faskes" error={errors.faskesKode} hint="Kode Kemenkes/BPJS (opsional)">
              <Input value={form.faskesKode} maxLength={20} invalid={!!errors.faskesKode} onChange={(v) => set('faskesKode', v)} />
            </Field>
            <Field label="ID SATUSEHAT faskes" error={errors.faskesIhs} hint="Organization ID; wajib untuk kirim rujukan keluar">
              <Input value={form.faskesIhs} maxLength={64} invalid={!!errors.faskesIhs} onChange={(v) => set('faskesIhs', v)} />
            </Field>
            <Field label={keluar ? 'Dokter/spesialis tujuan' : 'Dokter pengirim'} error={errors.dokterEksternal}>
              <Input value={form.dokterEksternal} maxLength={150} onChange={(v) => set('dokterEksternal', v)} placeholder="Jika tercantum" />
            </Field>
            <Field label="Layanan / spesialis tujuan" required={keluar} error={errors.layananTujuan}>
              <Input value={form.layananTujuan} maxLength={150} invalid={!!errors.layananTujuan} onChange={(v) => set('layananTujuan', v)} placeholder="Contoh: Spesialis Anak" />
            </Field>
            {!keluar && (
              <Field label="Nomor surat asal" error={errors.nomorSuratAsal}>
                <Input value={form.nomorSuratAsal} maxLength={60} onChange={(v) => set('nomorSuratAsal', v)} />
              </Field>
            )}
          </Section>

          <Section title="Tanggal">
            <Field label={keluar ? 'Tanggal rujukan' : 'Tanggal surat'} required error={errors.tanggalRujukan}>
              <Input type="date" value={form.tanggalRujukan} max={todayIso()} invalid={!!errors.tanggalRujukan} onChange={(v) => set('tanggalRujukan', v)} />
            </Field>
            {!keluar && (
              <Field label="Tanggal diterima" required error={errors.tanggalDiterima}>
                <Input type="date" value={form.tanggalDiterima} min={form.tanggalRujukan} max={todayIso()} invalid={!!errors.tanggalDiterima} onChange={(v) => set('tanggalDiterima', v)} />
              </Field>
            )}
            <Field label="Rencana tanggal layanan" error={errors.tanggalRencana}>
              <Input type="date" value={form.tanggalRencana} min={form.tanggalRujukan} onChange={(v) => set('tanggalRencana', v)} />
            </Field>
          </Section>

          <Section title="Klinis">
            <Field label="Kode ICD-10" required={keluar} error={errors.diagnosisKode}>
              <Input value={form.diagnosisKode} maxLength={10} invalid={!!errors.diagnosisKode} onChange={(v) => set('diagnosisKode', v.toUpperCase())} placeholder="Contoh: J18.9" />
            </Field>
            <Field label="Nama diagnosis" required={keluar || !!form.diagnosisKode} error={errors.diagnosisNama}>
              <Input value={form.diagnosisNama} maxLength={255} invalid={!!errors.diagnosisNama} onChange={(v) => set('diagnosisNama', v)} />
            </Field>
            <Field label={keluar ? 'Alasan rujukan / ringkasan klinis' : 'Alasan sesuai surat'} required error={errors.alasan} wide>
              <textarea
                rows={3}
                maxLength={1000}
                value={form.alasan}
                aria-invalid={!!errors.alasan}
                onChange={(e) => set('alasan', e.target.value)}
                className={`${inputClass(!!errors.alasan)} h-auto py-2 resize-y`}
              />
            </Field>
            <Field label="Catatan administratif" error={errors.catatan} wide>
              <textarea
                rows={2}
                maxLength={500}
                value={form.catatan}
                onChange={(e) => set('catatan', e.target.value)}
                className={`${inputClass(false)} h-auto py-2 resize-y`}
              />
            </Field>
          </Section>

          <p className="flex items-start gap-1.5 text-[11px] text-slate-500">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            Diagnosis memakai kode ICD-10 sesuai standar SATUSEHAT. Data pasien yang dikirim hanya melalui server.
          </p>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} disabled={saving} className="px-4 py-2 text-xs font-medium text-slate-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer">
              Batal
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-cyan-600 hover:bg-cyan-700 rounded-lg shadow-sm disabled:opacity-60 cursor-pointer">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Simpan
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

const inputClass = (invalid: boolean) =>
  `w-full h-10 px-3 text-xs rounded-lg border bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-100 outline-none focus:ring-4 ${
    invalid
      ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-500/10'
      : 'border-slate-200 dark:border-slate-700 focus:border-cyan-500 focus:ring-cyan-500/15'
  }`;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  required,
  error,
  hint,
  wide,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? 'md:col-span-2' : ''}`}>
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
        {label}
        {required && <span className="text-rose-500 ml-0.5">*</span>}
      </span>
      {children}
      {error ? (
        <p role="alert" className="text-[11px] text-rose-600">
          {error}
        </p>
      ) : (
        hint && <p className="text-[11px] text-slate-400">{hint}</p>
      )}
    </div>
  );
}

function Input({
  value,
  onChange,
  invalid = false,
  type = 'text',
  ...rest
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      aria-invalid={invalid}
      onChange={(e) => onChange(e.target.value)}
      className={inputClass(invalid)}
      {...rest}
    />
  );
}

function Select({
  value,
  onChange,
  invalid = false,
  children,
}: {
  value: string;
  onChange: (v: string) => void;
  invalid?: boolean;
  children: React.ReactNode;
}) {
  return (
    <select value={value} aria-invalid={invalid} onChange={(e) => onChange(e.target.value)} className={`${inputClass(invalid)} cursor-pointer`}>
      {children}
    </select>
  );
}
