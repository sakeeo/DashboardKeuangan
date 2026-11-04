const TONES = {
  success: 'bg-status-success/15 text-status-success-fg',
  warning: 'bg-status-warning/15 text-status-warning-fg',
  error: 'bg-status-error/15 text-status-error-fg',
  info: 'bg-status-info/15 text-status-info-fg'
} as const;

export function StatusBadge({ tone, children }: { tone: keyof typeof TONES; children: string }) {
  return (
    <span className={`inline-block rounded-sm px-3 py-1 text-xs font-semibold uppercase tracking-[0.5px] ${TONES[tone]}`}>
      {children}
    </span>
  );
}
