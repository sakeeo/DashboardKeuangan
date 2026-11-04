import { useEffect, type ReactNode } from 'react';
import { Modal } from './Modal';

interface Props {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  children?: ReactNode;
}

export function ConfirmDialog({ open, title, message, confirmLabel, onConfirm, onCancel, children }: Props) {

  if (!open) return null;
  return (
    <Modal open title={title} size="sm" onClose={onCancel}>
        {message && <p className="mt-2 text-[15px] text-fg-subtle">{message}</p>}
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="min-h-[44px] rounded-md border border-line px-5 font-semibold hover:border-fg">Batal</button>
          <button type="button" onClick={onConfirm} className="min-h-[44px] rounded-md bg-primary px-5 font-semibold text-on-primary hover:bg-primary-hover">{confirmLabel}</button>
        </div>
    </Modal>
  );
}
