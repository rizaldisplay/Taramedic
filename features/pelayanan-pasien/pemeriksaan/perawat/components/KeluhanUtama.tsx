'use client';

import React, { useState, ChangeEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Frown,
  Info,
  Meh,
  Smile,
} from 'lucide-react';

export interface ChiefComplaintData {
  complaint: string;
  duration: string;
  painScale: number;
}

export interface ChiefComplaintFormProps {
  initialData?: ChiefComplaintData;
  readOnly?: boolean;
  onChange?: (data: ChiefComplaintData) => void;
}

const DEFAULT_COMPLAINT_DATA: ChiefComplaintData = {
  complaint: 'TEST',
  duration: 'TESET',
  painScale: 1,
};

const NRS_SCALE_POINTS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;

export const ChiefComplaintForm: React.FC<ChiefComplaintFormProps> = ({
  initialData = DEFAULT_COMPLAINT_DATA,
  readOnly = true,
  onChange,
}) => {
  const [formData, setFormData] = useState<ChiefComplaintData>(initialData);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const updateFormData = (next: ChiefComplaintData) => {
    setFormData(next);
    onChange?.(next);
  };

  const handleInputChange = (
    e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    if (readOnly) return;
    const { name, value } = e.target;
    updateFormData({ ...formData, [name]: value });
  };

  const handleSliderChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (readOnly) return;
    updateFormData({ ...formData, painScale: Number(e.target.value) });
  };

  const handleSelectScale = (val: number) => {
    if (readOnly) return;
    updateFormData({ ...formData, painScale: val });
  };

  const getPainMeta = (scale: number) => {
    if (scale === 0) {
      return {
        label: 'Tidak Nyeri',
        badgeClass: 'bg-slate-100/90 text-slate-600 border-slate-200/80',
        activeRange: '0' as const,
      };
    }
    if (scale <= 3) {
      return {
        label: 'Nyeri Ringan',
        badgeClass: 'bg-emerald-50/90 text-emerald-700 border-emerald-200/80',
        activeRange: '1-3' as const,
      };
    }
    if (scale <= 6) {
      return {
        label: 'Nyeri Sedang',
        badgeClass: 'bg-amber-50/90 text-amber-700 border-amber-200/80',
        activeRange: '4-6' as const,
      };
    }
    if (scale <= 9) {
      return {
        label: 'Nyeri Berat',
        badgeClass: 'bg-orange-50/90 text-orange-700 border-orange-200/80',
        activeRange: '7-9' as const,
      };
    }
    return {
      label: 'Nyeri Sangat Berat',
      badgeClass: 'bg-rose-50/90 text-rose-700 border-rose-200/80',
      activeRange: '10' as const,
    };
  };

  const painMeta = getPainMeta(formData.painScale);

  const fieldSurfaceClass = readOnly
    ? 'bg-slate-50/80 border-slate-200/80 text-[#0f3d56] cursor-default'
    : 'bg-white border-slate-200 text-[#0f3d56] focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15';

  const painCategories = [
    {
      key: '0' as const,
      scoreLabel: '0',
      title: 'Tidak Nyeri',
      icon: Smile,
      activeBoxClass: 'border-slate-300 bg-slate-50/90 text-slate-700',
      iconColorClass: 'text-slate-500',
    },
    {
      key: '1-3' as const,
      scoreLabel: '1–3',
      title: 'Nyeri Ringan',
      icon: Smile,
      activeBoxClass: 'border-[#57c2a3] bg-[#f2fbf8] text-emerald-700',
      iconColorClass: 'text-emerald-600',
    },
    {
      key: '4-6' as const,
      scoreLabel: '4–6',
      title: 'Nyeri Sedang',
      icon: Meh,
      activeBoxClass: 'border-amber-300 bg-amber-50/80 text-amber-700',
      iconColorClass: 'text-amber-600',
    },
    {
      key: '7-9' as const,
      scoreLabel: '7–9',
      title: 'Nyeri Berat',
      icon: Frown,
      activeBoxClass: 'border-orange-300 bg-orange-50/80 text-orange-700',
      iconColorClass: 'text-orange-600',
    },
    {
      key: '10' as const,
      scoreLabel: '10',
      title: 'Nyeri Sangat Berat',
      icon: Frown,
      activeBoxClass: 'border-rose-300 bg-rose-50/80 text-rose-700',
      iconColorClass: 'text-rose-600',
    },
  ];

  return (
    <section className="w-full bg-white rounded-xl border border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.02)] font-sans text-slate-700 overflow-hidden">
      {/* =====================================================================
          1. HEADER BAGIAN KELUHAN UTAMA
         ===================================================================== */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-4 h-4 text-[#008ba6] shrink-0" />
          <h2 className="text-xs font-extrabold text-[#0f3d56] tracking-tight">
            Keluhan Utama
          </h2>
        </div>

        <button
          type="button"
          onClick={() => setIsCollapsed((prev) => !prev)}
          aria-label={
            isCollapsed ? 'Tampilkan Keluhan Utama' : 'Sembunyikan Keluhan Utama'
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
        <div className="p-4 sm:p-5 space-y-5 text-xs">
          {/* =================================================================
              2. INPUT KELUHAN UTAMA & LAMA KELUHAN (2 KOLOM SEJAJAR)
             ================================================================= */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="chief-complaint-input"
                className="block text-[11px] font-bold text-[#0f3d56]"
              >
                Keluhan Utama
              </label>
              <input
                id="chief-complaint-input"
                type="text"
                name="complaint"
                value={formData.complaint}
                onChange={handleInputChange}
                readOnly={readOnly}
                placeholder="Masukkan keluhan utama pasien..."
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium ${fieldSurfaceClass}`}
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="chief-complaint-duration"
                className="block text-[11px] font-bold text-[#0f3d56]"
              >
                Lama Keluhan
              </label>
              <input
                id="chief-complaint-duration"
                type="text"
                name="duration"
                value={formData.duration}
                onChange={handleInputChange}
                readOnly={readOnly}
                placeholder="Contoh: 2 hari"
                className={`w-full rounded-lg border px-3 py-2 text-xs font-medium uppercase ${fieldSurfaceClass}`}
              />
            </div>
          </div>

          {/* =================================================================
              3. SKALA NYERI (NRS 0-10) + SLIDER + 5 KARTU KATEGORI + INFO BOX
             ================================================================= */}
          <div className="space-y-3">
            {/* Header Skala Nyeri + Nilai & Badge Kategori di Kanan */}
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-[#0f3d56]">
                    Skala Nyeri (NRS 0–10)
                  </span>
                  <Info className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Geser Slider atau Klik Angka untuk Memilih Nilai Pasien
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="inline-flex items-center justify-center min-w-[26px] h-6 px-2 rounded-md border border-slate-200/90 bg-slate-50/70 text-xs font-extrabold text-[#0f3d56] tabular-nums">
                  {formData.painScale}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${painMeta.badgeClass}`}
                >
                  {painMeta.label}
                </span>
              </div>
            </div>

            {/* Slider & Ticks 0..10 */}
            <div className="pt-1 pb-1">
              <input
                type="range"
                min={0}
                max={10}
                step={1}
                value={formData.painScale}
                onChange={handleSliderChange}
                disabled={readOnly}
                aria-label="Slider skala nyeri NRS 0 sampai 10"
                className={`w-full h-1.5 rounded-full bg-slate-200 accent-[#0077b6] ${
                  readOnly ? 'cursor-default opacity-80' : 'cursor-pointer'
                }`}
              />

              <div className="grid grid-cols-11 gap-1 mt-1.5 text-center select-none">
                {NRS_SCALE_POINTS.map((num) => {
                  const isSelected = formData.painScale === num;
                  return (
                    <button
                      key={num}
                      type="button"
                      disabled={readOnly}
                      onClick={() => handleSelectScale(num)}
                      className={`flex flex-col items-center gap-0.5 text-[10px] tabular-nums transition-colors ${
                        readOnly ? 'cursor-default' : 'cursor-pointer'
                      } ${
                        isSelected
                          ? 'font-extrabold text-[#0077b6]'
                          : 'font-medium text-slate-400 hover:text-[#0f3d56]'
                      }`}
                    >
                      <span className="leading-none text-[9px] text-slate-300">
                        &#10003;
                      </span>
                      <span>{num}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 5 Kartu Kategori Nyeri (0, 1-3, 4-6, 7-9, 10) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {painCategories.map((cat) => {
                const Icon = cat.icon;
                const isActive = painMeta.activeRange === cat.key;

                return (
                  <button
                    key={cat.key}
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      if (readOnly) return;
                      if (cat.key === '0') handleSelectScale(0);
                      else if (cat.key === '1-3') handleSelectScale(2);
                      else if (cat.key === '4-6') handleSelectScale(5);
                      else if (cat.key === '7-9') handleSelectScale(8);
                      else handleSelectScale(10);
                    }}
                    className={`rounded-xl border px-3 py-2.5 flex flex-col items-center justify-center text-center transition-all ${
                      readOnly ? 'cursor-default' : 'cursor-pointer'
                    } ${
                      isActive
                        ? cat.activeBoxClass
                        : 'border-slate-200/80 bg-white text-slate-500 hover:bg-slate-50/70'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 mb-1 ${
                        isActive ? cat.iconColorClass : 'text-slate-400'
                      }`}
                    />
                    <span className="text-[11px] font-extrabold tabular-nums leading-tight">
                      {cat.scoreLabel}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 mt-0.5 leading-tight">
                      {cat.title}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Catatan Keterangan NRS di Bagian Bawah */}
            <div className="rounded-xl border border-[#cde6f6] bg-[#f4fafe] px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
              <Info className="w-3.5 h-3.5 text-[#0077b6] shrink-0 mt-0.5" />
              <div>
                <p>
                  NRS (Numeric Rating Scale) 0–10 digunakan untuk menilai
                  intensitas nyeri pasien.
                </p>
                <p className="mt-0.5">
                  0: Tidak Nyeri, 1–3: Nyeri Ringan, 4–6: Nyeri Sedang, 7–9:
                  Nyeri Berat, 10: Nyeri Sangat Berat.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};