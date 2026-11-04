import type { ReactNode } from 'react';
import { Thumb, type ThumbTone } from '@renderer/components/brand/Thumb';
import { StatusDot } from './StatusDot';

interface Props {
  ariaLabel: string; tone: ThumbTone; meta: string[]; dot: { tone: 'ok' | 'soon' | 'late'; title: string };
  title: string; value: string; valueClass?: string; description: ReactNode; children: ReactNode;
}

/** Kartu hero Design System v2 (bagian 7.3): ubin + angka besar, blok dalam di bawahnya. */
export function HeroCard({ ariaLabel, tone, meta, dot, title, value, valueClass = '', description, children }: Props) {
  return (
    <section aria-label={ariaLabel} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-surface/75 bg-surface/50 p-3 shadow-hero">
      <div className="flex gap-3.5 px-0.5 pt-0.5">
        <Thumb tone={tone} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="flex flex-wrap text-xs text-fg-muted">{meta.map((m, i) => <span key={m} className={i > 0 ? 'ml-2.5 border-l border-line pl-2.5' : ''}>{m}</span>)}</p>
            <StatusDot tone={dot.tone} title={dot.title} />
          </div>
          <h3 className="mt-1 font-body text-[13px] font-semibold text-fg-muted">{title}</h3>
          <b className={`block truncate font-headline text-[27px] leading-tight tabular-nums ${valueClass}`}>{value}</b>
          <p className="mt-0.5 line-clamp-2 text-[13px] leading-snug text-fg-muted">{description}</p>
        </div>
      </div>
      <div className="mt-auto grid grid-cols-[1.25fr_1fr_auto] items-start gap-3.5 rounded-lg bg-surface/70 px-3.5 py-2.5">{children}</div>
    </section>
  );
}

export function HeroField({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0"><span className="mb-1.5 block text-[11.5px] font-medium text-fg-muted">{label}</span>{children}</div>;
}

const BG = { success: 'bg-status-success', warning: 'bg-status-warning', error: 'bg-status-error', line: 'bg-line' } as const;
const RING = { success: 'border-status-success', warning: 'border-status-warning', error: 'border-status-error', line: 'border-line' } as const;

/** Bilah langkah (bagian 7.5): segmen berpenanda angka. */
export function StepBar({ steps, title }: { steps: { value: number; label: string; tone: keyof typeof BG }[]; title: string }) {
  return (
    <div role="img" aria-label={title} title={title} className="flex items-center gap-[3px]">
      {steps.filter((s) => s.value > 0).map((s) => (
        <span key={s.label + s.tone} style={{ flex: s.value }} className={`relative h-[7px] min-w-[8px] rounded-full ${BG[s.tone]}`}>
          <b className={`absolute left-1/2 top-1/2 h-[17px] min-w-[22px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[1.5px] bg-surface px-1 text-center text-[9.5px] font-bold leading-[14px] text-fg ${RING[s.tone]}`}>{s.label}</b>
        </span>
      ))}
    </div>
  );
}

const CHIP = {
  success: 'bg-status-success/15 text-status-success-fg', warning: 'bg-status-warning/15 text-status-warning-fg',
  info: 'bg-status-info/15 text-status-info-fg', error: 'bg-status-error/15 text-status-error-fg'
} as const;

export function Chip({ tone, title, children }: { tone: keyof typeof CHIP; title?: string; children: ReactNode }) {
  return <span title={title} className={`grid h-[22px] min-w-[22px] place-items-center rounded-full px-1.5 text-[10.5px] font-bold ${CHIP[tone]}`}>{children}</span>;
}
