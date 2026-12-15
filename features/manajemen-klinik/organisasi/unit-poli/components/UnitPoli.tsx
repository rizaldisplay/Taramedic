'use client';

import React, { useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import TabUnit from './TabUnit';
import TabPengaturanUnit from './TabPengaturanUnit';
import TabPenjamin from './TabPenjamin';
import { kelasFokus } from '../../shared/ui';

/* Halaman Organisasi > Unit & Poli: tiga tab seperti mockup awal (Unit & poli, Pengaturan unit, Master penjamin).
 * Tab aktif disimpan di `?tab=` agar bisa dibuka langsung (mis. /organisasi-master-penjamin → ?tab=penjamin). */

const TAB = [
  { key: 'unit', label: 'Unit & poli' },
  { key: 'pengaturan', label: 'Pengaturan unit' },
  { key: 'penjamin', label: 'Master penjamin' },
] as const;

type KunciTab = (typeof TAB)[number]['key'];

const kunciValid = (v: string | null): KunciTab => (TAB.some((t) => t.key === v) ? (v as KunciTab) : 'unit');

export default function UnitPoli() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const aktif = kunciValid(params.get('tab'));
  // Tab yang pernah dibuka tetap terpasang agar filter & halaman tidak hilang saat berpindah tab.
  const [dibuka, setDibuka] = useState<Set<KunciTab>>(() => new Set([aktif]));

  const pilih = (k: KunciTab) => {
    setDibuka((s) => (s.has(k) ? s : new Set(s).add(k)));
    router.replace(k === 'unit' ? pathname : `${pathname}?tab=${k}`, { scroll: false });
  };

  const terpasang = new Set(dibuka).add(aktif);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-slate-200 bg-white px-2.5 py-2">
        <div role="tablist" aria-label="Unit, pengaturan unit, dan penjamin" className="flex items-center gap-1 overflow-x-auto">
          {TAB.map((t) => {
            const dipilih = aktif === t.key;
            return (
              <button
                key={t.key}
                id={`tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={dipilih}
                aria-controls={`panel-${t.key}`}
                onClick={() => pilih(t.key)}
                className={`cursor-pointer whitespace-nowrap rounded-lg px-3.5 py-2 text-xs transition-colors sm:text-[13px] ${kelasFokus} ${
                  dipilih ? 'bg-[#e6f6f9] font-bold text-[#008ba6]' : 'font-medium text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {TAB.filter((t) => terpasang.has(t.key)).map((t) => (
        <div key={t.key} id={`panel-${t.key}`} role="tabpanel" aria-labelledby={`tab-${t.key}`} hidden={aktif !== t.key}>
          {t.key === 'unit' ? <TabUnit /> : t.key === 'pengaturan' ? <TabPengaturanUnit /> : <TabPenjamin />}
        </div>
      ))}
    </div>
  );
}
