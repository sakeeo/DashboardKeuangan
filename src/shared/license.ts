export type PaidPlan = 'basic' | 'advance';
export type Plan = 'trial' | PaidPlan;
export type ReadOnlyReason = 'trial_expired' | 'corrupt' | 'inactive_brand';

export interface LicenseView {
  plan: Plan;
  readOnly: boolean;
  readOnlyReason: ReadOnlyReason | null;
  /** Sisa hari trial; null bila sudah memakai kunci. */
  trialDaysLeft: number | null;
  issuedTo: string | null;
}
