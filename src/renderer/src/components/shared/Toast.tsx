import { create } from 'zustand';

interface ToastState {
  message: string | null;
  undo: (() => void) | null;
  show: (message: string, opts?: { undo?: () => void }) => void;
  hide: () => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useToast = create<ToastState>((set) => ({
  message: null,
  undo: null,
  show: (message, opts) => {
    clearTimeout(timer);
    set({ message, undo: opts?.undo ?? null });
    timer = setTimeout(() => set({ message: null, undo: null }), 5000);
  },
  hide: () => { clearTimeout(timer); set({ message: null, undo: null }); }
}));

export function Toast() {
  const { message, undo, hide } = useToast();
  if (!message) return null;
  return (
    <div role="status" aria-live="polite"
      className="fixed bottom-7 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-3.5 rounded-md bg-navy px-5 py-3.5 text-[15px] text-white shadow-lg">
      <span>{message}</span>
      {undo && (
        <button type="button" className="min-h-[36px] font-bold text-[#86EFAC] underline"
          onClick={() => { undo(); hide(); }}>
          Batalkan
        </button>
      )}
    </div>
  );
}
