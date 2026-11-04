import { useCallback, useEffect, useState } from 'react';
import { App } from './App';
import { LicenseCard } from './components/settings/LicenseCard';
import { call } from './lib/api';
import { LockScreen } from './pages/LockScreen';
import { OnboardingPage } from './pages/OnboardingPage';
import { useLicense } from './stores/license';
import { useLock } from './stores/lock';

export function AppGate() {
  const [state, setState] = useState<'loading' | 'locked' | 'onboarding' | 'activation' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const forceLocked = useLock((s) => s.locked);

  const load = useCallback(() => {
    setState('loading');
    call('auth:status')
      .then(async (s) => {
        if (s.locked) { setState('locked'); return; }
        await useLicense.getState().refresh();
        const p = await call('business:getProfile');
        if (p?.isSetupCompleted) { setState('ready'); return; }
        // Trial habis sebelum onboarding selesai: business:setup diblokir, jadi aktivasi dulu.
        setState(useLicense.getState().view?.readOnly ? 'activation' : 'onboarding');
      })
      .catch((e: Error) => { setError(e.message); setState('error'); });
  }, []);

  useEffect(load, [load]);
  useEffect(() => { if (forceLocked) setState('locked'); }, [forceLocked]);

  if (state === 'loading') return null;
  if (state === 'error') return <p role="alert" className="p-8 text-status-error-fg">{error}</p>;
  if (state === 'locked') return <LockScreen onUnlocked={() => { useLock.setState({ locked: false }); load(); }} />;
  if (state === 'onboarding') return <OnboardingPage onDone={() => setState('ready')} />;
  if (state === 'activation') return <main className="mx-auto max-w-lg p-8"><LicenseCard onActivated={load} /></main>;
  return <App />;
}
