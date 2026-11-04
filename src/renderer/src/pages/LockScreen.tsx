import { useState, type FormEvent } from 'react';
import { APP_NAME, CREDIT, TAGLINE } from '@shared/brand';
import { BrandLogo } from '@renderer/components/brand/BrandLogo';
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
      <form onSubmit={submit} className="w-full max-w-[400px] rounded-2xl border border-line bg-surface p-8 shadow-lg">
        <div className="mb-3 flex items-center gap-3"><BrandLogo size={36} /><b className="font-headline text-lg">{APP_NAME}</b></div>
        <h1 className="mb-1 text-[26px]">Aplikasi terkunci</h1>
        <p className="mb-6 text-fg-muted">Masukkan PIN atau kata sandi untuk membuka data usaha Anda.</p>
        <label htmlFor="lock-pin" className="mb-2 block text-[15px] font-semibold">PIN atau kata sandi</label>
        <input id="lock-pin" type="password" autoFocus autoComplete="off" value={pin} onChange={(e) => setPin(e.target.value)}
          className="mb-3 min-h-[48px] w-full rounded-md border border-line px-3.5 text-base outline-none focus:border-fg" />
        {error && <p role="alert" className="mb-3 text-status-error-fg">{error}</p>}
        <button type="submit" disabled={!pin || busy} className="min-h-[48px] w-full rounded-md bg-primary font-semibold text-on-primary hover:bg-primary-hover disabled:opacity-40">Buka</button>
        <p className="mt-5 text-center text-xs text-fg-muted">{TAGLINE} {CREDIT}</p>
      </form>
    </main>
  );
}
