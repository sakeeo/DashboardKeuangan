import { create } from 'zustand';

/** locked = true memaksa AppGate menampilkan layar kunci (mis. setelah tombol "Kunci aplikasi"). */
export const useLock = create<{ locked: boolean }>(() => ({ locked: false }));
