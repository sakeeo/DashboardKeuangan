import { useState, type FormEvent } from 'react';
import { call } from '@renderer/lib/api';
import type { AppError } from '@shared/errors';

export function LockScreen({ onUnlocked }: { onUnlocked: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError(null);
    try { await call('auth:verify', { pin }); setPin(''); onUnlocked(); }
    catch (err) {
      const code = (err as AppError).code;
      setError(code === 'AUTH_LOCKED' ? 'Terlalu banyak percobaan. Coba lagi dalam 30 detik.' : code === 'AUTH_FAILED' ? 'PIN salah. Coba lagi.' : (err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <main className="grid min-h-screen place-items-center p-8">
      <form onSubmit={submit} className="w-full max-w-[400px] rounded-lg border border-slate-border bg-surface p-8 shadow-md">
        <h1 className="mb-1 text-[26px]">Aplikasi terkunci</h1>
        <p className="mb-6 text-slate-secondary">Masukkan PIN atau kata sandi untuk membuka data usaha Anda.</p>
        <label htmlFor="lock-pin" className="mb-2 block text-[15px] font-semibold">PIN atau kata sandi</label>
        <input id="lock-pin" type="password" autoFocus autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)}
          className="mb-3 min-h-[48px] w-full rounded-md border border-slate-border px-3.5 text-base outline-none focus:border-navy" />
        {error && <p role="alert" className="mb-3 text-status-error">{error}</p>}
        <button type="submit" disabled={!pin || busy} className="min-h-[48px] w-full rounded-md bg-navy font-semibold text-white hover:bg-navy-hover disabled:opacity-40">Buka</button>
      </form>
    </main>
  );
}
