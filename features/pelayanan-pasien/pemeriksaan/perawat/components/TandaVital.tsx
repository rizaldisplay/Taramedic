'use client';

import React, { useMemo, useState, ChangeEvent } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Droplets,
  Heart,
  Lock,
  Ruler,
  Scale,
  Sparkles,
  Thermometer,
  Wind,
} from 'lucide-react';

export interface VitalSignsData {
  systolic: string;
  diastolic: string;
  heartRate: string;
  respiratoryRate: string;
  temperature: string;
  spo2: string;
  weightKg: string;
  heightCm: string;
}

export interface TandaVitalProps {
  initialData?: VitalSignsData;
  readOnly?: boolean;
  readOnlyTitle?: string;
  readOnlyDescription?: string;
  onChange?: (data: VitalSignsData) => void;
}

const DEFAULT_VITALS: VitalSignsData = {
  systolic: '130',
  diastolic: '60',
  heartRate: '80',
  respiratoryRate: '90',
  temperature: '38',
  spo2: '28',
  weightKg: '62',
  heightCm: '165',
};

export default function TandaVital({
  initialData = DEFAULT_VITALS,
  readOnly = true,
  readOnlyTitle = 'Assessment Perawat Read-Only',
  readOnlyDescription = 'Data sudah dikirim ke dokter. Status saat ini: Sedang Diperiksa Dokter.',
  onChange,
}: TandaVitalProps) {
  const [vitals, setVitals] = useState<VitalSignsData>(initialData);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (readOnly) return;
    const { name, value } = e.target;
    setVitals((prev) => {
      const next = { ...prev, [name]: value };
      onChange?.(next);
      return next;
    });
  };

  const outOfRangeWarnings = useMemo(() => {
    const warnings: string[] = [];
    const sys = Number(vitals.systolic);
    const rr = Number(vitals.respiratoryRate);
    const temp = Number(vitals.temperature);
    const spo2 = Number(vitals.spo2);

    if (vitals.systolic !== '' && !Number.isNaN(sys) && (sys < 90 || sys > 120)) {
      warnings.push(
        `TD sistolik ${vitals.systolic} mmHg di luar rentang rujukan dewasa 90–120. Pertimbangkan kondisi klinis dan SOP.`,
      );
    }
    if (
      vitals.respiratoryRate !== '' &&
      !Number.isNaN(rr) &&
      (rr < 12 || rr > 20)
    ) {
      warnings.push(
        `Respirasi ${vitals.respiratoryRate} x/menit di luar rentang rujukan dewasa 12–20. Pertimbangkan kondisi klinis dan SOP.`,
      );
    }
    if (
      vitals.temperature !== '' &&
      !Number.isNaN(temp) &&
      (temp < 36.5 || temp > 37.5)
    ) {
      warnings.push(
        `Suhu ${vitals.temperature} °C di luar rentang rujukan dewasa 36.5–37.5. Pertimbangkan kondisi klinis dan SOP.`,
      );
    }
    if (
      vitals.spo2 !== '' &&
      !Number.isNaN(spo2) &&
      (spo2 < 95 || spo2 > 100)
    ) {
      warnings.push(
        `SpO₂ ${vitals.spo2} % di luar rentang rujukan dewasa 95–100. Pertimbangkan kondisi klinis dan SOP.`,
      );
    }

    return warnings;
  }, [
    vitals.systolic,
    vitals.respiratoryRate,
    vitals.temperature,
    vitals.spo2,
  ]);

  const imtValue = useMemo(() => {
    const weight = Number(vitals.weightKg);
    const heightMeters = Number(vitals.heightCm) / 100;
    if (!weight || !heightMeters || heightMeters <= 0) return '-';
    const bmi = weight / (heightMeters * heightMeters);
    return bmi.toFixed(1);
  }, [vitals.weightKg, vitals.heightCm]);

  const inputSurfaceClass = readOnly
    ? 'bg-slate-50/80 border-slate-200/80 text-[#0f3d56] cursor-default'
    : 'bg-white border-slate-200 text-[#0f3d56] focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15';

  return (
    <div className="w-full font-sans text-slate-700 space-y-3">
      {/* =====================================================================
          1. BANNER STATUS READ-ONLY DI ATAS KARTU TANDA VITAL & ANTROPOMETRI
         ===================================================================== */}
      {readOnly && (
        <div className="rounded-xl border border-[#c7e3f4] bg-[#f4fafe] px-4 py-3 flex items-start gap-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <Lock className="w-4 h-4 text-[#0077b6] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[#0f3d56] leading-snug">
              {readOnlyTitle}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
              {readOnlyDescription}
            </p>
          </div>
        </div>
      )}

      {/* =====================================================================
          2. KARTU UTAMA: TANDA VITAL & ANTROPOMETRI
         ===================================================================== */}
      <section className="bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.02)] overflow-hidden">
        {/* Header Bagian */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-[#008ba6] shrink-0" />
            <h2 className="text-xs font-extrabold text-[#0f3d56] tracking-tight">
              Tanda Vital &amp; Antropometri
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-label={
              isCollapsed
                ? 'Tampilkan Tanda Vital & Antropometri'
                : 'Sembunyikan Tanda Vital & Antropometri'
            }
            className="w-7 h-7 rounded-lg hover:bg-slate-100 inline-flex items-center justify-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
          >
            {isCollapsed ? (
              <ChevronDown className="w-3.5 h-3.5" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {!isCollapsed && (
          <div className="p-4 sm:p-5 space-y-4">
            {/* Baris 1: 5 Kolom Tanda Vital (Tekanan Darah, Nadi, Respirasi, Suhu, SpO2) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5 text-xs">
              {/* Tekanan Darah */}
              <div className="space-y-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56]">
                  <Activity className="w-3.5 h-3.5 text-[#008ba6] shrink-0" />
                  <span>Tekanan Darah</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <div
                    className={`flex items-center flex-1 min-w-0 rounded-lg border px-2 py-1.5 ${
                      readOnly
                        ? 'bg-slate-50/80 border-slate-200/80'
                        : 'bg-white border-slate-200 focus-within:border-[#009bb8] focus-within:ring-2 focus-within:ring-[#009bb8]/15'
                    }`}
                  >
                    <input
                      type="text"
                      name="systolic"
                      value={vitals.systolic}
                      onChange={handleChange}
                      readOnly={readOnly}
                      placeholder="120"
                      aria-label="Tekanan darah sistolik"
                      className="w-full bg-transparent text-center text-xs font-bold text-[#0f3d56] tabular-nums outline-none"
                    />
                    <span className="text-slate-400 px-1 select-none">/</span>
                    <input
                      type="text"
                      name="diastolic"
                      value={vitals.diastolic}
                      onChange={handleChange}
                      readOnly={readOnly}
                      placeholder="80"
                      aria-label="Tekanan darah diastolik"
                      className="w-full bg-transparent text-center text-xs font-bold text-[#0f3d56] tabular-nums outline-none"
                    />
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    Mmhg
                  </span>
                </div>
              </div>

              {/* Nadi */}
              <div className="space-y-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56]">
                  <Heart className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span>Nadi</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    name="heartRate"
                    value={vitals.heartRate}
                    onChange={handleChange}
                    readOnly={readOnly}
                    placeholder="80"
                    aria-label="Nadi"
                    className={`w-full min-w-0 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums ${inputSurfaceClass}`}
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    x/menit
                  </span>
                </div>
              </div>

              {/* Respirasi */}
              <div className="space-y-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56]">
                  <Wind className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>Respirasi</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    name="respiratoryRate"
                    value={vitals.respiratoryRate}
                    onChange={handleChange}
                    readOnly={readOnly}
                    placeholder="20"
                    aria-label="Respirasi"
                    className={`w-full min-w-0 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums ${inputSurfaceClass}`}
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    x/menit
                  </span>
                </div>
              </div>

              {/* Suhu */}
              <div className="space-y-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56]">
                  <Thermometer className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span>Suhu</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.1"
                    name="temperature"
                    value={vitals.temperature}
                    onChange={handleChange}
                    readOnly={readOnly}
                    placeholder="36.5"
                    aria-label="Suhu tubuh"
                    className={`w-full min-w-0 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums ${inputSurfaceClass}`}
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    °C
                  </span>
                </div>
              </div>

              {/* SpO2 */}
              <div className="space-y-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56]">
                  <Droplets className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Spo₂</span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    name="spo2"
                    value={vitals.spo2}
                    onChange={handleChange}
                    readOnly={readOnly}
                    placeholder="98"
                    aria-label="SpO2"
                    className={`w-full min-w-0 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums ${inputSurfaceClass}`}
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    %
                  </span>
                </div>
              </div>
            </div>

            {/* Peringatan Nilai di Luar Rentang Rujukan */}
            {outOfRangeWarnings.length > 0 && (
              <div className="rounded-xl border border-amber-200/90 bg-amber-50/75 px-4 py-3 text-[11px] text-amber-900 space-y-0.5 leading-relaxed">
                {outOfRangeWarnings.map((msg, idx) => (
                  <p key={idx}>{msg}</p>
                ))}
              </div>
            )}

            {/* Baris 2: Antropometri (Berat Badan, Tinggi Badan, IMT Otomatis) */}
            <div className="pt-1 grid grid-cols-1 md:grid-cols-3 gap-4 items-start text-xs">
              {/* Berat Badan */}
              <div className="space-y-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56]">
                  <Scale className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span>Berat Badan</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    name="weightKg"
                    value={vitals.weightKg}
                    onChange={handleChange}
                    readOnly={readOnly}
                    placeholder="0"
                    aria-label="Berat badan"
                    className={`w-full min-w-0 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums ${inputSurfaceClass}`}
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    kg
                  </span>
                </div>
              </div>

              {/* Tinggi Badan */}
              <div className="space-y-1.5 min-w-0">
                <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56]">
                  <Ruler className="w-3.5 h-3.5 text-[#008ba6] shrink-0" />
                  <span>Tinggi Badan</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    name="heightCm"
                    value={vitals.heightCm}
                    onChange={handleChange}
                    readOnly={readOnly}
                    placeholder="0"
                    aria-label="Tinggi badan"
                    className={`w-full min-w-0 rounded-lg border px-3 py-1.5 text-xs font-bold tabular-nums ${inputSurfaceClass}`}
                  />
                  <span className="text-[11px] text-slate-400 shrink-0">
                    cm
                  </span>
                </div>
              </div>

              {/* IMT (Otomatis) */}
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#0f3d56]">
                  <Sparkles className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                  <span>IMT (Otomatis)</span>
                </div>
                <p className="text-xs font-extrabold text-[#0f3d56] tabular-nums pt-0.5">
                  {imtValue}
                </p>
                <p className="text-[10px] text-slate-400 leading-snug">
                  Klasifikasi mengikuti referensi dewasa yang berlaku
                </p>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}