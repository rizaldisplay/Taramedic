'use client';
// Wizard Tambah/Ubah SDMK (7 tahap): kerangka modal, stepper bernomor, dan tombol simpan.
// Isi tiap tahap ada di file masing-masing (IdentitasModal, ProfesiModal, ...). State & API lewat sdmkSlice (Redux).
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ChevronRight, Loader2, Save, ShieldCheck, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { showNotification } from '@/features/notification/notificationSlice';
import type { SdmkDetail, SdmkTabKey } from '@/types/domain/sdmk';
import {
  closeWizard, fetchOptions, fetchSdmkDetail, saveCatatan, saveIdentitas, saveIntegrasi, saveJadwal, saveProfesi, saveStr, setTab,
} from '@/features/data-master/umum/master-sdmk/slices/sdmkSlice';
import { TABS } from '@/features/data-master/umum/master-sdmk/utils/sdmkHelpers';
import { focusFirstError } from './fields';
import IdentitasModal from './IdentitasModal';
import ProfesiModal from './ProfesiModal';
import RegistrasiModal from './RegistrasiModal';
import PenempatanModal from './PenempatanModal';
import JadwalPraktikModal from './JadwalPraktikModal';
import IntegrasiModal from './IntegrasiModal';
import CatatanTab from './CatatanTab';

const TAB_BODY: Record<SdmkTabKey, React.ComponentType> = {
  identitas: IdentitasModal, profesi: ProfesiModal, registrasi: RegistrasiModal, penempatan: PenempatanModal,
  jadwal: JadwalPraktikModal, integrasi: IntegrasiModal, catatan: CatatanTab,
};

const formatTersimpan = (d: Date) =>
  `${d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}, ${d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}`;

const kelasTombolKedua =
  'inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 bg-white text-sm font-bold text-[#0f3d56] hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6fb8]/40';
const kelasTombolUtama =
  'inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0b6fb8] text-sm font-bold text-white hover:bg-[#095e9c] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6fb8]/40 focus-visible:ring-offset-1';

