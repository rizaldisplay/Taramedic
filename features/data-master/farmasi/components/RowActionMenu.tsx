'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface RowAction {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  /** 'danger' untuk aksi destruktif; otomatis dipisah garis dari aksi di atasnya. */
  tone?: 'default' | 'danger';
  disabled?: boolean;
}

const MENU_WIDTH = 184;

/**
 * Menu aksi baris (⋮). Dirender lewat portal dengan posisi fixed sehingga tidak
 * terpotong overflow tabel; mendukung Esc, panah atas/bawah, Home/End, dan Tab.
 */
export function RowActionMenu({
  label,
  actions,
}: {
  /** Nama baris, dipakai untuk aria-label: "Aksi untuk {label}". */
  label: string;
  actions: RowAction[];
}) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();

  const close = useCallback((restoreFocus = true) => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  }, []);

  const openMenu = () => {
    const rect = triggerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const estimatedHeight = actions.length * 34 + 16;
    const fitsBelow = rect.bottom + estimatedHeight + 8 < window.innerHeight;
    setPosition({
      top: fitsBelow ? rect.bottom + 4 : Math.max(8, rect.top - estimatedHeight - 4),
      left: Math.max(8, Math.min(rect.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8)),
    });
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    const items = () =>
      Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? []);
    items()[0]?.focus();

    const handlePointer = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || triggerRef.current?.contains(target)) return;
      close(false);
    };
    const handleViewportChange = () => close(false);
    const handleKey = (e: KeyboardEvent) => {
      const list = items();
      const idx = list.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        list[(idx + 1) % list.length]?.focus();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        list[(idx - 1 + list.length) % list.length]?.focus();
      } else if (e.key === 'Home') {
        e.preventDefault();
        list[0]?.focus();
      } else if (e.key === 'End') {
        e.preventDefault();
        list[list.length - 1]?.focus();
      } else if (e.key === 'Tab') {
        close(false);
      }
    };

    document.addEventListener('mousedown', handlePointer);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleViewportChange, true);
    window.addEventListener('resize', handleViewportChange);
    return () => {
      document.removeEventListener('mousedown', handlePointer);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleViewportChange, true);
      window.removeEventListener('resize', handleViewportChange);
    };
  }, [open, close]);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (open) close();
          else openMenu();
        }}
        aria-label={`Aksi untuk ${label}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        className={cn(
          'w-8 h-8 rounded-lg border bg-white inline-flex items-center justify-center text-slate-500 transition-colors cursor-pointer',
          open ? 'border-[#009bb8] text-[#008ba6] bg-[#e6f6f9]' : 'border-slate-200 hover:bg-slate-50',
        )}
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={menuRef}
            id={menuId}
            role="menu"
            aria-label={`Aksi untuk ${label}`}
            style={{ top: position.top, left: position.left, width: MENU_WIDTH }}
            className="fixed z-110 rounded-xl border border-slate-200 bg-white shadow-lg py-1.5 text-xs text-left font-sans"
          >
            {actions.map((action, idx) => {
              const Icon = action.icon;
              const isDanger = action.tone === 'danger';
              const needsSeparator = isDanger && idx > 0 && actions[idx - 1].tone !== 'danger';
              return (
                <React.Fragment key={action.label}>
                  {needsSeparator && <div role="separator" className="my-1 border-t border-slate-100" />}
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    disabled={action.disabled}
                    onClick={() => {
                      close(false);
                      action.onSelect();
                    }}
                    className={cn(
                      'w-full px-3.5 py-2 flex items-center gap-2 font-semibold cursor-pointer focus:outline-none disabled:opacity-40 disabled:cursor-not-allowed',
                      isDanger
                        ? 'text-rose-600 hover:bg-rose-50/70 focus:bg-rose-50/70'
                        : 'text-[#0f3d56] hover:bg-slate-50 focus:bg-slate-50',
                    )}
                  >
                    {Icon && (
                      <Icon className={cn('w-3.5 h-3.5', isDanger ? 'text-rose-500' : 'text-slate-500')} />
                    )}
                    <span>{action.label}</span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
