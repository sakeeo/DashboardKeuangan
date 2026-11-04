import { useEffect, useState } from 'react';
import { useToast } from '@renderer/components/shared/Toast';
import { call } from '@renderer/lib/api';

export function SecuritySettings() {
  const [enabled, setEnabled] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState<string | null>(null);

  const load = () => { void call('auth:status').then((s) => setEnabled(!!s?.enabled)); };
  useEffect(load, []);

  async function save() {
    if (next !== again) { setError('PIN baru dan ulangannya tidak sama.'); return; }
    try {
      await call('auth:setPin', { newPin: next, currentPin: enabled ? current : undefined });
      setCurrent(''); setNext(''); setAgain(''); setError(null); load();
      useToast.getState().show(enabled ? 'PIN diganti' : 'Kunci aplikasi aktif');
    } catch (e) { setError((e as Error).message); }
  }
  async function disable() {
    try { await call('auth:disable', { currentPin: current }); setCurrent(''); setError(null); load(); useToast.getState().show('Kunci aplikasi dimatikan'); }
    catch (e) { setError((e as Error).message); }
  }

  const input = 'min-h-[44px] w-72 rounded-md border border-slate-border px-3 outline-none focus:border-navy';
  return (
    <section aria-labelledby="sec-t" className="mt-8 rounded-lg border border-slate-border bg-surface p-6">
      <h2 id="sec-t" className="text-lg">Kunci aplikasi</h2>
      <p className="mb-4 text-sm text-slate-secondary">{enabled ? 'Aplikasi meminta PIN setiap dibuka.' : 'Lindungi data usaha dengan PIN atau kata sandi (4–32 karakter).'}</p>
      <div className="space-y-3">
        {enabled && <div><label htmlFor="sec-cur" className="mb-1 block text-[15px] font-semibold">PIN saat ini</label><input id="sec-cur" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} className={input} /></div>}
        <div><label htmlFor="sec-new" className="mb-1 block text-[15px] font-semibold">{enabled ? 'PIN baru' : 'PIN atau kata sandi'}</label><input id="sec-new" type="password" value={next} onChange={(e) => setNext(e.target.value)} className={input} /></div>
        <div><label htmlFor="sec-again" className="mb-1 block text-[15px] font-semibold">Ulangi PIN</label><input id="sec-again" type="password" value={again} onChange={(e) => setAgain(e.target.value)} className={input} /></div>
        {error && <p role="alert" className="text-status-error">{error}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={save} disabled={!next} className="min-h-[44px] rounded-md bg-navy px-5 font-semibold text-white hover:bg-navy-hover disabled:opacity-40">{enabled ? 'Ganti PIN' : 'Aktifkan kunci'}</button>
          {enabled && <button type="button" onClick={disable} disabled={!current} className="min-h-[44px] rounded-md border border-slate-border px-5 font-semibold hover:border-navy disabled:opacity-40">Matikan kunci</button>}
        </div>
      </div>
    </section>
  );
}
