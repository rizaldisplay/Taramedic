'use client';

import { useEffect, type ReactNode } from 'react';

// Layar publik selalu light mode, terlepas dari tema perangkat atau pilihan admin.
export default function PublicLayout({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark');

    return () => {
      const theme = localStorage.getItem('theme');
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      root.classList.toggle('dark', theme === 'dark' || (!theme && prefersDark));
    };
  }, []);

  return children;
}
