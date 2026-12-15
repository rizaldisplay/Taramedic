'use client';

import React from 'react';

interface HeaderProps {
  title?: string;
  subtitle?: string;
  description?: string;
}

export const Header: React.FC<HeaderProps> = ({
  title = 'Unit & Poli',
  subtitle = '',
  description = 'Kelola unit, poli, dan penunjang yang digunakan dalam layanan klinik.',
}) => (
  <header className="w-full flex flex-col gap-1 pb-1">
    <h1 className="text-2xl md:text-3xl font-bold text-slate-900 tracking-tight leading-none">{title}</h1>
    <div className="flex flex-wrap items-center text-xs md:text-sm text-slate-500 mt-1">
      {subtitle && (
        <>
          <span className="font-semibold text-slate-800">{subtitle}</span>
          <span className="mx-2 text-slate-300">•</span>
        </>
      )}
      <span>{description}</span>
    </div>
  </header>
);
