import { useEffect, useState } from 'react';
import { App } from './App';
import { call } from './lib/api';
import { OnboardingPage } from './pages/OnboardingPage';

export function AppGate() {
  const [state, setState] = useState<'loading' | 'onboarding' | 'ready' | 'error'>('loading');
  const [error, setError] = useState('');

  useEffect(() => {
    call('business:getProfile')
      .then((p) => setState(p?.isSetupCompleted ? 'ready' : 'onboarding'))
      .catch((e: Error) => { setError(e.message); setState('error'); });
  }, []);

  if (state === 'loading') return null;
  if (state === 'error') return <p role="alert" className="p-8 text-status-error">{error}</p>;
  if (state === 'onboarding') return <OnboardingPage onDone={() => setState('ready')} />;
  return <App />;
}
