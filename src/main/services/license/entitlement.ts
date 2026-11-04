import type { ApiChannel } from '@shared/ipc';
import type { LicenseView, ReadOnlyReason } from '@shared/license';
import { ADVANCE_EXPORTS, CHANNEL_RULES } from './channel-rules';
import type { LicensePayload } from './license-key';

export const TRIAL_DAYS = 14;

export interface LicenseState { trialStartedAt: string; lastSeen: string; key: string | null; basicBrandId: string | null }
export interface Denied { code: 'PLAN_REQUIRED' | 'READ_ONLY'; message: string }

const dayNumber = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000;

export function resolveEntitlement(input: { state: LicenseState | null; payload: LicensePayload | null; activeBrandId: string }, now: Date): LicenseView {
  const { state, payload, activeBrandId } = input;
  if (!state) return { plan: 'trial', readOnly: true, readOnlyReason: 'corrupt', trialDaysLeft: 0, issuedTo: null };
  if (payload?.plan === 'advance') return { plan: 'advance', readOnly: false, readOnlyReason: null, trialDaysLeft: null, issuedTo: payload.issuedTo };
  if (payload?.plan === 'basic') {
    const readOnly = state.basicBrandId !== activeBrandId;
    return { plan: 'basic', readOnly, readOnlyReason: readOnly ? 'inactive_brand' : null, trialDaysLeft: null, issuedTo: payload.issuedTo };
  }
  const effective = new Date(Math.max(now.getTime(), new Date(state.lastSeen).getTime()));
  const elapsed = dayNumber(effective) - dayNumber(new Date(state.trialStartedAt));
  const left = Math.max(0, Math.min(TRIAL_DAYS, TRIAL_DAYS - elapsed));
  return { plan: 'trial', readOnly: left === 0, readOnlyReason: left === 0 ? 'trial_expired' : null, trialDaysLeft: left, issuedTo: null };
}

const READ_ONLY_MESSAGE: Record<ReadOnlyReason, string> = {
  trial_expired: 'Masa coba sudah berakhir. Data hanya bisa dibaca sampai kunci lisensi diaktifkan.',
  corrupt: 'Data lisensi rusak. Data hanya bisa dibaca sampai kunci lisensi dimasukkan.',
  inactive_brand: 'Paket Basic hanya bisa mengubah 1 usaha. Usaha ini hanya bisa dibaca.'
};

export function checkChannel(channel: ApiChannel, payload: unknown, view: LicenseView): Denied | null {
  const rule = CHANNEL_RULES[channel];
  const report = channel === 'export:report' && payload && typeof payload === 'object' ? (payload as { report?: unknown }).report : undefined;
  const needsAdvance = rule.minPlan === 'advance' || (typeof report === 'string' && ADVANCE_EXPORTS.has(report));
  if (needsAdvance && view.plan === 'basic') return { code: 'PLAN_REQUIRED', message: 'Fitur ini tersedia di paket Advance.' };
  if (rule.write && view.readOnly) return { code: 'READ_ONLY', message: READ_ONLY_MESSAGE[view.readOnlyReason ?? 'trial_expired'] };
  return null;
}
