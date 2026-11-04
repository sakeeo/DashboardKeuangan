import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

type Tone = 'neutral' | 'positive' | 'negative';
const VALUE: Record<Tone, string> = { neutral: 'text-fg', positive: 'text-accent-fg', negative: 'text-status-error-fg' };
const ICON: Record<Tone, string> = { neutral: 'bg-surface-2 text-fg-muted', positive: 'bg-accent/15 text-accent-fg', negative: 'bg-status-error/15 text-status-error-fg' };

interface Props { label: string; value: string; tone?: Tone; icon: LucideIcon; hint?: ReactNode; emphasis?: boolean; ariaLabel?: string }

export function FinancialSummaryCard({ label, value, tone = 'neutral', icon: Icon, hint, emphasis = false, ariaLabel }: Props) {
  return (
    <section aria-label={ariaLabel ?? label} className={`min-w-0 rounded-md border bg-surface p-5 ${emphasis ? 'border-accent/50' : 'border-line'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-fg-muted">{label}</span>
        <span aria-hidden="true" className={`grid h-8 w-8 shrink-0 place-items-center rounded-md ${ICON[tone]}`}><Icon size={16} /></span>
      </div>
      <b className={`mt-2 block truncate font-body font-bold tabular-nums ${emphasis ? 'text-[26px]' : 'text-[22px]'} leading-tight ${VALUE[tone]}`}>{value}</b>
      {hint && <p className="mt-1.5 line-clamp-2 text-[13px] text-fg-muted">{hint}</p>}
    </section>
  );
}
