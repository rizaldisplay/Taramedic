'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, FileCheck2, HelpCircle, History, Inbox, RefreshCw, Search, ShieldCheck, X } from 'lucide-react';
import type { DetailPengajuan, Keputusan, Pengajuan, TabKotak } from '@/types/domain/persetujuan';
import {
  ajukanUlang,
  fetchKotak,
  fetchPengajuan,
  pesanError,
  putuskan,
  tarikPengajuan,
} from '../../services/persetujuanApi';
import DaftarPengajuan from './DaftarPengajuan';
import PanelTinjauan from './PanelTinjauan';

const REFRESH_MS = 60_000;

const TABS: { key: TabKotak; label: string; Icon: React.ElementType }[] = [
  { key: 'kotak_masuk', label: 'Kotak masuk', Icon: Inbox },
  { key: 'pengajuan_saya', label: 'Pengajuan saya', Icon: FileCheck2 },
  { key: 'riwayat', label: 'Riwayat', Icon: History },
];

const TAB_META: Record<TabKotak, { eyebrow: string; title: string; subtitle: string; emptyTitle: string; emptyDesc: string; EmptyIcon: React.ElementType }> = {
  kotak_masuk: {
    eyebrow: 'DAFTAR TUGAS',
    title: 'Perlu Perhatian Anda',
    subtitle: 'Dokumen pada tahap yang menjadi tanggung jawab Anda, terlama di atas.',
    emptyTitle: 'Kotak masuk sudah bersih',
    emptyDesc: 'Pengajuan baru yang ditugaskan kepada Anda akan muncul di sini.',
    EmptyIcon: Inbox,
  },
  pengajuan_saya: {
    eyebrow: 'DOKUMEN SAYA',
    title: 'Pengajuan Saya',
    subtitle: 'Pantau status dokumen yang Anda ajukan ke alur persetujuan.',
    emptyTitle: 'Belum ada pengajuan',
    emptyDesc: 'Dokumen yang Anda kirim dari modul sumber akan tampil di sini.',
    EmptyIcon: FileCheck2,
  },
  riwayat: {
    eyebrow: 'ARSIP KEPUTUSAN',
    title: 'Riwayat Tinjauan',
    subtitle: 'Dokumen yang pernah Anda setujui, kembalikan, atau tolak.',
    emptyTitle: 'Belum ada riwayat keputusan',
    emptyDesc: 'Keputusan persetujuan atau penolakan akan tercatat di sini.',
    EmptyIcon: History,
  },
};

const PESAN_SUKSES: Record<Keputusan | 'tarik' | 'ajukan_ulang', string> = {
  setuju: 'Dokumen disetujui.',
  kembalikan: 'Dokumen dikembalikan ke pengaju untuk revisi.',
  tolak: 'Dokumen ditolak.',
  tarik: 'Pengajuan ditarik.',
  ajukan_ulang: 'Pengajuan dikirim ulang ke tahap pertama.',
};

