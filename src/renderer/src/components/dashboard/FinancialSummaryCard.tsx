import type { ReactNode } from 'react';
import { Thumb, type ThumbTone } from '@renderer/components/brand/Thumb';
import { StatusDot } from './StatusDot';

type Tone = 'neutral' | 'positive' | 'negative';
const VALUE: Record<Tone, string> = { neutral: 'text-fg', positive: 'text-status-success-fg', negative: 'text-status-error-fg' };
const BAR: Record<Tone, string> = { neutral: 'bg-fg-muted', positive: 'bg-status-success', negative: 'bg-status-error' };

interface Props { label: string; value: string; tone?: Tone; thumb: ThumbTone; hint?: ReactNode; bars?: number[]; ariaLabel?: string }

/** Kartu kecil Design System v2 (bagian 7.3): ubin kecil, angka, dan grafik mini. */
export function FinancialSummaryCard({ label, value, tone = 'neutral', thumb, hint, bars = [], ariaLabel }: Props) {
  const max = Math.max(1, ...bars);
  return (
    <section aria-label={ariaLabel ?? label} className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-line bg-surface p-3 shadow-card">
      <div className="flex items-start gap-2.5">
        <Thumb tone={thumb} size="sm" />
        <div className="min-w-0 flex-1"><small className="block text-[11.5px] text-fg-muted">{label}</small><b className={`block truncate font-headline text-lg leading-tight tabular-nums ${VALUE[tone]}`}>{value}</b></div>
        <StatusDot tone="ok" title={label} />
      </div>
      {(hint || bars.length > 0) && (
        <div className="mt-auto rounded-lg bg-surface-2 px-3 py-2">
          {hint && <span className={`block text-[11.5px] text-fg-muted ${bars.length > 0 ? 'mb-1' : ''}`}>{hint}</span>}
          {bars.length > 0 && <div aria-hidden="true" className="flex h-[26px] items-end gap-0.5">{bars.map((b, i) => <i key={i} style={{ height: `${Math.max(8, (b / max) * 100)}%` }} className={`flex-1 rounded-sm ${BAR[tone]}`} />)}</div>}
        </div>
      )}
    </section>
  );
}
