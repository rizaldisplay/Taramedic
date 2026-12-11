'use client';

import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  /** Label kecil di atas judul, mis. "Master Produsen". */
  eyebrow?: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  /** Kelas lebar panel, default max-w-lg. */
  widthClassName?: string;
  /** role="alertdialog" untuk konfirmasi. */
  role?: 'dialog' | 'alertdialog';
  /** Tutup saat klik latar. Default true. */
  closeOnBackdrop?: boolean;
}

/**
 * Modal standar Master Data Farmasi: Esc menutup, fokus terkunci di dalam,
 * fokus kembali ke pemicu saat ditutup, dan scroll halaman dikunci.
 */
export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  description,
  children,
  widthClassName = 'max-w-lg',
  role = 'dialog',
  closeOnBackdrop = true,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  const titleId = useId();
  const descId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;

    // Fokus awal: elemen ber-autoFocus, atau elemen fokus pertama, atau panel.
    const initial =
      panel?.querySelector<HTMLElement>('[autofocus], [data-autofocus]') ??
      panel?.querySelector<HTMLElement>(FOCUSABLE) ??
      panel;
    initial?.focus();

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !panel) return;
      const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (focusables.length === 0) {
        e.preventDefault();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = originalOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4 font-sans"
      onMouseDown={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        tabIndex={-1}
        className={cn(
          'w-full max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden focus:outline-none',
          widthClassName,
        )}
      >
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-start justify-between gap-4 shrink-0">
          <div className="min-w-0">
            {eyebrow && (
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#008ba6]">
                {eyebrow}
              </p>
            )}
            <h2
              id={titleId}
              className="text-base font-extrabold text-[#0f3d56] tracking-tight mt-0.5"
            >
              {title}
            </h2>
            {description && (
              <p id={descId} className="text-xs text-slate-500 mt-1">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-8 h-8 shrink-0 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 inline-flex items-center justify-center text-slate-500 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
