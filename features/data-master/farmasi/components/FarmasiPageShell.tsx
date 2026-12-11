'use client';

import React from 'react';

interface FarmasiPageShellProps {
  title: string;
  description: string;
  subtitle?: string;
  children: React.ReactNode;
}

/**
 * Kerangka halaman Master Data Farmasi: satu <h1> per halaman + area konten.
 * Juga memberi cincin fokus keyboard yang seragam untuk semua tombol/tautan di dalamnya.
 */
export function FarmasiPageShell({
  title,
  description,
  subtitle,
  children,
}: FarmasiPageShellProps) {
  return (
    <div className="min-h-screen w-full bg-slate-50 font-sans text-slate-800 flex flex-col items-center">
      <div className="w-full max-w-[1920px] px-4 md:px-6 lg:px-8 py-6 flex flex-col gap-6 [&_:is(button,a,summary):focus-visible]:outline-none [&_:is(button,a,summary):focus-visible]:ring-2 [&_:is(button,a,summary):focus-visible]:ring-[#009bb8]/60 [&_:is(button,a,summary):focus-visible]:ring-offset-1 [&_select:focus-visible]:ring-2 [&_select:focus-visible]:ring-[#009bb8]/15">
        <header className="w-full flex flex-col gap-1 pb-1">
          <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight leading-none">
            {title}
          </h1>
          <div className="flex flex-wrap items-center text-xs md:text-sm text-slate-500 mt-1">
            {subtitle && (
              <>
                <span className="font-semibold text-slate-800">{subtitle}</span>
                <span className="mx-2 text-slate-300" aria-hidden="true">
                  •
                </span>
              </>
            )}
            <span>{description}</span>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
