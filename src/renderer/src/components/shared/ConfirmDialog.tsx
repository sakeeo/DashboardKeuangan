import { useEffect, type ReactNode } from 'react';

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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby="confirm-title" className="w-full max-w-[460px] rounded-lg bg-surface p-7 shadow-lg">
        <h2 id="confirm-title" className="text-xl">{title}</h2>
        {message && <p className="mt-2 text-[15px] text-slate-subtle">{message}</p>}
        {children && <div className="mt-4">{children}</div>}
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="min-h-[44px] rounded-md border border-slate-border px-5 font-semibold hover:border-navy">Batal</button>
          <button type="button" onClick={onConfirm} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white hover:bg-navy-hover">{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
