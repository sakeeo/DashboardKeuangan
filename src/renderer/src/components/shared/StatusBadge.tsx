const TONES = {
  success: 'bg-status-success/15 text-[#15803D]',
  warning: 'bg-status-warning/15 text-[#B45309]',
  error: 'bg-status-error/15 text-[#B91C1C]',
  info: 'bg-status-info/15 text-[#0369A1]'
} as const;

export function StatusBadge({ tone, children }: { tone: keyof typeof TONES; children: string }) {
  return (
    <span className={`inline-block rounded-sm px-3 py-1 text-xs font-semibold uppercase tracking-[0.5px] ${TONES[tone]}`}>
      {children}
    </span>
  );
}
