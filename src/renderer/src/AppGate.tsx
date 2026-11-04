import { useCallback, useEffect, useState } from 'react';
import { App } from './App';
import { call } from './lib/api';
import { LockScreen } from './pages/LockScreen';
import { OnboardingPage } from './pages/OnboardingPage';
import { useLock } from './stores/lock';

export function AppGate() {
  const [state, setState] = useState<'loading' | 'locked' | 'onboarding' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');
  const forceLocked = useLock((s) => s.locked);

  const load = useCallback(() => {
    setState('loading');
    call('auth:status')
      .then(async (s) => {
        if (s.locked) { setState('locked'); return; }
        const p = await call('business:getProfile');
        setState(p?.isSetupCompleted ? 'ready' : 'onboarding');
      })
      .catch((e: Error) => { setError(e.message); setState('error'); });
  }, []);

  useEffect(load, [load]);
  useEffect(() => { if (forceLocked) setState('locked'); }, [forceLocked]);

  if (state === 'loading') return null;
  if (state === 'error') return <p role="alert" className="p-8 text-status-error-fg">{error}</p>;
  if (state === 'locked') return <LockScreen onUnlocked={() => { useLock.setState({ locked: false }); load(); }} />;
  if (state === 'onboarding') return <OnboardingPage onDone={() => setState('ready')} />;
  return <App />;
}
