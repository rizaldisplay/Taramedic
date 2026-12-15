'use client';
// Tahap 7 wizard SDMK: catatan internal + kelengkapan data sebelum simpan final.
import React from 'react';
import { Check, Circle, ClipboardCheck, FileText } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setCatatan } from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import { Label, Section, inputCls } from './fields';

const MAX = 2000;

export default function CatatanTab() {
  const dispatch = useAppDispatch();
  const { catatan, detail } = useAppSelector((s) => s.sdmk);

  const checklist = [
    { label: 'Identitas tersimpan', ok: !!detail },
    { label: 'Profesi & kompetensi diisi', ok: !!detail?.profesi.profesi },
    { label: 'STR tersimpan', ok: !!detail?.str },
    { label: 'Memiliki SIP', ok: (detail?.sip.length ?? 0) > 0 },
    { label: 'Memiliki penempatan', ok: (detail?.penempatan.length ?? 0) > 0 },
    { label: 'Jadwal praktik diatur', ok: (detail?.jadwalHari.some((h: { aktif: boolean }) => h.aktif)) ?? false },
    { label: 'Terhubung ke SATUSEHAT', ok: detail?.integrasi.statusIhs === 'terhubung' },
  ];

  return (
    <div className="space-y-4">
      <Section title="Catatan" description="Catatan internal untuk tim klinik, disimpan bersama data SDMK." icon={<FileText size={20} />}>
        <div className="flex flex-col gap-1.5">
          <Label text="Catatan Internal" htmlFor="sdmk-catatan" />
          <textarea id="sdmk-catatan" rows={8} maxLength={MAX} value={catatan} onChange={(e) => dispatch(setCatatan(e.target.value))}
            placeholder="Tuliskan catatan yang perlu diketahui tim klinik." className={`${inputCls()} resize-y`} />
          <p className="text-[11px] text-slate-400">{catatan.length}/{MAX} karakter</p>
        </div>
      </Section>

      <Section title="Kelengkapan Data" description="Yang belum lengkap tetap bisa disimpan dan dilengkapi kemudian." icon={<ClipboardCheck size={20} />}>
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {checklist.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-sm">
              {c.ok ? <Check size={16} className="text-emerald-600" aria-label="Lengkap" /> : <Circle size={16} className="text-slate-300" aria-label="Belum" />}
              <span className={c.ok ? 'text-slate-700' : 'text-slate-400'}>{c.label}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}