/** `onTutup` dipanggil setiap wizard ditutup (agar daftar SDMK dimuat ulang). */
export default function WizardSdmk({ onTutup }: { onTutup?: () => void }) {
  const dispatch = useAppDispatch();
  const { wizard, saving, detail, identitas } = useAppSelector((s) => s.sdmk);
  const { open, activeTab, sdmkId, loading } = wizard;
  const [tersimpanPada, setTersimpanPada] = useState<Date | null>(null);

  useEffect(() => {
    if (!open) return;
    dispatch(fetchOptions());
    if (sdmkId) dispatch(fetchSdmkDetail(sdmkId));
    // sdmkId sengaja tidak jadi dependensi: fetch hanya saat wizard dibuka, bukan setiap SDMK baru tersimpan
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dispatch]);

  // Esc menutup modal terluar hanya bila tidak ada sub-modal (SIP/Slot) yang terbuka
  const subOpen = useAppSelector((s) => s.sdmk.sipModal.open || s.sdmk.slotModal.open);
  const tutup = React.useCallback(() => {
    if (!sdmkId && identitas.namaLengkap && !window.confirm('Data belum disimpan. Tutup formulir?')) return;
    setTersimpanPada(null);
    dispatch(closeWizard());
    onTutup?.();
  }, [dispatch, sdmkId, identitas.namaLengkap, onTutup]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !subOpen) tutup(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, subOpen, tutup]);

  if (!open) return null;

  const idx = TABS.findIndex((t) => t.key === activeTab);
  const next = TABS[idx + 1];
  const prev = TABS[idx - 1];
  const busy = saving !== null;
  const Body = TAB_BODY[activeTab];
  const terakhir = !next;

  const run = async (): Promise<SdmkDetail | null | 'skip'> => {
    switch (activeTab) {
      case 'identitas': return dispatch(saveIdentitas()).unwrap();
      case 'profesi': return dispatch(saveProfesi()).unwrap();
      case 'registrasi': return dispatch(saveStr()).unwrap();
      case 'jadwal': return dispatch(saveJadwal()).unwrap();
      case 'integrasi': return dispatch(saveIntegrasi()).unwrap();
      case 'catatan': return dispatch(saveCatatan()).unwrap();
      default: return 'skip'; // penempatan disimpan per baris di dalam tahap
    }
  };

  const simpan = async (lanjut: boolean) => {
    try {
      const hasil = await run();
      if (hasil !== 'skip') {
        setTersimpanPada(new Date());
        dispatch(showNotification({ title: 'Tersimpan', message: `Data ${TABS[idx].label} berhasil disimpan.`, type: 'success' }));
      }
      if (terakhir && lanjut) {
        setTersimpanPada(null);
        dispatch(closeWizard());
        onTutup?.();
        return;
      }
      if (lanjut && next) dispatch(setTab(next.key));
    } catch (e) {
      dispatch(showNotification({ title: 'Gagal Menyimpan', message: (e as { message: string }).message, type: 'error' }));
      focusFirstError();
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-3 sm:p-6 font-sans" role="dialog" aria-modal="true" aria-labelledby="judul-wizard-sdmk">
      <div className="bg-white w-full max-w-5xl rounded-xl shadow-2xl flex flex-col max-h-[95vh] overflow-hidden">
        {/* Kepala */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 border-b border-slate-200 shrink-0">
          <div>
            <h2 id="judul-wizard-sdmk" className="text-lg sm:text-xl font-bold text-[#0f3d56]">
              {detail ? `Ubah SDMK ${detail.sdmkId}` : 'Tambah SDMK'}
            </h2>
            <p className="text-xs sm:text-[13px] text-slate-500 mt-0.5">Lengkapi data tenaga kesehatan</p>
          </div>
          <div className="flex items-center gap-2.5">
            {tersimpanPada && (
              <div role="status" className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs leading-tight">
                <Save size={15} aria-hidden />
                <span>Draft tersimpan<br />{formatTersimpan(tersimpanPada)}</span>
              </div>
            )}
            <button type="button" aria-label="Tutup" onClick={tutup}
              className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0b6fb8]/40">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Stepper: tahap 2-7 terkunci sampai identitas tersimpan */}
        <nav aria-label="Tahap pengisian" className="px-3 sm:px-6 pt-4 pb-3 border-b border-slate-200 shrink-0 overflow-x-auto">
          <ol className="flex min-w-[640px]">
            {TABS.map((t, i) => {
              const aktif = t.key === activeTab;
              const terkunci = t.key !== 'identitas' && !sdmkId;
              return (
                <li key={t.key} className="relative flex-1">
                  {i > 0 && <span aria-hidden className="absolute top-4 right-1/2 w-full h-px bg-slate-200 -z-0" />}
                  <button type="button" disabled={terkunci || busy} aria-current={aktif ? 'step' : undefined}
                    title={terkunci ? 'Simpan identitas terlebih dahulu' : undefined}
                    onClick={() => dispatch(setTab(t.key))}
                    className="relative z-10 w-full flex flex-col items-center gap-1.5 group disabled:cursor-not-allowed focus-visible:outline-none">
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-colors group-focus-visible:ring-2 group-focus-visible:ring-[#0b6fb8]/40 ${
                      aktif ? 'bg-[#0b6fb8] text-white' : 'bg-slate-100 text-slate-500 group-hover:bg-slate-200 group-disabled:group-hover:bg-slate-100'}`}>
                      {i + 1}
                    </span>
                    <span className={`text-xs whitespace-nowrap ${aktif ? 'font-bold text-[#0b6fb8]' : terkunci ? 'text-slate-400' : 'text-slate-600'}`}>{t.label}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        {/* Isi tahap */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-4">
          {loading ? (
            <div className="flex items-center justify-center py-24 text-slate-400 gap-2 text-sm"><Loader2 className="animate-spin" size={18} /> Memuat data SDMK…</div>
          ) : <Body />}
        </div>

        {/* Kaki */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-slate-200 shrink-0 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-4">
            <span className="text-xs sm:text-[13px] text-slate-500">Tahap {idx + 1} dari {TABS.length}</span>
            <button type="button" disabled={!prev || busy} onClick={() => prev && dispatch(setTab(prev.key))}
              className="inline-flex items-center gap-2.5 text-xs sm:text-[13px] font-semibold text-slate-600 hover:text-[#0f3d56] disabled:opacity-40 disabled:cursor-not-allowed group focus-visible:outline-none">
              <span className="w-9 h-9 rounded-full bg-sky-50 text-[#0b6fb8] flex items-center justify-center group-focus-visible:ring-2 group-focus-visible:ring-[#0b6fb8]/40">
                <ArrowLeft size={16} />
              </span>
              Kembali
            </button>
          </div>
          <div className="flex gap-2.5">
            {activeTab !== 'penempatan' && (
              <button type="button" disabled={busy || loading} onClick={() => simpan(false)} className={kelasTombolKedua}>
                <Save size={16} /> Simpan
              </button>
            )}
            <button type="button" disabled={busy || loading} onClick={() => simpan(true)} className={kelasTombolUtama}>
              {busy ? <Loader2 size={16} className="animate-spin" /> : terakhir ? <ShieldCheck size={16} /> : null}
              {terakhir ? 'Simpan final' : <>Simpan &amp; lanjut <ChevronRight size={16} /></>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
