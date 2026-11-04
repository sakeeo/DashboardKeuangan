import type Database from 'better-sqlite3';
import { currentCtx, requireCtx } from '../context';
import type { AuthService } from '../services/auth.service';
import type { AuthSession } from '../services/auth-session';
import type { Register } from './router';

export function registerAuth(register: Register, db: Database.Database, session: AuthSession, auth: AuthService): void {
  register('auth:status', () => {
    const ctx = currentCtx(db);
    const enabled = !!ctx && auth.isEnabled(ctx);
    return { enabled, locked: enabled && !session.unlocked };
  });
  register('auth:verify', (i) => { auth.verify(requireCtx(db), i.pin, Date.now()); session.unlocked = true; return null; });
  register('auth:lock', () => { session.unlocked = false; return null; });
  register('auth:setPin', (i) => {
    const ctx = requireCtx(db);
    auth.setPin(ctx, i.newPin, i.currentPin);
    session.unlocked = true;
    return null;
  });
  register('auth:disable', (i) => { auth.disable(requireCtx(db), i.currentPin, Date.now()); session.unlocked = true; return null; });
}
