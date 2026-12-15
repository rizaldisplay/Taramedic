'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Layers, Lock, X } from 'lucide-react';
import { useAppSelector } from '@/store/hooks';
import type { OpsiRadiologi, RingkasanRadiologi } from '@/types/domain/radiologi';
import { fetchOpsi, fetchRingkasan, isForbidden, pesanError } from '../services/radiologiApi';
import { CATALOG_TABS, type RadiologyCatalogTabKey } from './katalogTabs';
import { KARTU } from './tampilan';
import KatalogRadiologi, { type Notice } from './KatalogRadiologi';
import OperasionalRadiologi from './OperasionalRadiologi';
import { isPengelola } from '@/types/role';

/** Master Data Radiologi: katalog + pemetaan SATUSEHAT + konfigurasi operasional. */
export default function MasterDataRadiologi() {
  const bisaKelola = useAppSelector((s) => isPengelola(s.auth.user?.roles));
  const [activeCatalogTab, setActiveCatalogTab] = useState<RadiologyCatalogTabKey>('pemeriksaan');
  const [opsi, setOpsi] = useState<OpsiRadiologi | null>(null);
  const [ringkasan, setRingkasan] = useState<RingkasanRadiologi | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let batal = false;
    Promise.all([fetchOpsi(), fetchRingkasan()])
      .then(([o, r]) => {
        if (batal) return;
        setOpsi(o);
        setRingkasan(r);
        setLoadError(null);
      })
      .catch((e) => {
        if (batal) return;
        if (isForbidden(e)) setForbidden(true);
        else setLoadError(pesanError(e, 'Gagal memuat master data radiologi.'));
      });
    return () => {
      batal = true;
    };
  }, [reload]);

  const muatUlang = useCallback(() => setReload((k) => k + 1), []);
  const onNotice = useCallback((n: Notice) => setNotice(n), []);
  const tab = CATALOG_TABS.find((t) => t.key === activeCatalogTab) ?? CATALOG_TABS[0];
  const terkonfigurasi = ringkasan?.satusehatTerkonfigurasi ?? false;

  return (
    <div className="w-full h-full font-sans text-slate-700 space-y-4">
      {/* 1. HEADER BANNER MASTER DATA RADIOLOGI */}
      <header className="rounded-xl border border-slate-200/90 bg-gradient-to-r from-[#f3f9fc] via-white to-[#f6fbfd] shadow-[0_1px_2px_rgba(15,23,42,0.03)] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-sky-100/80 border border-sky-200/70 text-[#0284c7] flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold text-slate-400">Referensi Klinis · Radiologi</p>
            <h1 className="text-lg sm:text-xl font-extrabold text-[#0f3d56] leading-snug">Master Data Radiologi</h1>
            <p className="text-xs text-slate-500 mt-0.5">Kelola katalog internal dan pemetaan terminologi berdasarkan bukti yang tersedia.</p>
          </div>
        </div>

        {/* Tengah: cakupan data (master berlaku untuk semua unit radiologi) */}
        <p className="text-xs sm:text-sm font-bold text-[#0f3d56]">Semua Unit Radiologi</p>

        {/* Kanan: Badge Status Integrasi SATUSEHAT */}
        {ringkasan &&
          (terkonfigurasi ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50/90 border border-emerald-200/80 text-[11px] font-semibold text-emerald-800">
              <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
              <span>Integrasi SATUSEHAT Terkonfigurasi</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50/90 border border-amber-200/80 text-[11px] font-semibold text-amber-800">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              <span>Integrasi Eksternal Tidak Dikonfigurasi</span>
            </div>
          ))}
      </header>

      {/* 2. BARIS TAB KATALOG RADIOLOGI (7 TAB) */}
      <nav aria-label="Kategori Katalog Radiologi" className={`${KARTU} px-3 py-2 flex items-center gap-1.5 overflow-x-auto`}>
        {CATALOG_TABS.map((t) => {
          const isActive = t.key === activeCatalogTab;
          return (
            <button
              key={t.key}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => {
                setActiveCatalogTab(t.key);
                setNotice(null);
              }}
              className={`px-3.5 py-2 rounded-lg text-xs whitespace-nowrap transition-colors cursor-pointer ${
                isActive ? 'bg-[#e6f6f9] text-[#008ba6] font-bold' : 'text-slate-600 font-semibold hover:bg-slate-50 hover:text-slate-800'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </nav>

      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`rounded-xl border px-4 py-2.5 text-xs font-medium flex items-center justify-between gap-2 ${
            notice.type === 'error' ? 'bg-rose-50 border-rose-200 text-rose-700' : 'bg-[#f0f9fb] border-cyan-200 text-[#007b94]'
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

      {forbidden ? (
        <section className={`${KARTU} p-10 flex flex-col items-center text-center`}>
          <Lock className="w-8 h-8 text-slate-400 mb-3" />
          <p className="text-sm font-bold text-[#0f3d56]">Anda tidak memiliki akses ke master data radiologi</p>
        </section>
      ) : !opsi ? (
        <section className={`${KARTU} p-10 text-center text-xs text-slate-400`}>
          {loadError ? (
            <span className="text-rose-700">
              {loadError}{' '}
              <button type="button" onClick={muatUlang} className="font-bold underline cursor-pointer">
                Coba lagi
              </button>
            </span>
          ) : (
            'Memuat master data radiologi...'
          )}
        </section>
      ) : (
        <>
          {/* 3. KARTU KATALOG & TABEL DATA RADIOLOGI */}
          <KatalogRadiologi key={tab.key} tab={tab} opsi={opsi} ringkasan={ringkasan} bisaKelola={bisaKelola} onNotice={onNotice} onChanged={muatUlang} />

          {/* 4. KARTU KONFIGURASI OPERASIONAL: PERANGKAT & PARAMETER TEKNIS */}
          <OperasionalRadiologi opsi={opsi} ringkasan={ringkasan} bisaKelola={bisaKelola} onNotice={onNotice} onChanged={muatUlang} />
        </>
      )}
    </div>
  );
}