export default function KotakPersetujuan() {
  const router = useRouter();
  const [tab, setTab] = useState<TabKotak>('kotak_masuk');
  const [items, setItems] = useState<Pengajuan[]>([]);
  const [jumlah, setJumlah] = useState<Record<TabKotak, number>>({ kotak_masuk: 0, pengajuan_saya: 0, riwayat: 0 });
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<DetailPengajuan | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const searchRef = useRef<HTMLInputElement>(null);
  const listSeq = useRef(0);
  const detailSeq = useRef(0);

  // Pintasan "/" untuk fokus pencarian.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = t?.tagName === 'INPUT' || t?.tagName === 'TEXTAREA' || t?.isContentEditable;
      if (e.key === '/' && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(t);
  }, [query]);

  const loadList = useCallback(async () => {
    const seq = ++listSeq.current;
    setLoading(true);
    try {
      const res = await fetchKotak(tab, debouncedQuery);
      if (seq !== listSeq.current) return;
      setItems(res.data);
      setJumlah(res.jumlah);
      setListError(null);
    } catch (e) {
      if (seq === listSeq.current) setListError(pesanError(e, 'Gagal memuat daftar pengajuan.'));
    } finally {
      if (seq === listSeq.current) setLoading(false);
    }
  }, [tab, debouncedQuery]);

  useEffect(() => {
    const first = setTimeout(() => void loadList(), 0);
    const timer = setInterval(() => void loadList(), REFRESH_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [loadList]);

  const loadDetail = useCallback(async (id: number) => {
    const seq = ++detailSeq.current;
    setDetailLoading(true);
    try {
      const d = await fetchPengajuan(id);
      if (seq === detailSeq.current) setDetail(d);
    } catch (e) {
      if (seq === detailSeq.current) {
        setDetail(null);
        setSelectedId(null);
        setNotice(pesanError(e, 'Gagal memuat dokumen.'));
      }
    } finally {
      if (seq === detailSeq.current) setDetailLoading(false);
    }
  }, []);

  const pilih = (id: number) => {
    if (id === selectedId && detail) return;
    setSelectedId(id);
    setDetail(null);
    setNotice(null);
    void loadDetail(id);
  };

  const gantiTab = (key: TabKotak) => {
    setTab(key);
    setSelectedId(null);
    setDetail(null);
    setNotice(null);
  };

  const onAction = async (aksi: Keputusan | 'tarik' | 'ajukan_ulang', catatan: string): Promise<string | null> => {
    if (!detail) return null;
    setBusy(true);
    try {
      const res =
        aksi === 'tarik'
          ? await tarikPengajuan(detail.id, catatan)
          : aksi === 'ajukan_ulang'
            ? await ajukanUlang(detail.id, catatan)
            : await putuskan(detail.id, aksi, catatan);
      setDetail(res.data);
      setNotice(PESAN_SUKSES[aksi]);
      void loadList();
      return null;
    } catch (e) {
      // Pengajuan mungkin sudah diputuskan orang lain: segarkan agar tampilan sesuai server.
      void loadDetail(detail.id);
      void loadList();
      return pesanError(e, 'Gagal menyimpan keputusan.');
    } finally {
      setBusy(false);
    }
  };

  // Hanya tautan internal aplikasi yang dibuka.
  const bukaSumber = (tautan: string) => {
    if (tautan.startsWith('/') && !tautan.startsWith('//')) router.push(tautan);
  };

  const meta = TAB_META[tab];
  const EmptyIcon = meta.EmptyIcon;

  return (
    <div className="w-full h-full font-sans text-slate-700 dark:text-slate-200">
      {/* Tab */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] mb-3.5 px-4 sm:px-5 flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Navigasi Persetujuan Dokumen" className="flex items-center gap-5 sm:gap-7 overflow-x-auto">
          {TABS.map(({ key, label, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => gantiTab(key)}
                className={`relative py-3.5 inline-flex items-center gap-2 text-xs sm:text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'text-[#008ba6] font-bold' : 'text-slate-500 font-semibold hover:text-slate-700 dark:hover:text-slate-300'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#008ba6]' : 'text-slate-400'}`} />
                <span>{label}</span>
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${active ? 'bg-cyan-100/80 text-[#007b94] dark:bg-cyan-950 dark:text-cyan-300' : 'bg-slate-100 text-slate-500 dark:bg-slate-800'}`}>
                  {jumlah[key]}
                </span>
                {active && <span className="absolute bottom-0 left-0 right-0 h-[2.5px] bg-[#009bb8] rounded-t-full" />}
              </button>
            );
          })}
        </div>
        <div className="hidden md:flex items-center gap-1.5 text-xs text-slate-400 py-2">
          <ShieldCheck className="w-4 h-4 text-[#008ba6] shrink-0" />
          <span>Keputusan tersimpan pada jejak audit</span>
        </div>
      </div>

      {notice && (
        <div role="status" className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-cyan-200 bg-[#f0f9fb] px-4 py-2.5 text-xs font-medium text-[#007b94] dark:bg-cyan-950/40 dark:border-cyan-800 dark:text-cyan-300">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {notice}
          </span>
          <button type="button" aria-label="Tutup pesan" onClick={() => setNotice(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200/90 dark:border-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] grid grid-cols-1 lg:grid-cols-[380px_1fr] min-h-[560px] overflow-hidden">
        {/* Kiri: daftar */}
        <section className="flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-slate-700">
          <div className="p-5 pb-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold tracking-wider uppercase text-slate-400">{meta.eyebrow}</p>
                <h2 className="text-lg font-extrabold text-[#0f3d56] dark:text-slate-100 mt-0.5 leading-snug">{meta.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => void loadList()}
                title="Muat ulang"
                aria-label="Muat ulang daftar dokumen"
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 flex items-center justify-center text-slate-500 cursor-pointer shrink-0"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#008ba6]' : ''}`} />
              </button>
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">{meta.subtitle}</p>

            <div className="relative mt-4">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchRef}
                type="search"
                value={query}
                maxLength={100}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nomor, judul, atau pengaju..."
                aria-label="Cari pengajuan"
                className="w-full pl-9 pr-9 py-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-700 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#009bb8] focus:ring-2 focus:ring-[#009bb8]/15"
              />
              {!query && (
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[10px] font-semibold text-slate-400">/</kbd>
              )}
            </div>
          </div>

          <div className="flex-1 flex flex-col px-5 pb-4 overflow-y-auto">
            {listError ? (
              <p role="alert" className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-300">
                {listError}
              </p>
            ) : items.length === 0 && !loading ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center py-12 px-4">
                <div className="w-14 h-14 rounded-full bg-[#f0f9fb] border border-cyan-100 text-[#008ba6] flex items-center justify-center mb-3.5 dark:bg-cyan-950/40 dark:border-cyan-900">
                  <EmptyIcon className="w-6 h-6 stroke-[1.75]" />
                </div>
                <p className="text-sm font-bold text-[#0f3d56] dark:text-slate-100">{debouncedQuery ? 'Dokumen tidak ditemukan' : meta.emptyTitle}</p>
                <p className="text-xs text-slate-400 mt-1 max-w-[235px] leading-relaxed">
                  {debouncedQuery ? 'Coba ubah kata kunci pencarian.' : meta.emptyDesc}
                </p>
              </div>
            ) : (
              <DaftarPengajuan items={items} selectedId={selectedId} onSelect={pilih} />
            )}
          </div>

          <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">{items.length} dokumen ditampilkan</div>
        </section>

        {/* Kanan: tinjauan */}
        <section className="flex flex-col">
          <PanelTinjauan
            key={detail?.id ?? 'kosong'}
            detail={detail}
            loading={detailLoading}
            busy={busy}
            onAction={onAction}
            onOpenSource={bukaSumber}
          />
        </section>
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-slate-400">
        <HelpCircle className="w-4 h-4 text-[#008ba6] shrink-0" />
        <p>Pengaju tidak dapat memutuskan pengajuannya sendiri. Satu penyetuju yang cocok cukup untuk menyelesaikan satu tahap; tindak lanjut akhir dilakukan modul sumber.</p>
      </div>
    </div>
  );
}
