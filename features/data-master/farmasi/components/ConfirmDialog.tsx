'use client';

import React from 'react';
import { Modal } from './Modal';
import { buttonClass } from './styles';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** 'danger' untuk aksi destruktif (hapus). */
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

/** Dialog konfirmasi standar; tombol Batal mendapat fokus awal agar Enter tidak langsung menghapus. */
export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Ya, lanjutkan',
  cancelLabel = 'Batal',
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onClose={onCancel}
      title={title}
      role="alertdialog"
      widthClassName="max-w-sm"
    >
      <div className="px-5 py-4 text-xs text-slate-600 leading-relaxed">{message}</div>
      <div className="px-5 py-3.5 border-t border-slate-100 flex justify-end gap-2.5">
        <button
          type="button"
          data-autofocus
          onClick={onCancel}
          className={buttonClass.secondary}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={tone === 'danger' ? buttonClass.danger : buttonClass.primary}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
