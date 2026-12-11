/** Token kelas Tailwind bersama untuk Master Data Farmasi (palet #009bb8 / #0f3d56). */

export const buttonClass = {
  primary:
    'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#009bb8] hover:bg-[#00859e] active:bg-[#007389] disabled:bg-[#7cc6d6] disabled:cursor-not-allowed text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer',
  secondary:
    'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#0f3d56] transition-colors cursor-pointer',
  danger:
    'inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white text-xs font-bold shadow-2xs transition-colors cursor-pointer',
} as const;
