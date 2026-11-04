import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';

const WIDTH = { sm: 440, md: 540, lg: 680 } as const;
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface Props {
  open: boolean; title: string; titleId?: string; size?: keyof typeof WIDTH; onClose: () => void;
  children?: ReactNode; footer?: ReactNode; /** false bila isi mengatur jarak sendiri. */ padded?: boolean; subtitle?: ReactNode;
}

export function Modal({ open, title, titleId, size = 'md', onClose, children, footer, padded = true, subtitle }: Props) {
  const autoId = useId();
  const tid = titleId ?? `modal-${autoId}`;
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    const el = ref.current;
    if (el && !el.contains(document.activeElement)) (el.querySelector<HTMLElement>(FOCUSABLE) ?? el).focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeRef.current(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [open]);

  if (!open) return null;

  function trap(e: ReactKeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'Tab') return;
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>(FOCUSABLE)];
    if (items.length === 0) { e.preventDefault(); return; }
    const first = items[0]; const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-scrim/55 p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={tid} tabIndex={-1} onKeyDown={trap} style={{ maxWidth: WIDTH[size] }}
        className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-surface text-fg shadow-lg outline-none ${padded ? 'p-7' : ''}`}>
        <h2 id={tid} className={`text-[22px] ${padded ? 'mb-3' : 'px-7 pt-5'}`}>{title}</h2>
        {subtitle}
        {children}
        {footer && <div className="mt-6 flex justify-end gap-3">{footer}</div>}
      </div>
    </div>
  );
}
